import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { insertAcademyStudent } from "./lib/academyStudents";
import { academyToday, addPlanMonths, periodAt } from "./lib/studentPlans";
import { WEEK_DAYS } from "./lib/validators";

const account = v.object({ id: v.string(), email: v.string() });

export const seed = internalMutation({
  args: { admin: account, teacher: account, student: account, guardian: account, deletion: account, environment: v.union(v.literal("dev"), v.literal("prod")), instance: v.optional(v.string()) },
  handler: async (ctx, { admin, teacher, student, guardian, deletion, environment, instance = "primary" }) => {
    if (!/^[a-z0-9-]{1,20}$/.test(instance)) throw new Error("Invalid review dataset name.");
    const identities = { admin, teacher, student, guardian, deletion };
    if (new Set(Object.values(identities).map(value => value.id)).size !== 5) throw new Error("Review accounts must be distinct.");
    for (const [role, user] of Object.entries(identities)) {
      const local = `ios-review-${instance}-${role}`;
      const expected = environment === "prod" ? `contato+${local}@mybjjacademy.com.br` : `${local}+clerk_test@example.com`;
      if (user.email !== expected || !/^user_[A-Za-z0-9]+$/.test(user.id)) throw new Error(`Invalid review identity for ${role}.`);
    }
    const academyEmail = `ios-review-${environment}-${instance}@example.test`;
    const existing = await ctx.db.query("gyms").withIndex("by_email", q => q.eq("email", academyEmail)).unique();
    const now = Date.now();
    const stamp = { createdAt: now, updatedAt: now };
    const paidThrough = now + 365 * 86_400_000;
    if (existing) {
      const billing = await ctx.db.query("billingAccounts").withIndex("by_gymId", q => q.eq("gymId", existing._id)).unique();
      if (billing?.ownerClerkUserId !== admin.id || billing.priceId !== "price_app_review_synthetic") throw new Error("The review academy already belongs to another account.");
      for (const profile of [teacher, student, guardian, deletion]) {
        const [teachers, students] = await Promise.all([
          ctx.db.query("teachers").withIndex("by_clerkUserId", q => q.eq("clerkUserId", profile.id)).collect(),
          ctx.db.query("students").withIndex("by_clerkUserId", q => q.eq("clerkUserId", profile.id)).collect(),
        ]);
        if (![...teachers, ...students].some(record => record.gymIds.includes(existing._id))) throw new Error("A review login does not match its existing profile.");
      }
      await ctx.db.patch(billing._id, { paidThrough, currentPeriodEnd: paidThrough, updatedAt: now });
      const session = await ctx.db.query("classSessions").withIndex("by_academy_date", q => q.eq("gymIds", [existing._id])).first();
      return { gymId: existing._id, sessionId: session?._id };
    }
    for (const user of Object.values(identities)) {
      const [staff, pupil, billing] = await Promise.all([
        ctx.db.query("teachers").withIndex("by_clerkUserId", q => q.eq("clerkUserId", user.id)).first(),
        ctx.db.query("students").withIndex("by_clerkUserId", q => q.eq("clerkUserId", user.id)).first(),
        ctx.db.query("billingAccounts").withIndex("by_owner", q => q.eq("ownerClerkUserId", user.id)).first(),
      ]);
      if (staff || pupil || billing) throw new Error("A review account is already linked to other data.");
    }
    const gymId = await ctx.db.insert("gyms", {
      name: "Academia Horizonte Demo", email: academyEmail, phone: "", cnpj: "", teamName: "Horizonte Jiu-Jítsu",
      founded: "2018-01-01", teamId: null, unityIds: [], teacherIds: [], branding: {}, studentPaymentDueDay: 10, ...stamp,
    });
    const unit = await ctx.db.insert("unities", { gymId, name: "Unidade Demo", address: "Rio de Janeiro, RJ", studentPlanPrices: { Mensal: 18000, Semestral: 96000, Anual: 180000 }, ...stamp });
    const profileScope = { gymIds: [gymId], unityIds: [unit] };
    const teacherIds = await Promise.all([admin, teacher].map((user, index) => ctx.db.insert("teachers", {
      ...profileScope, clerkUserId: user.id, email: user.email, name: index ? "Renata Demo" : "Paulo Demo",
      userType: index ? "Normal" : "Admin", role: index ? "Professora" : "Administrador", classType: "GI_NOGI",
      belt: "Black", degree: 1, phone: "", picture: "", classIds: [], ...stamp,
    })));
    await ctx.db.patch(gymId, { unityIds: [unit], teacherIds });
    await ctx.db.insert("billingAccounts", {
      ownerClerkUserId: admin.id, gymId, priceId: "price_app_review_synthetic", plan: "full", status: "active",
      paidThrough, currentPeriodEnd: paidThrough, checkoutAttempt: 0, cancelAtPeriodEnd: false,
      stripeSyncedAt: 0, lastEventCreated: 0, ...stamp,
    });
    const today = academyToday(now);
    const plan = { type: "Mensal" as const, startDate: addPlanMonths(`${today.slice(0, 7)}-01`, -4), isActive: true };
    const studentIds = await Promise.all([
      { name: "Caio Demo", user: student }, { name: "Mariana Demo", user: guardian },
      { name: "Ana Demo", user: guardian, dependent: true }, { name: "Lucas Demo", user: guardian, dependent: true },
      { name: "Conta de exclusão Demo", user: deletion },
    ].map(({ name, user, dependent }) => insertAcademyStudent(ctx, {
      ...profileScope, name, clerkUserId: user.id, email: dependent ? "" : user.email,
      guardianEmail: dependent ? user.email : undefined, userType: "Normal", phone: "", picture: "",
      belt: dependent ? "GrayWhite" : "Blue", degree: 2, beltStartedOn: addPlanMonths(today, -4),
      plan, ...stamp,
    })));
    const classScope = { ...profileScope, teacherIds: [teacherIds[1]] };
    const classId = await ctx.db.insert("classes", {
      ...classScope, weekDays: [...WEEK_DAYS], startHour: "07:00", duration: "60 min", level: "Beginner", classType: "GI", ...stamp,
    });
    await ctx.db.patch(teacherIds[1], { classIds: [classId] });
    const prior = academyToday(now - 86_400_000);
    const notes = "Aula demonstrativa. Revisão de raspagens e passagem de guarda.";
    const sessionIds: Id<"classSessions">[] = [];
    for (const date of [prior, today]) {
      const startsAt = Date.parse(`${date}T07:00:00-03:00`);
      sessionIds.push(await ctx.db.insert("classSessions", {
        classId, ...classScope, sessionDate: date, startsAt, endsAt: startsAt + 3_600_000,
        status: date === prior ? "Completed" : "Scheduled", ...stamp,
        ...(date === prior ? { notes } : {}),
      }));
    }
    const [sessionId] = sessionIds;
    await ctx.db.insert("classSessionLogs", { sessionId, ledByTeacherId: teacherIds[1], notes, updatedAt: now });
    await ctx.db.insert("attendance", {
      classSessionId: sessionId, studentId: studentIds[0], status: "Present", markedByTeacherId: teacherIds[1], markedAt: now, ...stamp,
    });
    await ctx.db.insert("studentPayments", {
      ...periodAt(plan, 3), studentId: studentIds[0], paid: true, paidOn: prior, amountCents: 18000,
      notes: "Pagamento de demonstração", recordedBy: admin.id, ...stamp,
    });
    return { gymId, sessionId };
  },
});
