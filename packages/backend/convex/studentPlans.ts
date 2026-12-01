import { paginationOptsValidator, type PaginationOptions } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { withProtectedStudentPhoto } from "./lib/studentPhotos";
import {
  academyToday, academyStudentDueDay, assertActiveStudentCapacity, assertPaymentAmount, assertPlanDate, currentPlanPeriod, getStudentPlan, isPlanPeriod, monthlyPaymentDueDate, paymentKey,
  planTypeValidator, requireStudentPlanAdmin, scheduledPlanPeriods, studentPlanAmount
} from "./lib/studentPlans";

async function loadStudentBillingUnit(
  ctx: QueryCtx,
  student: Doc<"students">,
  gymId: Id<"gyms"> | undefined,
) {
  if (!gymId) return;
  for (const unityId of student.unityIds) {
    const unit = await ctx.db.get(unityId);
    if (unit?.gymId === gymId) return unit;
  }
}

async function academyPaymentOverview(ctx: QueryCtx, pagination?: PaginationOptions, expectedGymId?: Id<"gyms">) {
    const principal = await requireAdmin(ctx);
    const gymId = principal.teacher?.gymIds[0] ?? principal.student?.gymIds[0];
    if (!gymId) throw new Error("Academia não encontrada.");

    const today = academyToday();
    const academyLinks = ctx.db.query("academyStudentLinks")
      .withIndex("by_gymId", q => q.eq("gymId", gymId));
    const indexingComplete = await ctx.db.query("academyStudentLinkState").first();
    if (pagination && (!indexingComplete || expectedGymId !== gymId)) {
      return { today, rows: [], units: [], isDone: true, continueCursor: "" };
    }
    const [links, units, dueDay] = await Promise.all([
      pagination ? academyLinks.paginate({ ...pagination, numItems: Math.min(40, pagination.numItems) })
        : indexingComplete ? academyLinks.take(501) : [],
      ctx.db.query("unities").withIndex("by_gymId", q => q.eq("gymId", gymId)).collect(),
      academyStudentDueDay(ctx, gymId),
    ]);
    if (Array.isArray(links) && links.length > 500) {
      throw new Error("Atualize o portal para consultar todas as mensalidades.");
    }
    const academyUnits = units.map(unit => ({ id: unit._id, name: unit.name || unit.address }));
    const unitsById = new Map(units.map(unit => [unit._id, unit]));
    // The previous web release still uses the legacy query while the deployment backfills.
    const students = indexingComplete
      ? await Promise.all((Array.isArray(links) ? links : links.page).map(({ studentId }) => ctx.db.get(studentId)))
      : await ctx.db.query("students").collect();
    const academyStudents = students.filter((student): student is Doc<"students"> =>
      student !== null && student.gymIds.includes(gymId));
    const monthStart = `${today.slice(0, 7)}-01`;
    const rows = await Promise.all(academyStudents.map(async student => {
      const plan = getStudentPlan(student, today);
      const monthlyPayments = await ctx.db.query("studentPayments")
        .withIndex("by_studentId_paidOn", q => q.eq("studentId", student._id)
          .gte("paidOn", monthStart).lte("paidOn", today))
        .collect();
      const received = { amountCents: 0, knownAmounts: 0, missingAmounts: 0 };
      for (const payment of monthlyPayments) {
        if (!payment.paid) continue;
        if (payment.amountCents === undefined) received.missingAmounts++;
        else {
          received.amountCents += payment.amountCents;
          received.knownAmounts++;
        }
      }
      const profile = {
        id: student._id,
        name: student.name,
        unitIds: student.unityIds.filter(id => unitsById.has(id)),
        planType: plan.type,
        received,
      };
      if (plan.startDate > today) {
        return {
          ...profile,
          status: plan.isActive ? "upcoming" as const : "inactive" as const,
          period: null,
          dueDate: null,
          paidOn: null,
          amountCents: null,
          reminder: null,
        };
      }

      const period = currentPlanPeriod(plan, today, dueDay);
      const dueDate = monthlyPaymentDueDate(period, dueDay, plan.startDate);
      const [payment, reminder] = await Promise.all([
        monthlyPayments.find(payment => paymentKey(payment) === paymentKey(period)) ?? ctx.db.query("studentPayments").withIndex("by_period", q => q
          .eq("studentId", student._id)
          .eq("planType", period.planType)
          .eq("periodStart", period.periodStart)
          .eq("periodEnd", period.periodEnd)).unique(),
        plan.type === "Mensal"
          ? ctx.db.query("monthlyPaymentReminders").withIndex("by_student_gym_month", q => q
            .eq("studentId", student._id)
            .eq("gymId", gymId)
            .eq("month", today.slice(0, 7))).unique()
          : null,
      ]);
      const status = !plan.isActive ? "inactive" as const
        : payment?.paid ? "paid" as const
        : dueDate && today > dueDate ? "overdue" as const
        : "pending" as const;
      return {
        ...profile,
        status,
        period,
        dueDate,
        paidOn: payment?.paid ? payment.paidOn ?? null : null,
        amountCents: payment?.paid
          ? payment.amountCents ?? null
          : studentPlanAmount(plan, unitsById.get(profile.unitIds[0])?.studentPlanPrices) ?? null,
        reminder: reminder ? {
          status: reminder.sentAt !== undefined ? "sent" as const
            : reminder.failedAt !== undefined ? "failed" as const
            : "processing" as const,
          at: reminder.sentAt ?? reminder.failedAt ?? null,
        } : null,
      };
    }));
    return {
      today, rows, units: academyUnits,
      isDone: Array.isArray(links) || links.isDone,
      continueCursor: Array.isArray(links) ? "" : links.continueCursor,
    };
}

export const getAcademyPaymentOverview = query({
  args: { refreshDay: v.string() },
  handler: ctx => academyPaymentOverview(ctx),
});

export const getAcademyPaymentPage = query({
  args: { refreshDay: v.string(), gymId: v.id("gyms"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { gymId, paginationOpts }) => {
    const { rows, isDone, continueCursor } = await academyPaymentOverview(ctx, paginationOpts, gymId);
    return { page: rows, isDone, continueCursor };
  },
});

export const getAcademyPaymentUnits = query({
  args: {},
  handler: async ctx => {
    const principal = await requireAdmin(ctx);
    const gymId = principal.teacher?.gymIds[0] ?? principal.student?.gymIds[0];
    if (!gymId) return { gymId: null, indexed: false, units: [] };
    const [units, state] = await Promise.all([
      ctx.db.query("unities").withIndex("by_gymId", q => q.eq("gymId", gymId)).collect(),
      ctx.db.query("academyStudentLinkState").first(),
    ]);
    return { gymId, indexed: state !== null, units: units.map(unit => ({ id: unit._id, name: unit.name || unit.address })) };
  },
});

export const getStudentBilling = query({
  args: { studentId: v.id("students"), refreshDay: v.optional(v.string()) },
  handler: async (ctx, {studentId}) => {
    const {student, principal} = await requireStudentPlanAdmin(ctx, studentId);
    const today = academyToday();
    const plan = getStudentPlan(student, today);
    const gymId = principal.teacher?.gymIds[0] ?? principal.student?.gymIds[0];
    const [records, dueDay, unit] = await Promise.all([
      ctx.db.query("studentPayments").withIndex("by_studentId", q => q.eq("studentId", studentId)).collect(),
      academyStudentDueDay(ctx, gymId),
      loadStudentBillingUnit(ctx, student, gymId),
    ]);
    const amountCents = studentPlanAmount(plan, unit?.studentPlanPrices);
    const periods = new Map(scheduledPlanPeriods(plan, today).map(period => [paymentKey(period), {
      ...period, paid: false, paidOn: "", amountCents, notes: "", recordedBy: "", updatedAt: 0
    }]));
    for (const record of records) periods.set(paymentKey(record), {
      planType: record.planType, periodStart: record.periodStart, periodEnd: record.periodEnd,
      paid: record.paid, paidOn: record.paidOn ?? "", notes: record.notes,
      amountCents: record.amountCents ?? (!record.paid ? periods.get(paymentKey(record))?.amountCents : undefined),
      recordedBy: record.recordedBy, updatedAt: record.updatedAt
    });
    return {
      student: { ...withProtectedStudentPhoto(student), plan },
      periods: [...periods.values()].map(period => ({
        ...period,
        dueDate: monthlyPaymentDueDate(period, dueDay, plan.startDate),
      })).sort((a,b) => b.periodStart.localeCompare(a.periodStart) || a.planType.localeCompare(b.planType)),
      today
    };
  }
});

export const setPlanActive = mutation({
  args: {studentId: v.id("students"), isActive: v.boolean()},
  handler: async (ctx, {studentId, isActive}) => {
    const {student} = await requireStudentPlanAdmin(ctx, studentId);
    const plan = {...getStudentPlan(student), isActive};
    await assertActiveStudentCapacity(ctx, student.gymIds, plan, student);
    await ctx.db.patch(studentId, {plan, updatedAt: Date.now()});
    return studentId;
  }
});

export const listPaymentEvents = query({
  args: { studentId: v.id("students"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { studentId, paginationOpts }) => {
    const { principal } = await requireStudentPlanAdmin(ctx, studentId);
    const gymId = principal.teacher?.gymIds[0] ?? principal.student?.gymIds[0];
    if (!gymId) throw new Error("Academia não encontrada.");
    return ctx.db.query("studentPaymentEvents")
      .withIndex("by_gym_student", q => q.eq("gymId", gymId).eq("studentId", studentId))
      .order("desc")
      .paginate({ ...paginationOpts, numItems: Math.min(25, paginationOpts.numItems) });
  },
});

function paymentSnapshot(payment: Pick<Doc<"studentPayments">, "paid" | "paidOn" | "amountCents" | "notes">) {
  const { paid, paidOn, amountCents, notes } = payment;
  return { paid, paidOn, amountCents, notes };
}

export const setPayment = mutation({
  args: {
    studentId: v.id("students"), planType: planTypeValidator,
    periodStart: v.string(), periodEnd: v.string(), paid: v.boolean(),
    paidOn: v.optional(v.string()), notes: v.optional(v.string()), amountCents: v.optional(v.number()),
    reason: v.optional(v.string()), expectedUpdatedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const {student, principal} = await requireStudentPlanAdmin(ctx, args.studentId);
    const gymId = principal.teacher?.gymIds[0] ?? principal.student?.gymIds[0];
    if (!gymId) throw new Error("Academia não encontrada.");
    assertPlanDate(args.periodStart); assertPlanDate(args.periodEnd);
    assertPaymentAmount(args.amountCents);
    const existing = await ctx.db.query("studentPayments").withIndex("by_period", q => q
      .eq("studentId", args.studentId).eq("planType", args.planType)
      .eq("periodStart", args.periodStart).eq("periodEnd", args.periodEnd)).unique();
    const plan = getStudentPlan(student);
    const belongsToPlan = plan.type === args.planType && isPlanPeriod(plan, args.periodStart, args.periodEnd);
    if (!existing && !belongsToPlan) {
      throw new Error("O plano foi alterado. Atualize a página antes de registrar o pagamento.");
    }
    const paidOn = args.paid ? (args.paidOn || existing?.paidOn || academyToday()) : undefined;
    if (paidOn) {
      assertPlanDate(paidOn);
      if (paidOn > academyToday()) throw new Error("A data do pagamento não pode estar no futuro.");
    }
    const notes = (args.notes ?? "").trim();
    if (notes.length > 2000) throw new Error("A observação deve ter até 2000 caracteres.");
    let amountCents = args.paid ? args.amountCents ?? existing?.amountCents : undefined;
    if (args.paid && amountCents === undefined && !existing?.paid && belongsToPlan) {
      const unit = await loadStudentBillingUnit(ctx, student, gymId);
      amountCents = studentPlanAmount(plan, unit?.studentPlanPrices);
    }
    const before = existing ? paymentSnapshot(existing) : null;
    const after = paymentSnapshot({ paid: args.paid, paidOn, amountCents, notes });
    if (existing && before && before.paid === after.paid && before.paidOn === after.paidOn &&
        before.amountCents === after.amountCents && before.notes === after.notes) {
      return existing._id;
    }
    if (args.expectedUpdatedAt !== undefined && args.expectedUpdatedAt !== (existing?.updatedAt ?? 0)) {
      throw new ConvexError("O pagamento mudou desde que você abriu a página. Confira o registro antes de tentar novamente.");
    }

    const kind = existing?.paid ? (args.paid ? "corrected" : "reversed")
      : args.paid ? "recorded" : "corrected";
    const reason = args.reason?.trim() || (kind === "recorded" ? "Baixa manual" : "");
    if (!reason) throw new ConvexError("Informe o motivo da alteração.");
    if (reason.length > 500) throw new ConvexError("O motivo deve ter até 500 caracteres.");

    const now = Math.max(Date.now(), (existing?.updatedAt ?? 0) + 1);
    const period = { studentId: args.studentId, planType: args.planType, periodStart: args.periodStart, periodEnd: args.periodEnd };
    const record = { ...period, ...after, recordedBy: principal.identity.subject, updatedAt: now };
    const paymentId = existing
      ? existing._id
      : await ctx.db.insert("studentPayments", { ...record, createdAt: now });
    if (existing) await ctx.db.patch(paymentId, record);
    await ctx.db.insert("studentPaymentEvents", {
      gymId, ...period, paymentId, kind, before, after, reason, recordedAt: now,
      actorId: principal.identity.subject,
      actorName: principal.teacher?.name ?? principal.student?.name,
    });
    return paymentId;
  }
});

// Run once after deploying this feature. Does not invent historical payments.
export const initializeExistingPlans = internalMutation({
  args: {},
  handler: async ctx => {
    const students = await ctx.db.query("students").collect();
    let updated = 0;
    for (const student of students) {
      if (student.plan) continue;
      await ctx.db.patch(student._id, {plan: getStudentPlan(student), updatedAt: Date.now()});
      updated++;
    }
    return {updated};
  }
});
