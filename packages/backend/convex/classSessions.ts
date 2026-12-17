import { classPhotoRetentionDays } from "./lib/privacy";
import { reserveAcademyCapacity } from "./lib/academyLimits";
import { studentPhotoPath } from "./lib/studentPhotos";
import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { decodeImageBase64 } from "./lib/imageValidation";
import {
  getAuthUserIdentity,
  getAccessibleGymIds,
  sessionMatchesClassScope,
  requireTeacherOrAdminPrincipal,
} from "./lib/auth";
import {
  assertSessionDate,
  toIsoDate,
} from "./lib/validators";

import {
  assertClassAssignments,
  classTitle,
  getClassStaff,
  recurringTime,
  sessionScheduleEntry,
  staffCanManageSession,
  staffClassSessions,
  staffHasClassScope,
} from "./classes";
import { academyToday, addPlanMonths, assertPlanDate } from "./lib/studentPlans";
import { clearAttendance, writeAttendance } from "./attendance";
import { canDisplayPhoto, photoReview, queuePhotoReview } from "./lib/photoModeration";

const classPhotoRetentionMs = classPhotoRetentionDays * 86_400_000;

function visiblePhoto(log: Doc<"classSessionLogs"> | null, now = Date.now()) {
  return log?.groupPhotoStorageId && (log.groupPhotoUpdatedAt ?? log._creationTime) > now - classPhotoRetentionMs;
}

const classSessionStatusValidator = v.union(
  v.literal("Scheduled"),
  v.literal("Cancelled"),
  v.literal("Completed")
);

function upcomingLimit(limit?: number) {
  if (limit === undefined) return 50;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ConvexError("Informe um limite entre 1 e 100 aulas.");
  }
  return limit;
}

function upcomingSessions(ctx: QueryCtx, gymIds: ReadonlySet<Id<"gyms">>) {
  const today = toIsoDate();
  return ctx.db.query("classSessions")
    .withIndex("by_academy_status_date", q =>
      q.eq("gymIds", [...gymIds]).eq("status", "Scheduled").gte("sessionDate", today));
}

export async function sessionsInAcademyScope(
  ctx: Pick<QueryCtx, "db">,
  sessions: Doc<"classSessions">[],
  gymIds: ReadonlySet<Id<"gyms">>,
) {
  const candidates = sessions.filter(session => session.gymIds.every(id => gymIds.has(id)));
  const classes = new Map(await Promise.all(
    [...new Set(candidates.map(session => session.classId))].map(async id => [id, await ctx.db.get(id)] as const),
  ));
  return candidates.filter(session => {
    const template = classes.get(session.classId);
    return template && sessionMatchesClassScope(session, template);
  });
}

export const getClassSessionById = query({
  args: { classSessionId: v.id("classSessions") },
  handler: async (ctx, { classSessionId }) => {
    const {gymIds} = await getAccessibleGymIds(ctx);
    const session = await ctx.db.get(classSessionId);
    if (!session) return null;
    const [visible] = await sessionsInAcademyScope(ctx, [session], gymIds);
    return visible ? sessionScheduleEntry(visible) : null;
  }
});

export const getUpcomingClassSessions = query({
  args: {
    limit: v.optional(v.number())
  },
  handler: async (ctx, { limit }) => {
    const { gymIds } = await getAccessibleGymIds(ctx);

    const count = upcomingLimit(limit);
    const scheduled = await upcomingSessions(ctx, gymIds).take(count);
    return (await sessionsInAcademyScope(ctx, scheduled, gymIds)).map(sessionScheduleEntry);
  }
});

export const getSessionsByDate = query({
  args: {
    sessionDate: v.string(),
    status: v.optional(classSessionStatusValidator)
  },
  handler: async (ctx, { sessionDate, status }) => {
    const { gymIds } = await getAccessibleGymIds(ctx);
    assertSessionDate(sessionDate);

    if (status) {
      const sessions = await ctx.db
        .query("classSessions")
        .withIndex("by_academy_status_date", q => q.eq("gymIds", [...gymIds]).eq("status", status).eq("sessionDate", sessionDate))
        .collect();
      return (await sessionsInAcademyScope(ctx, sessions, gymIds)).map(sessionScheduleEntry);
    }

    const sessions = await ctx.db
      .query("classSessions")
      .withIndex("by_academy_date", q => q.eq("gymIds", [...gymIds]).eq("sessionDate", sessionDate))
      .collect();
    return (await sessionsInAcademyScope(ctx, sessions, gymIds)).map(sessionScheduleEntry);
  }
});

export const getTeacherUpcomingSessions = query({
  args: {
    teacherId: v.optional(v.id("teachers")),
    limit: v.optional(v.number())
  },
  handler: async (ctx, { teacherId, limit }) => {
    const principal = await requireTeacherOrAdminPrincipal(ctx);

    const targetTeacherId = principal.isAdmin ? teacherId : principal.teacher?._id;

    if (!targetTeacherId) {
      throw new Error("Teacher not resolved for query");
    }

    const gymIds = new Set([...(principal.teacher?.gymIds ?? []), ...(principal.student?.gymIds ?? [])]);
    const count = upcomingLimit(limit);
    const candidates = (await upcomingSessions(ctx, gymIds).take(500))
      .filter(session => session.teacherIds.includes(targetTeacherId));
    return (await sessionsInAcademyScope(ctx, candidates, gymIds)).slice(0, count).map(sessionScheduleEntry);
  }
});

export const getClassSessionDetail = query({
  args: {
    classSessionId: v.id("classSessions")
  },
  handler: async (ctx, { classSessionId }) => {
    const { principal, gymIds } = await getAccessibleGymIds(ctx);
    const session = await ctx.db.get(classSessionId);
    if (!session) return null;
    const template = await ctx.db.get(session.classId);
    if (!template || !sessionMatchesClassScope(session, template) ||
      !session.gymIds.every(id => gymIds.has(id))) throw new Error("Forbidden: academy access required");
    const sessionGyms = new Set(session.gymIds);

    const canManageRoster = Boolean(principal.isAdmin ||
      (principal.teacher && session.teacherIds.includes(principal.teacher._id)));
    const studentId = principal.student?._id;
    const [teachers, gyms, units, enrollments, attendance] = await Promise.all([
      Promise.all(session.teacherIds.map(id => ctx.db.get(id))),
      Promise.all([...sessionGyms].map(id => ctx.db.get(id))),
      Promise.all(session.unityIds.map(id => ctx.db.get(id))),
      canManageRoster
        ? ctx.db.query("enrollments").withIndex("by_classSessionId", q => q.eq("classSessionId", classSessionId)).collect()
        : studentId
          ? ctx.db.query("enrollments").withIndex("by_classSessionId_studentId", q => q.eq("classSessionId", classSessionId).eq("studentId", studentId)).collect()
          : [],
      canManageRoster
        ? ctx.db.query("attendance").withIndex("by_classSessionId", q => q.eq("classSessionId", classSessionId)).collect()
        : studentId
          ? ctx.db.query("attendance").withIndex("by_classSessionId_studentId", q => q.eq("classSessionId", classSessionId).eq("studentId", studentId)).collect()
          : [],
    ]);
    const attendanceByStudent = new Map(attendance.map(row => [row.studentId, row.status]));
    const enrolledStudents = canManageRoster
      ? (await Promise.all(enrollments.map(async enrollment => {
          const student = await ctx.db.get(enrollment.studentId);
          if (!student?.gymIds.some(id => sessionGyms.has(id))) return null;
          return {
            id: enrollment._id,
            name: student.name,
            enrollment: enrollment.status,
            attendance: attendanceByStudent.get(enrollment.studentId) ?? null,
          };
        }))).filter(row => row !== null)
      : [];
    return {
      session: {
        _id: session._id,
        sessionDate: session.sessionDate,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
        status: session.status,
      },
      classTemplate: {
        classType: template.classType,
        level: template.level,
        duration: template.duration,
      },
      teachers: teachers.flatMap(teacher =>
        teacher?.gymIds.some(id => sessionGyms.has(id)) ? [{ name: teacher.name }] : []
      ),
      gyms: gyms.flatMap(gym => gym ? [{ name: gym.name }] : []),
      unities: units.flatMap(unit =>
        unit?.gymId && sessionGyms.has(unit.gymId) ? [{ address: unit.address }] : []
      ),
      canManageRoster,
      enrolledStudents,
      currentUserEnrollment: studentId
        ? enrollments.find(row => row.studentId === studentId)?.status ?? null
        : null,
      currentUserAttendance: studentId ? attendanceByStudent.get(studentId) ?? null : null,
      currentStudentId: studentId ?? null,
    };
  }
});

export function movedSessions(
  ctx: Pick<QueryCtx, "db">,
  date: string,
  classId?: Id<"classes">,
) {
  return ctx.db.query("classSessions").withIndex(
    "by_originalSessionDate_classId",
    q => classId
      ? q.eq("originalSessionDate", date).eq("classId", classId)
      : q.eq("originalSessionDate", date),
  );
}

function sessionsOnClassDate(ctx: Pick<QueryCtx, "db">, classId: Id<"classes">, date: string) {
  return ctx.db.query("classSessions").withIndex(
    "by_classId_sessionDate",
    q => q.eq("classId", classId).eq("sessionDate", date),
  );
}

async function scheduleOccurrence(ctx: Pick<QueryCtx, "db" | "auth">, classId: Id<"classes">, date: string) {
  assertPlanDate(date);
  const staff = await getClassStaff(ctx);
  const template = await ctx.db.get(classId);
  if (!template || !staffHasClassScope(staff, template)) return null;
  return resolveScheduleOccurrence(ctx, template, staff, date);
}

async function resolveScheduleOccurrence(
  ctx: Pick<QueryCtx, "db">,
  template: Doc<"classes">,
  staff: Awaited<ReturnType<typeof getClassStaff>>,
  date: string,
) {
  const classId = template._id;
  const [actual, moved] = await Promise.all([
    sessionsOnClassDate(ctx, classId, date).collect(),
    movedSessions(ctx, date, classId).collect(),
  ]);
  const matches = [
    ...actual,
    ...moved.filter((row) => row.sessionDate !== date),
  ];
  const assigned =
    staff.isAdmin ||
    template.teacherIds.some((id) => id === staff.teacher?._id);
  const visible = matches.filter(
    (row) =>
      sessionMatchesClassScope(row, template) &&
      staffCanManageSession(staff, row),
  );
  if (!assigned && !visible.length) return null;
  if (matches.length > 1) return { kind: "ambiguous" as const };

  const session = matches[0];
  if (session && !sessionMatchesClassScope(session, template)) return null;
  const gymIds = session?.gymIds ?? template.gymIds;
  if (!gymIds.length || !gymIds.every((id) => staff.gymIds.has(id)))
    return null;
  const time = session ?? recurringTime(template, date);
  if (!time || time.endsAt === null) return null;
  return {
    kind: "occurrence" as const,
    template,
    session,
    gymIds,
    startsAt: time.startsAt,
    endsAt: time.endsAt,
    canManage: !session || visible.length === 1,
  };
}

export const getStaffScheduleOccurrence = query({
  args: { classId: v.id("classes"), date: v.string() },
  handler: async (ctx, { classId, date }) => {
    const result = await scheduleOccurrence(ctx, classId, date);
    if (!result || result.kind !== "occurrence") return result;
    const { session, template, gymIds, startsAt, endsAt } = result;
    const teachers = (await ctx.db.query("teachers").collect())
      .filter(teacher => teacher.gymIds.some(id => gymIds.includes(id)))
      .map(({ _id, name }) => ({ _id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    return {
      kind: result.kind,
      sessionId: session?._id ?? null,
      revision: session?.updatedAt ?? template.updatedAt ?? null,
      date: session?.sessionDate ?? date,
      originalDate: session?.originalSessionDate ?? date,
      startsAt,
      endsAt,
      status: session?.status ?? "Scheduled",
      canEdit: result.canManage && (session?.status ?? "Scheduled") === "Scheduled" && startsAt > Date.now(),
      teacherNames: teachers
        .filter(teacher => (session?.teacherIds ?? template.teacherIds).includes(teacher._id))
        .map(teacher => teacher.name),
      substituteTeacherId: session?.substituteTeacherId ?? null,
      teachers,
    };
  },
});

export const changeStaffScheduleOccurrence = mutation({
  args: {
    classId: v.id("classes"),
    date: v.string(),
    sessionId: v.union(v.id("classSessions"), v.null()),
    revision: v.union(v.number(), v.null()),
    change: v.union(
      v.object({ type: v.literal("cancel") }),
      v.object({
        type: v.literal("update"),
        date: v.string(),
        startTime: v.string(),
        substituteTeacherId: v.optional(v.union(v.id("teachers"), v.null())),
      }),
    ),
  },
  handler: async (ctx, { classId, date, sessionId, revision, change }) => {
    const occurrence = await scheduleOccurrence(ctx, classId, date);
    if (!occurrence || occurrence.kind !== "occurrence" || !occurrence.canManage) {
      throw new ConvexError("Esta ocorrência não está disponível para alteração.");
    }
    const { template, session, gymIds, startsAt, endsAt } = occurrence;
    if ((session?._id ?? null) !== sessionId || (session?.updatedAt ?? template.updatedAt ?? null) !== revision) {
      throw new ConvexError("A aula foi alterada. Confira os dados atualizados antes de salvar.");
    }
    const now = Date.now();
    if ((session && session.status !== "Scheduled") || startsAt <= now) {
      throw new ConvexError("Somente aulas que ainda não começaram podem ser alteradas.");
    }

    const currentDate = session?.sessionDate ?? date;
    const values = {
      sessionDate: currentDate,
      startsAt,
      endsAt,
      teacherIds: session?.teacherIds ?? template.teacherIds,
      substituteTeacherId: session?.substituteTeacherId,
      originalSessionDate: session?.originalSessionDate ?? currentDate,
      originalStartsAt: session?.originalStartsAt ?? startsAt,
      status: (change.type === "cancel" ? "Cancelled" : "Scheduled") as Doc<"classSessions">["status"],
      updatedAt: Math.max(now, (session?.updatedAt ?? 0) + 1),
    };

    if (change.type === "update") {
      assertPlanDate(change.date);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(change.startTime)) {
        throw new ConvexError("Informe um horário válido.");
      }
      const nextStart = Date.parse(`${change.date}T${change.startTime}:00-03:00`);
      if (nextStart <= now) throw new ConvexError("Escolha uma data e um horário futuros.");

      if (change.date !== currentDate) {
        const [actual, moved] = await Promise.all([
          sessionsOnClassDate(ctx, classId, change.date).collect(),
          movedSessions(ctx, change.date, classId).collect(),
        ]);
        if (
          actual.some(row => row._id !== session?._id) ||
          moved.some(row => row._id !== session?._id) ||
          (change.date !== values.originalSessionDate && recurringTime(template, change.date))
        ) {
          throw new ConvexError("Já existe uma ocorrência desta aula nessa data. Escolha outra data.");
        }
      }
      if (change.date !== currentDate || Math.floor(nextStart / 60_000) !== Math.floor(startsAt / 60_000)) {
        values.sessionDate = change.date;
        values.startsAt = nextStart;
        values.endsAt = nextStart + (endsAt - startsAt);
      }
      if (change.substituteTeacherId) {
        const substitute = await ctx.db.get(change.substituteTeacherId);
        if (!substitute?.gymIds.some(id => gymIds.includes(id))) {
          throw new ConvexError("Selecione um professor da academia desta aula.");
        }
        values.substituteTeacherId = substitute._id;
        values.teacherIds = [substitute._id];
      } else if (change.substituteTeacherId === null && session?.substituteTeacherId) {
        values.teacherIds = template.teacherIds;
        values.substituteTeacherId = undefined;
      }
    }

    if (session) {
      await ctx.db.patch(session._id, values);
      return session._id;
    }
    await assertClassAssignments(ctx, { ...template, teacherIds: values.teacherIds });
    return ctx.db.insert("classSessions", {
      ...values,
      classId,
      gymIds,
      unityIds: template.unityIds,
      createdAt: now,
    });
  },
});

export const getStaffClassHistory = query({
  args: { classId: v.id("classes") },
  handler: async (ctx, { classId }) => {
    const staff = await getClassStaff(ctx);
    const template = await ctx.db.get(classId);
    if (!template || !staffHasClassScope(staff, template)) return null;

    const scopedSessions = (await staffClassSessions(ctx, classId).collect())
      .filter(session => staffHasClassScope(staff, session));
    const accessibleSessions = scopedSessions.filter(session =>
      sessionMatchesClassScope(session, template) &&
      session.gymIds.every(id => staff.gymIds.has(id)) &&
      staffCanManageSession(staff, session),
    );
    const assigned = template.teacherIds.some(
      (id) => id === staff.teacher?._id,
    );
    if (!staff.isAdmin && !assigned && !accessibleSessions.length) return null;

    const now = Date.now();
    const today = academyToday(now);
    const future = (staff.isAdmin || assigned ? scopedSessions : accessibleSessions)
      .filter(session => session.startsAt > now)
      .sort((a, b) => a.startsAt - b.startsAt);
    let nextScheduleDate = future.find(session => session.status === "Scheduled")?.sessionDate;
    if (staff.isAdmin || assigned) {
      const occupiedDates = new Set(scopedSessions.flatMap(session =>
        session.originalSessionDate
          ? [session.sessionDate, session.originalSessionDate]
          : [session.sessionDate],
      ));
      for (let offset = 0; offset < 14; offset++) {
        const date = academyToday(now + offset * 86_400_000);
        const time = recurringTime(template, date);
        if (!occupiedDates.has(date) && time?.endsAt && time.startsAt > now) {
          if (!nextScheduleDate || date < nextScheduleDate) nextScheduleDate = date;
          break;
        }
      }
    }
    const sessions = accessibleSessions
      .filter(
        (session) =>
          session.sessionDate <= today &&
          session.startsAt <= now,
      )
      .sort(
        (a, b) =>
          b.sessionDate.localeCompare(a.sessionDate) || b.startsAt - a.startsAt,
      )
      .map(({ _id, sessionDate, startsAt, status, originalSessionDate, originalStartsAt }) => ({
        _id,
        sessionDate,
        startsAt,
        status,
        ...(originalStartsAt !== undefined && originalStartsAt !== startsAt ? {
          originalSessionDate,
          originalStartsAt,
        } : {}),
      }));

    return {
      title: classTitle(template),
      isAdmin: staff.isAdmin,
      canRecord: staff.isAdmin || assigned,
      canManageSchedule: staff.isAdmin || assigned || future.length > 0,
      nextScheduleDate: nextScheduleDate ?? future[0]?.sessionDate ?? today,
      sessions,
      today,
    };
  },
});

export const getStaffClassCalendar = query({
  args: { classId: v.id("classes"), month: v.string() },
  handler: async (ctx, { classId, month }) => {
    const firstDay = `${month}-01`;
    assertPlanDate(firstDay);
    const staff = await getClassStaff(ctx);
    const template = await ctx.db.get(classId);
    if (
      !template ||
      !staffHasClassScope(staff, template) ||
      !template.gymIds.every((id) => staff.gymIds.has(id)) ||
      (!staff.isAdmin &&
        !template.teacherIds.some((id) => id === staff.teacher?._id))
    ) {
      return [];
    }

    const now = Date.now();
    const today = academyToday(now);
    const nextMonth = addPlanMonths(firstDay, 1);
    if (firstDay > today) return [];
    const lastDay =
      today < nextMonth
        ? Number(today.slice(8))
        : new Date(Date.parse(nextMonth) - 86_400_000).getUTCDate();
    const sessions = await staffClassSessions(ctx, classId).collect();
    const occupiedDates = new Set(
      sessions.flatMap((session) =>
        session.originalSessionDate
          ? [session.sessionDate, session.originalSessionDate]
          : [session.sessionDate],
      ),
    );
    const dates: string[] = [];
    for (let day = 1; day <= lastDay; day++) {
      const date = `${month}-${String(day).padStart(2, "0")}`;
      const time = recurringTime(template, date);
      if (!occupiedDates.has(date) && time?.endsAt && time.startsAt <= now) {
        dates.push(date);
      }
    }
    return dates;
  },
});

export const getStaffClassMonthSummary = query({
  args: { classId: v.id("classes"), month: v.string() },
  handler: async (ctx, { classId, month }) => {
    const start = month + "-01";
    assertPlanDate(start);
    const end = addPlanMonths(start, 1);
    const staff = await getClassStaff(ctx);
    const template = await ctx.db.get(classId);
    if (!template || !staffHasClassScope(staff, template)) return [];

    const sessions = await ctx.db
      .query("classSessions")
      .withIndex("by_classId_sessionDate", (q) =>
        q
          .eq("classId", classId)
          .gte("sessionDate", start)
          .lt("sessionDate", end),
      )
      .collect();
    const now = Date.now();
    return Promise.all(
      sessions
        .filter(
          (session) =>
            session.startsAt <= now &&
            sessionMatchesClassScope(session, template) &&
            session.gymIds.every((id) => staff.gymIds.has(id)) &&
            staffCanManageSession(staff, session),
        )
        .map(async (session) => {
          const [log, attendance, enrollments] = await Promise.all([
            sessionLog(ctx, session._id),
            ctx.db
              .query("attendance")
              .withIndex("by_classSessionId", (q) =>
                q.eq("classSessionId", session._id),
              )
              .collect(),
            ctx.db
              .query("enrollments")
              .withIndex("by_classSessionId", (q) =>
                q.eq("classSessionId", session._id),
              )
              .collect(),
          ]);
          const teacherIds = log ? [log.ledByTeacherId] : session.teacherIds;
          const teachers = await Promise.all(
            teacherIds.map((id) => ctx.db.get(id)),
          );
          const statuses = new Map<
            Id<"students">,
            "Present" | "Absent" | "Confirmed"
          >();
          for (const row of enrollments) {
            if (row.status === "Confirmed")
              statuses.set(row.studentId, "Confirmed");
          }
          for (const row of attendance) statuses.set(row.studentId, row.status);
          const students = await Promise.all(
            [...statuses].map(async ([id, status]) => ({
              student: await ctx.db.get(id),
              status,
            })),
          );
          const valid = students.filter(({ student }) =>
            student?.gymIds.some((id) => session.gymIds.includes(id)),
          );
          return {
            id: session._id,
            teacherNames: teachers.flatMap((teacher) =>
              teacher?.gymIds.some((id) => session.gymIds.includes(id))
                ? [teacher.name]
                : [],
            ),
            present: valid.filter((row) => row.status === "Present").length,
            pending: valid.filter((row) => row.status === "Confirmed").length,
          };
        }),
    );
  },
});

export const getStaffUpcomingOccurrences = query({
  args: { classId: v.id("classes"), refreshDay: v.string() },
  handler: async (ctx, { classId }) => {
    const template = await ctx.db.get(classId);
    const staff = await getClassStaff(ctx);
    if (!template || !staffHasClassScope(staff, template)) return [];
    const now = Date.now();
    const dates = Array.from({ length: 28 }, (_, i) =>
      academyToday(now + i * 86_400_000),
    );
    const occurrences = await Promise.all(
      dates.map(async (date) => {
        const result = await resolveScheduleOccurrence(
          ctx,
          template,
          staff,
          date,
        );
        if (
          result?.kind !== "occurrence" ||
          !result.canManage ||
          result.startsAt <= now ||
          (result.session && result.session.status !== "Scheduled") ||
          (result.session && result.session.sessionDate !== date)
        )
          return null;
        return {
          date,
          startsAt: result.startsAt,
          endsAt: result.endsAt,
          teacherIds: result.session?.teacherIds ?? template.teacherIds,
          gymIds: result.gymIds,
        };
      }),
    );
    const visible = occurrences.filter((row) => row !== null).slice(0, 3);
    const teachers = new Map(
      await Promise.all(
        [...new Set(visible.flatMap((row) => row.teacherIds))].map(
          async (id) => [id, await ctx.db.get(id)] as const,
        ),
      ),
    );
    return visible.map(({ gymIds, teacherIds, ...row }) => ({
      ...row,
      teacherNames: teacherIds.flatMap((id) => {
        const teacher = teachers.get(id);
        return teacher?.gymIds.some((gymId) => gymIds.includes(gymId))
          ? [teacher.name]
          : [];
      }),
    }));
  },
});

export const getTeacherNextToday = query({
  args: { refreshMinute: v.number() },
  handler: async (ctx) => {
    const staff = await getClassStaff(ctx);
    if (!staff.teacher) return null;
    const teacherId = staff.teacher._id;
    const now = Date.now();
    const today = academyToday(now);
    const gymIds = [...staff.gymIds];
    const [templates, actual, moved] = await Promise.all([
      ctx.db
        .query("classes")
        .withIndex("by_academy_scope", (q) => q.eq("gymIds", gymIds))
        .collect(),
      ctx.db
        .query("classSessions")
        .withIndex("by_academy_date", (q) =>
          q.eq("gymIds", gymIds).eq("sessionDate", today),
        )
        .collect(),
      ctx.db
        .query("classSessions")
        .withIndex("by_academy_original_date", (q) =>
          q.eq("gymIds", gymIds).eq("originalSessionDate", today),
        )
        .collect(),
    ]);
    const occupied = new Set([...actual, ...moved].map((row) => row.classId));
    const upcoming = templates
      .flatMap((template) => {
        const sessions = actual.filter(
          (row) =>
            row.classId === template._id &&
            row.status === "Scheduled" &&
            row.startsAt > now &&
            row.teacherIds.includes(teacherId) &&
            sessionMatchesClassScope(row, template),
        );
        if (
          !occupied.has(template._id) &&
          template.teacherIds.includes(teacherId)
        ) {
          const time = recurringTime(template, today);
          if (time?.endsAt && time.startsAt > now)
            return [{ template, ...time, endsAt: time.endsAt }];
        }
        return sessions.map(({ startsAt, endsAt }) => ({
          template,
          startsAt,
          endsAt,
        }));
      })
      .sort((a, b) => a.startsAt - b.startsAt)[0];
    if (!upcoming) return null;
    const { template, startsAt, endsAt } = upcoming;
    const units = await Promise.all(
      template.unityIds.map((id) => ctx.db.get(id)),
    );
    return {
      classId: template._id,
      classType: template.classType,
      title: classTitle(template),
      startsAt,
      endsAt,
      units: units.flatMap((unit) =>
        unit?.gymId && staff.gymIds.has(unit.gymId)
          ? [unit.name || unit.address]
          : [],
      ),
    };
  },
});

function sessionLog(ctx: Pick<QueryCtx, "db">, sessionId: Id<"classSessions">) {
  return ctx.db
    .query("classSessionLogs")
    .withIndex("by_sessionId", (q) => q.eq("sessionId", sessionId))
    .unique();
}

async function staffHistorySession(
  ctx: Pick<QueryCtx, "db" | "auth">,
  sessionId: Id<"classSessions">,
) {
  const staff = await getClassStaff(ctx);
  const session = await ctx.db.get(sessionId);
  const template = session && (await ctx.db.get(session.classId));
  if (
    !session ||
    !template ||
    !sessionMatchesClassScope(session, template) ||
    !session.gymIds.every(id => staff.gymIds.has(id)) ||
    !staffCanManageSession(staff, session) ||
    session.status === "Cancelled" ||
    session.sessionDate > academyToday() ||
    session.startsAt > Date.now()
  ) {
    throw new ConvexError("Esta sessão não está disponível no histórico.");
  }
  const sessionGyms = new Set(
    session.gymIds.filter((id) => staff.gymIds.has(id)),
  );
  return { staff, session, sessionGyms, template };
}

export const getStaffSessionLog = query({
  args: { sessionId: v.id("classSessions") },
  handler: async (ctx, { sessionId }) => {
    const { staff, session, sessionGyms, template } = await staffHistorySession(
      ctx,
      sessionId,
    );
    const [
      log,
      assignedTeachers,
      availableTeachers,
      enrollments,
      attendance,
      academyStudents,
    ] = await Promise.all([
      sessionLog(ctx, sessionId),
      Promise.all(session.teacherIds.map((id) => ctx.db.get(id))),
      staff.isAdmin ? ctx.db.query("teachers").collect() : [],
      ctx.db
        .query("enrollments")
        .withIndex("by_classSessionId", (q) => q.eq("classSessionId", sessionId))
        .collect(),
      ctx.db
        .query("attendance")
        .withIndex("by_classSessionId", (q) => q.eq("classSessionId", sessionId))
        .collect(),
      ctx.db.query("students").collect(),
    ]);
    const teacherInScope = (
      teacher: Doc<"teachers"> | null,
    ): teacher is Doc<"teachers"> =>
      teacher !== null && teacher.gymIds.some((id) => sessionGyms.has(id));
    const toName = ({ _id, name, belt }: Doc<"teachers">) => ({ id: _id, name, belt });
    const roster = new Map<
      Id<"students">,
      "Confirmed" | "Present" | "Absent"
    >();
    const confirmed = new Set(enrollments.flatMap(enrollment =>
      enrollment.status === "Confirmed" ? [enrollment.studentId] : [],
    ));
    for (const studentId of confirmed) roster.set(studentId, "Confirmed");
    for (const row of attendance) roster.set(row.studentId, row.status);
    const eligibleStudents = academyStudents
      .filter((student) => student.gymIds.some((id) => sessionGyms.has(id)))
      .map((student) => ({
        id: student._id,
        name: student.name,
        belt: student.belt,
        degree: student.degree,
        picture: studentPhotoPath(student),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const students = eligibleStudents.flatMap((student) => {
      const status = roster.get(student.id);
      return status ? [{ ...student, status, confirmedByStudent: confirmed.has(student.id) }] : [];
    });
    const leadTeacher = log ? await ctx.db.get(log.ledByTeacherId) : null;
    return {
      session: {
        title: classTitle(template),
        date: session.sessionDate,
        startsAt: session.startsAt,
        status: session.status,
      },
      students,
      availableStudents: eligibleStudents
        .filter(({ id }) => roster.get(id) !== "Present")
        .map(({ id, name, belt, degree }) => ({ id, name, belt, degree })),
      teachers: assignedTeachers.filter(teacherInScope).map(toName),
      eligibleTeachers: availableTeachers
        .filter(teacherInScope)
        .map(toName)
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      leadTeacher: teacherInScope(leadTeacher) ? toName(leadTeacher) : null,
      groupPhotoUpdatedAt: visiblePhoto(log) && log?.groupPhotoStorageId && await canDisplayPhoto(ctx, log.groupPhotoStorageId)
        ? log.groupPhotoUpdatedAt ?? log._creationTime : null,
      groupPhotoPending: Boolean(log?.groupPhotoStorageId && (await photoReview(ctx, log.groupPhotoStorageId))?.status === "pending"),
      notes: log?.notes ?? "",
      viewerTeacherId: staff.teacher?._id ?? null,
      isAdmin: staff.isAdmin,
    };
  },
});

async function setSessionStudentAttendance(
  ctx: MutationCtx,
  sessionId: Id<"classSessions">,
  studentIds: Id<"students">[],
  status: "Present" | "Absent" | "Unmarked" = "Present",
) {
  const { staff, session, sessionGyms } = await staffHistorySession(
    ctx,
    sessionId,
  );
  const uniqueIds = [...new Set(studentIds)];
  const students = await Promise.all(uniqueIds.map((id) => ctx.db.get(id)));
  if (
    students.some((student) => !student?.gymIds.some((id) => sessionGyms.has(id)))
  ) {
    throw new ConvexError("Selecione apenas alunos da academia desta aula.");
  }
  if (status === "Unmarked") {
    await Promise.all(uniqueIds.map(studentId => clearAttendance(ctx, sessionId, studentId)));
    return;
  }
  const markedByTeacherId =
    staff.teacher?._id ??
    (await sessionLog(ctx, sessionId))?.ledByTeacherId ??
    session.teacherIds[0];
  if (!markedByTeacherId) {
    throw new ConvexError("Defina o professor responsável pela aula primeiro.");
  }
  await Promise.all(
    uniqueIds.map((studentId) =>
      writeAttendance(ctx, {
        classSessionId: sessionId,
        studentId,
        status,
        markedByTeacherId,
      }),
    ),
  );
}

export const markStaffSessionPresence = mutation({
  args: { sessionId: v.id("classSessions"), studentId: v.id("students") },
  handler: (ctx, { sessionId, studentId }) =>
    setSessionStudentAttendance(ctx, sessionId, [studentId]),
});

export const markStaffSessionPresences = mutation({
  args: {
    sessionId: v.id("classSessions"),
    studentIds: v.array(v.id("students")),
  },
  handler: (ctx, { sessionId, studentIds }) =>
    setSessionStudentAttendance(ctx, sessionId, studentIds),
});

export const correctStaffSessionAttendance = mutation({
  args: {
    sessionId: v.id("classSessions"),
    studentId: v.id("students"),
    status: v.union(v.literal("Present"), v.literal("Absent"), v.literal("Unmarked")),
  },
  handler: (ctx, { sessionId, studentId, status }) =>
    setSessionStudentAttendance(ctx, sessionId, [studentId], status),
});

export const recordClassDate = mutation({
  args: {
    classId: v.id("classes"),
    date: v.string(),
    prepareOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, { classId, date, prepareOnly }) => {
    const staff = await getClassStaff(ctx);
    const template = await ctx.db.get(classId);
    if (
      !template ||
      !staffHasClassScope(staff, template) ||
      (!staff.isAdmin &&
        !template.teacherIds.some((id) => id === staff.teacher?._id))
    ) {
      throw new ConvexError("Você não tem permissão para registrar esta aula.");
    }
    assertPlanDate(date);
    if (date > academyToday())
      throw new ConvexError("Selecione a data de uma aula já realizada.");

    const sessions = await sessionsOnClassDate(ctx, classId, date).collect();
    if (sessions.length) {
      const available = sessions.filter(
        (session) =>
          session.status !== "Cancelled" &&
          session.startsAt <= Date.now() &&
          sessionMatchesClassScope(session, template) &&
          session.gymIds.every(id => staff.gymIds.has(id)) &&
          staffCanManageSession(staff, session),
      );
      if (available.length === 1 && sessions.length === 1)
        return available[0]._id;
      throw new ConvexError(
        "Já existe um registro para esta data. Selecione uma sessão disponível no histórico.",
      );
    }
    const moved = await movedSessions(ctx, date, classId).first();
    if (moved) {
      throw new ConvexError("Esta aula foi reagendada. Consulte a nova data no histórico.");
    }

    if (!template.gymIds.every((id) => staff.gymIds.has(id))) {
      throw new ConvexError(
        "Você não tem permissão para registrar esta aula em todas as suas academias.",
      );
    }
    const time = recurringTime(template, date);
    if (!time || time.endsAt === null) {
      throw new ConvexError(
        "Selecione um dia da programação da aula e confira o horário e a duração no cadastro.",
      );
    }
    const now = Date.now();
    if (time.startsAt > now)
      throw new ConvexError("Selecione uma aula que já começou.");
    await assertClassAssignments(ctx, template);
    const sessionId = await ctx.db.insert("classSessions", {
      classId,
      sessionDate: date,
      startsAt: time.startsAt,
      endsAt: time.endsAt,
      teacherIds: template.teacherIds,
      gymIds: template.gymIds,
      unityIds: template.unityIds,
      status: prepareOnly ? "Scheduled" : "Completed",
      createdAt: now,
      updatedAt: now,
    });
    if (prepareOnly) return sessionId;
    const leadId = staff.isAdmin
      ? template.teacherIds.length === 1
        ? template.teacherIds[0]
        : undefined
      : staff.teacher?._id;
    const lead = leadId && (await ctx.db.get(leadId));
    if (lead && lead.gymIds.some((id) => template.gymIds.includes(id))) {
      await ctx.db.insert("classSessionLogs", {
        sessionId,
        ledByTeacherId: lead._id,
        notes: "",
        updatedAt: now,
      });
    }
    return sessionId;
  },
});

const sessionLogArgs = {
  sessionId: v.id("classSessions"),
  ledByTeacherId: v.optional(v.id("teachers")),
  notes: v.string(),
};

async function saveSessionLog(
  ctx: MutationCtx,
  { sessionId, ledByTeacherId, notes }: {
    sessionId: Id<"classSessions">;
    ledByTeacherId?: Id<"teachers">;
    notes: string;
  },
  groupPhotoStorageId?: Id<"_storage">,
) {
  const { staff, session, sessionGyms } = await staffHistorySession(
    ctx,
    sessionId,
  );
  const previous = await sessionLog(ctx, sessionId);
  const previousPhoto = previous?.groupPhotoStorageId;
  const teacherId = staff.isAdmin
    ? ledByTeacherId
    : (previous?.ledByTeacherId ?? staff.teacher?._id);
  const teacher = teacherId && (await ctx.db.get(teacherId));
  if (!teacher || !teacher.gymIds.some((id) => sessionGyms.has(id))) {
    throw new ConvexError("Selecione o professor responsável pela aula.");
  }
  const content = notes.trim();
  if (content.length > 3000)
    throw new ConvexError("A observação deve ter até 3.000 caracteres.");
  const now = Date.now();
  const uploadedBy = groupPhotoStorageId ? (await getAuthUserIdentity(ctx)).subject : undefined;
  const log = {
    sessionId,
    ledByTeacherId: teacher._id,
    notes: content,
    updatedAt: now,
    ...(groupPhotoStorageId ? { groupPhotoStorageId, groupPhotoUploadedBy: uploadedBy, groupPhotoUpdatedAt: Math.max(now, (previous?.groupPhotoUpdatedAt ?? 0) + 1) } : {}),
  };
  if (previous) await ctx.db.patch(previous._id, log);
  else await ctx.db.insert("classSessionLogs", log);
  await ctx.db.patch(sessionId, {
    status: "Completed",
    teacherIds: [...new Set([...session.teacherIds, teacher._id])],
    updatedAt: now,
  });
  if (groupPhotoStorageId && uploadedBy && !staff.isAdmin) {
    await queuePhotoReview(ctx, {
      gymId: session.gymIds[0], target: { sessionId }, storageId: groupPhotoStorageId,
      uploadedBy, reportedBy: uploadedBy, reason: "Foto da turma enviada para aprovação.",
    });
  }
  if (groupPhotoStorageId && previousPhoto && previousPhoto !== groupPhotoStorageId) {
    await ctx.storage.delete(previousPhoto);
    const identity = await getAuthUserIdentity(ctx);
    await ctx.db.insert("classPhotoRemovalEvents", {
      sessionId, gymIds: session.gymIds, reason: "replaced", actorId: identity.subject, removedAt: now,
    });
  }
}

export const saveStaffSessionLog = mutation({
  args: sessionLogArgs,
  handler: saveSessionLog,
});

export const authorizeStaffSessionPhoto = internalMutation({
  args: { sessionId: v.id("classSessions") },
  handler: async (ctx, { sessionId }) => {
    const { sessionGyms } = await staffHistorySession(ctx, sessionId);
    const gymId = sessionGyms.values().next().value;
    if (!gymId) throw new ConvexError("Academia não encontrada.");
    const identity = await getAuthUserIdentity(ctx);
    return reserveAcademyCapacity(ctx, "photo", gymId, identity.subject);
  },
});

export const saveStaffSessionPhoto = internalMutation({
  args: { ...sessionLogArgs, storageId: v.id("_storage") },
  handler: (ctx, { storageId, ...args }) => saveSessionLog(ctx, args, storageId),
});

export const saveStaffSessionLogWithPhoto = action({
  args: { ...sessionLogArgs, base64: v.string() },
  handler: async (ctx, { base64, ...args }): Promise<void> => {
    if (!await ctx.runMutation(internal.classSessions.authorizeStaffSessionPhoto, { sessionId: args.sessionId })) {
      throw new ConvexError("Limite de envio de fotos atingido. Tente novamente na próxima hora.");
    }
    let bytes;
    try {
      bytes = decodeImageBase64(base64, "image/jpeg");
    } catch (cause) {
      throw new ConvexError(cause instanceof Error ? cause.message : "Foto inválida.");
    }
    const storageId = await ctx.storage.store(new Blob([bytes], { type: "image/jpeg" }));
    try {
      await ctx.runMutation(internal.classSessions.saveStaffSessionPhoto, { ...args, storageId });
    } catch (cause) {
      await ctx.storage.delete(storageId);
      throw cause;
    }
  },
});

async function removeGroupPhoto(
  ctx: MutationCtx,
  log: Doc<"classSessionLogs">,
  gymIds: Id<"gyms">[],
  reason: "manual" | "expired",
  actorId?: string,
) {
  if (log.groupPhotoStorageId) {
    await ctx.storage.delete(log.groupPhotoStorageId);
    await ctx.db.insert("classPhotoRemovalEvents", {
      sessionId: log.sessionId, gymIds, reason, actorId, removedAt: Date.now(),
    });
  }
  await ctx.db.patch(log._id, {
    groupPhotoStorageId: undefined, groupPhotoUpdatedAt: undefined, groupPhotoUploadedBy: undefined,
  });
}

export const reportStaffSessionPhoto = mutation({
  args: { sessionId: v.id("classSessions"), expectedUploadedAt: v.number(), reason: v.string() },
  handler: async (ctx, { sessionId, expectedUploadedAt, reason }) => {
    const { session } = await staffHistorySession(ctx, sessionId);
    const log = await sessionLog(ctx, sessionId);
    if (!log?.groupPhotoStorageId || !visiblePhoto(log) || (log.groupPhotoUpdatedAt ?? log._creationTime) !== expectedUploadedAt) {
      throw new ConvexError("A foto foi alterada ou removida. Atualize a tela.");
    }
    const { subject } = await getAuthUserIdentity(ctx);
    await queuePhotoReview(ctx, {
      gymId: session.gymIds[0], target: { sessionId }, storageId: log.groupPhotoStorageId,
      uploadedBy: log.groupPhotoUploadedBy, reportedBy: subject, reason,
    });
  },
});

export const removeStaffSessionPhoto = mutation({
  args: { sessionId: v.id("classSessions"), expectedUploadedAt: v.number() },
  handler: async (ctx, { sessionId, expectedUploadedAt }) => {
    const { session } = await staffHistorySession(ctx, sessionId);
    const log = await sessionLog(ctx, sessionId);
    if (!log?.groupPhotoStorageId) return;
    if ((log.groupPhotoUpdatedAt ?? log._creationTime) !== expectedUploadedAt) {
      throw new ConvexError("A foto foi alterada. Atualize a página e tente novamente.");
    }
    const identity = await getAuthUserIdentity(ctx);
    await removeGroupPhoto(ctx, log, session.gymIds, "manual", identity.subject);
  },
});

export const expireClassPhotos = internalMutation({
  args: {},
  handler: async ctx => {
    const cutoff = Date.now() - classPhotoRetentionMs;
    const logs = await ctx.db.query("classSessionLogs")
      .withIndex("by_groupPhotoUpdatedAt", q => q.gt("groupPhotoUpdatedAt", undefined).lte("groupPhotoUpdatedAt", cutoff))
      .take(100);
    for (const log of logs) {
      const session = await ctx.db.get(log.sessionId);
      await removeGroupPhoto(ctx, log, session?.gymIds ?? [], "expired");
    }
    if (logs.length) console.info("security.class_photo_retention", { processed: logs.length });
    if (logs.length === 100) await ctx.scheduler.runAfter(0, internal.classSessions.expireClassPhotos, {});
    return logs.length;
  },
});

export const resolveStaffSessionPhoto = internalQuery({
  args: { sessionId: v.id("classSessions") },
  handler: async (ctx, { sessionId }) => {
    try {
      await staffHistorySession(ctx, sessionId);
    } catch {
      return null;
    }
    const log = await sessionLog(ctx, sessionId);
    return visiblePhoto(log) && log?.groupPhotoStorageId && await canDisplayPhoto(ctx, log.groupPhotoStorageId)
      ? log.groupPhotoStorageId : null;
  },
});

export const getStaffSessionPhoto = action({
  args: { sessionId: v.id("classSessions") },
  handler: async (ctx, { sessionId }): Promise<ArrayBuffer | null> => {
    const storageId = await ctx.runQuery(internal.classSessions.resolveStaffSessionPhoto, { sessionId });
    if (!storageId) return null;
    const photo = await ctx.storage.get(storageId);
    return photo ? await photo.arrayBuffer() : null;
  },
});

function wasTaught(
  session: Doc<"classSessions"> | null,
  today: string,
): session is Doc<"classSessions"> {
  return (
    session !== null &&
    session.status === "Completed" &&
    session.sessionDate <= today &&
    session.startsAt <= Date.now()
  );
}

export const getTeacherClassHistory = query({
  args: { teacherId: v.optional(v.id("teachers")), refreshMonth: v.optional(v.string()) },
  handler: async (ctx, { teacherId }) => {
    const staff = await getClassStaff(ctx);
    const targetId = teacherId ?? staff.teacher?._id;
    if (!targetId || (!staff.isAdmin && targetId !== staff.teacher?._id))
      return null;

    const teacher = await ctx.db.get(targetId);
    if (!teacher) return null;
    const sharedGyms = new Set(
      teacher.gymIds.filter((id) => staff.gymIds.has(id)),
    );
    if (!sharedGyms.size) return null;

    const logs = await ctx.db
      .query("classSessionLogs")
      .withIndex("by_ledByTeacherId", (q) => q.eq("ledByTeacherId", targetId))
      .collect();
    const today = academyToday();
    const month = today.slice(0, 7);
    const sessions = (
      await Promise.all(logs.map((log) => ctx.db.get(log.sessionId)))
    )
      .filter(
        (session): session is Doc<"classSessions"> =>
          wasTaught(session, today) &&
          session.gymIds.some((id) => sharedGyms.has(id)),
      )
      .sort(
        (a, b) =>
          b.sessionDate.localeCompare(a.sessionDate) || b.startsAt - a.startsAt,
      );
    const [templates, units] = await Promise.all([
      Promise.all(
        [...new Set(sessions.map((session) => session.classId))].map(
          async (id) => [id, await ctx.db.get(id)] as const,
        ),
      ),
      Promise.all(
        [...new Set(sessions.flatMap((session) => session.unityIds))].map(
          async (id) => [id, await ctx.db.get(id)] as const,
        ),
      ),
    ]);
    const templatesById = new Map(templates);
    const unitsById = new Map(units);
    const monthlySessions = sessions.filter(session => session.sessionDate.startsWith(month));
    const monthlyMinutes = Math.round(monthlySessions.reduce(
      (total, session) => total + Math.max(0, session.endsAt - session.startsAt),
      0,
    ) / 60_000);
    const classes = sessions.map((session) => {
      const template = templatesById.get(session.classId);
      const visibleTemplate =
        template && staffHasClassScope(staff, template) ? template : null;
      return {
        sessionId: session._id,
        classId:
          visibleTemplate && staffCanManageSession(staff, session)
            ? session.classId
            : null,
        title: classTitle(visibleTemplate),
        date: session.sessionDate,
        startsAt: session.startsAt,
        units: session.unityIds.flatMap((id) => {
          const unit = unitsById.get(id);
          return unit?.gymId && sharedGyms.has(unit.gymId)
            ? [unit.name || unit.address]
            : [];
        }),
      };
    });
    return {
      isAdmin: staff.isAdmin,
      teacher: {
        id: teacher._id,
        name: teacher.name,
        picture: teacher.picture,
        belt: teacher.belt,
        role: teacher.role,
      },
      classes,
      monthly: { month, classes: monthlySessions.length, minutes: monthlyMinutes },
    };
  },
});

export const getMonthlyTeachingCounts = query({
  args: { month: v.string() },
  handler: async (ctx, { month }) => {
    const staff = await getClassStaff(ctx);
    if (!staff.isAdmin) throw new Error("Forbidden: admin role required");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
      throw new Error("Invalid month. Expected YYYY-MM.");
    const start = `${month}-01`;
    const end = addPlanMonths(start, 1);
    const today = academyToday();
    const sessions = await ctx.db
      .query("classSessions")
      .withIndex("by_academy_date", q =>
        q.eq("gymIds", [...staff.gymIds]).gte("sessionDate", start).lt("sessionDate", end),
      )
      .collect();
    const logs = await Promise.all(
      sessions
        .filter(
          (session) =>
            wasTaught(session, today) && staffHasClassScope(staff, session),
        )
        .map((session) => sessionLog(ctx, session._id)),
    );
    const counts = new Map<Id<"teachers">, number>();
    for (const log of logs) {
      if (log)
        counts.set(
          log.ledByTeacherId,
          (counts.get(log.ledByTeacherId) ?? 0) + 1,
        );
    }
    return [...counts].map(([teacherId, total]) => ({ teacherId, total }));
  },
});
