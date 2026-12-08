import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { isStudentPresent } from "./attendance";
import { assertClassAssignments, classTitle, recurringTime } from "./classes";
import { movedSessions, sessionsInAcademyScope } from "./classSessions";
import { confirmStudentEnrollment } from "./enrollments";
import { assertSelectedStudent, getCurrentPrincipal, sessionMatchesClassScope } from "./lib/auth";
import { studentPhotoPath } from "./lib/studentPhotos";
import {
  academyToday,
  academyStudentDueDay,
  assertPlanDate,
  currentPlanPeriod,
  getStudentPlan,
  loadStudentBillingUnit,
  monthlyPaymentDueDate,
  paymentKey,
  studentPlanAmount,
} from "./lib/studentPlans";
import { toIsoDate } from "./lib/validators";

const DAY_MS = 86_400_000;
const unavailable = () =>
  new ConvexError("Esta aula não está disponível para confirmação.");

async function currentStudent(ctx: Pick<QueryCtx, "db" | "auth">) {
  const principal = await getCurrentPrincipal(ctx);
  if (!principal.student || principal.teacher || principal.isAdmin) {
    throw new Error("Forbidden: student portal requires a student account");
  }
  return principal.student;
}

function offsetDate(date: string, days: number) {
  return toIsoDate(new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS));
}

const sharesAcademy = (
  student: Doc<"students">,
  item: { gymIds: Doc<"students">["gymIds"] },
) => item.gymIds.some((id) => student.gymIds.includes(id));

function sessionsForAcademy(ctx: Pick<QueryCtx, "db">, gymIds: Doc<"students">["gymIds"], from: string, through: string) {
  return ctx.db.query("classSessions").withIndex("by_academy_date", q =>
    q.eq("gymIds", gymIds).gte("sessionDate", from).lte("sessionDate", through));
}

async function schedule(
  ctx: QueryCtx,
  student: Doc<"students">,
  date: string,
  sessions: Doc<"classSessions">[],
  participationBySession?: ReturnType<typeof cacheParticipation>,
) {
  const moved = await sessionsInAcademyScope(ctx, await ctx.db.query("classSessions")
    .withIndex("by_academy_original_date", q => q.eq("gymIds", student.gymIds).eq("originalSessionDate", date))
    .collect(), new Set(student.gymIds));
  const existingClasses = new Set(
    [...sessions, ...moved].map((session) => session.classId),
  );
  const templates = await ctx.db.query("classes")
    .withIndex("by_academy_scope", q => q.eq("gymIds", student.gymIds)).collect();
  const templateById = new Map(
    templates.map((template) => [template._id, template]),
  );
  const entries = [
    ...sessions
      .filter((session) => session.status !== "Cancelled" || session.originalSessionDate !== undefined)
      .map((session) => ({
        ...session,
        sessionId: session._id,
        template: templateById.get(session.classId),
        scheduleStatus: session.status === "Cancelled"
          ? "Cancelled" as const
          : session.originalStartsAt !== undefined && session.originalStartsAt !== session.startsAt
            ? "Rescheduled" as const
            : null,
      })),
    ...templates.flatMap((template) => {
      if (existingClasses.has(template._id)) return [];
      const time = recurringTime(template, date);
      return time
        ? [
            {
              ...time,
              classId: template._id,
              teacherIds: template.teacherIds,
              unityIds: template.unityIds,
              sessionId: null,
              scheduleStatus: null,
              template,
            },
          ]
        : [];
    }),
  ];
  const teachers = new Map(
    await Promise.all(
      [...new Set(entries.flatMap((entry) => entry.teacherIds))].map(
        async (id) => [id, await ctx.db.get(id)] as const,
      ),
    ),
  );
  const units = new Map(
    await Promise.all(
      [...new Set(entries.flatMap((entry) => entry.unityIds))].map(
        async (id) => [id, await ctx.db.get(id)] as const,
      ),
    ),
  );

  return Promise.all(
    entries
      .sort((a, b) => a.startsAt - b.startsAt)
      .map(async (entry) => {
        const [enrollment, attendance] = entry.sessionId && entry.scheduleStatus !== "Cancelled"
          ? await (participationBySession?.(entry.sessionId) ?? participation(ctx, student._id, entry.sessionId))
          : [null, null];
        return {
          classId: entry.classId,
          studentId: student._id,
          sessionId: entry.sessionId,
          scheduleStatus: entry.scheduleStatus,
          startsAt: entry.startsAt,
          endsAt: entry.endsAt,
          title: classTitle(entry.template),
          teachers: entry.teacherIds.flatMap((id) => {
            const teacher = teachers.get(id);
            return teacher && sharesAcademy(student, teacher)
              ? [teacher.name]
              : [];
          }),
          units: entry.unityIds.flatMap((id) => {
            const unit = units.get(id);
            return unit?.gymId && student.gymIds.includes(unit.gymId)
              ? [unit.name ?? unit.address]
              : [];
          }),
          attendance: attendance?.status ?? null,
          confirmed: enrollment?.status === "Confirmed",
        };
      }),
  );
}

function participation(
  ctx: Pick<QueryCtx, "db">,
  studentId: Doc<"students">["_id"],
  sessionId: Doc<"classSessions">["_id"],
) {
  return Promise.all([
    ctx.db
      .query("enrollments")
      .withIndex("by_classSessionId_studentId", (q) =>
        q.eq("classSessionId", sessionId).eq("studentId", studentId),
      )
      .unique(),
    ctx.db
      .query("attendance")
      .withIndex("by_classSessionId_studentId", (q) =>
        q.eq("classSessionId", sessionId).eq("studentId", studentId),
      )
      .unique(),
  ]);
}

function cacheParticipation(ctx: QueryCtx, studentId: Doc<"students">["_id"]) {
  const cache = new Map<Doc<"classSessions">["_id"], ReturnType<typeof participation>>();
  return (sessionId: Doc<"classSessions">["_id"]) => {
    let record = cache.get(sessionId);
    if (!record) {
      record = participation(ctx, studentId, sessionId);
      cache.set(sessionId, record);
    }
    return record;
  };
}

async function paymentSummary(
  ctx: QueryCtx,
  student: Doc<"students">,
  today: string,
  unit: Doc<"unities"> | undefined,
) {
  const plan = getStudentPlan(student, today);
  const [records, dueDay] = await Promise.all([
    ctx.db
      .query("studentPayments")
      .withIndex("by_studentId", (q) => q.eq("studentId", student._id))
      .collect(),
    academyStudentDueDay(ctx, student.gymIds[0]),
  ]);
  const current = currentPlanPeriod(plan, today, dueDay);
  const monthlyDue = monthlyPaymentDueDate(current, dueDay, plan.startDate);
  const paid = records.filter((record) => record.paid);
  const lastPayment =
    paid
      .flatMap((record) => (record.paidOn ? [record.paidOn] : []))
      .sort()
      .at(-1) ?? null;
  const currentPaid = paid.filter((record) =>
    monthlyDue
      ? paymentKey(record) === paymentKey(current)
      : record.planType === plan.type &&
        record.periodStart >= plan.startDate &&
        record.periodStart <= today &&
        today < record.periodEnd,
  );
  const coveredThrough = currentPaid.sort((a, b) =>
    b.periodEnd.localeCompare(a.periodEnd),
  )[0]?.periodEnd;
  const dueDate = coveredThrough
    ? (monthlyPaymentDueDate(
        { ...current, periodStart: coveredThrough },
        dueDay,
      ) ?? coveredThrough)
    : (monthlyDue ?? current.periodStart);

  return {
    type: plan.type,
    amountCents: studentPlanAmount(plan, unit?.studentPlanPrices) ?? null,
    status: !plan.isActive
      ? ("inactive" as const)
      : coveredThrough
        ? ("paid" as const)
        : plan.startDate > today
          ? ("upcoming" as const)
          : monthlyDue && today > monthlyDue
            ? ("overdue" as const)
            : ("pending" as const),
    lastPayment,
    dueDate: plan.isActive ? dueDate : null,
  };
}

export const getOverview = query({
  args: { refreshDay: v.string() },
  handler: async (ctx) => {
    const student = await currentStudent(ctx);
    const today = academyToday();
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    const monday = offsetDate(today, -((weekday + 6) % 7));
    const dates = Array.from({ length: 7 }, (_, index) =>
      offsetDate(monday, index),
    );
    const sessions = await sessionsInAcademyScope(ctx,
      await sessionsForAcademy(ctx, student.gymIds, monday, today).collect(), new Set(student.gymIds),
    );
    const todaysSessions = sessions.filter(
      (session) => session.sessionDate === today,
    );

    const participationBySession = cacheParticipation(ctx, student._id);
    const unit = await loadStudentBillingUnit(ctx, student, student.gymIds[0]);
    const [classes, payments, attended] = await Promise.all([
      schedule(ctx, student, today, todaysSessions, participationBySession),
      paymentSummary(ctx, student, today, unit),
      Promise.all(
        sessions
          .filter((session) => session.status !== "Cancelled")
          .map(async (session) => {
            const [enrollment, attendance] = await participationBySession(session._id);
            return isStudentPresent(attendance?.status, enrollment?.status)
              ? session.sessionDate
              : null;
          }),
      ),
    ]);
    const total = attended.filter((date) => date !== null).length;
    return {
      today,
      profile: {
        studentId: student._id,
        name: student.name,
        unitName: unit?.name || unit?.address || null,
        picture: studentPhotoPath(student),
        belt: student.belt,
        degree: student.degree,
        email: student.email,
        phone: student.phone,
      },
      week: {
        total,
        days: dates.map((date) => ({
          date,
          attended: attended.includes(date),
        })),
      },
      classes,
      payments,
    };
  },
});

export const getSchedule = query({
  args: { date: v.string() },
  handler: async (ctx, { date }) => {
    assertPlanDate(date);
    const student = await currentStudent(ctx);
    const sessions = await sessionsInAcademyScope(ctx, await sessionsForAcademy(ctx, student.gymIds, date, date).collect(), new Set(student.gymIds));
    return schedule(ctx, student, date, sessions);
  },
});

export const confirmClass = mutation({
  args: {
    studentId: v.optional(v.id("students")),
    sessionId: v.optional(v.id("classSessions")),
    classId: v.optional(v.id("classes")),
    date: v.optional(v.string()),
  },
  handler: async (ctx, { sessionId: requestedSessionId, classId, date, studentId }) => {
    const student = await currentStudent(ctx);
    assertSelectedStudent(student, studentId);
    const now = Date.now();
    const today = academyToday(now);
    let sessionId;
    if (requestedSessionId) {
      if (classId || date !== undefined) throw unavailable();
      const session = await ctx.db.get(requestedSessionId);
      const template = session && await ctx.db.get(session.classId);
      if (
        !session ||
        !template ||
        !sessionMatchesClassScope(session, template) ||
        session.sessionDate > today ||
        session.status === "Cancelled" ||
        !session.gymIds.every(id => student.gymIds.includes(id))
      ) {
        throw unavailable();
      }
      sessionId = session._id;
    } else {
      if (!classId) throw unavailable();
      const sessionDate = date ?? today;
      assertPlanDate(sessionDate);
      if (sessionDate > today) throw unavailable();
      const template = await ctx.db.get(classId);
      const time = template && recurringTime(template, sessionDate);
      if (!template || !time || !template.gymIds.length ||
        !template.gymIds.every(id => student.gymIds.includes(id)))
        throw unavailable();

      const existing = await ctx.db.query("classSessions")
        .withIndex("by_classId_sessionDate", q => q.eq("classId", classId).eq("sessionDate", sessionDate))
        .collect();
      const available = existing.find(
        (session) =>
          session.status !== "Cancelled" && sessionMatchesClassScope(session, template),
      );
      if (existing.length && !available) throw unavailable();
      if (available) {
        sessionId = available._id;
      } else {
        const moved = await movedSessions(ctx, sessionDate, classId).collect();
        if (moved.some(session => sharesAcademy(student, session))) throw unavailable();
        if (time.endsAt === null)
          throw new ConvexError(
            "A duração desta aula precisa ser atualizada pela academia.",
          );
        await assertClassAssignments(ctx, template);
        sessionId = await ctx.db.insert("classSessions", {
          classId: template._id,
          sessionDate,
          startsAt: time.startsAt,
          endsAt: time.endsAt,
          teacherIds: template.teacherIds,
          gymIds: template.gymIds,
          unityIds: template.unityIds,
          status: "Scheduled",
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    const [, attendance] = await participation(ctx, student._id, sessionId);
    if (attendance?.status === "Absent") throw unavailable();
    return confirmStudentEnrollment(ctx, sessionId, student._id);
  },
});
