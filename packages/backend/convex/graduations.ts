import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import {
  assertAdminGymScope,
  getAccessibleGymIds,
  requireAdmin,
} from "./lib/auth";
import {
  currentGraduation,
  graduationDate,
  recordStudentGraduation,
} from "./lib/studentGraduation";
import { ibjjfBeltProgress } from "./lib/ibjjfGraduation";
import { academyToday, assertPlanDate } from "./lib/studentPlans";
import { assertDegree, beltValidator } from "./lib/validators";

type Student = Doc<"students">;
function history(ctx: QueryCtx, studentId: Id<"students">) {
  return ctx.db
    .query("studentGraduations")
    .withIndex("by_studentId", (q) => q.eq("studentId", studentId))
    .order("desc")
    .collect();
}

function validateDate(value: string) {
  try {
    assertPlanDate(value);
  } catch {
    throw new ConvexError("Informe uma data válida de graduação.");
  }
  if (value > academyToday()) {
    throw new ConvexError("A data de graduação não pode estar no futuro.");
  }
}

export const getStudentProgress = query({
  args: { studentId: v.id("students"), refreshDay: v.string() },
  handler: async (ctx, { studentId }) => {
    const { principal, gymIds } = await getAccessibleGymIds(ctx);
    const gymId = gymIds.values().next().value;
    if ((!principal.isAdmin && !principal.teacher) || !gymId) return null;
    const student = await ctx.db.get(studentId);
    if (!student?.gymIds.includes(gymId)) return null;

    const dates = currentGraduation(student, await history(ctx, studentId));
    return {
      gymId,
      belt: student.belt,
      degree: student.degree,
      beltStartedOn: dates.beltStartedOn,
      degreeAwardedOn: dates.degreeAwardedOn,
      canManageDates:
        principal.isAdmin && student.gymIds.every((id) => gymIds.has(id)),
      canAwardDegree: student.gymIds.every((id) => gymIds.has(id)),
      progress: ibjjfBeltProgress(
        student.belt,
        student.dateOfBirth,
        dates.beltStartedOn,
        academyToday(),
      ),
    };
  },
});

export const listCandidates = query({
  args: {
    gymId: v.id("gyms"),
    refreshDay: v.string(),
    studentIds: v.array(v.id("students")),
  },
  handler: async (ctx, { gymId, studentIds }) => {
    const principal = await requireAdmin(ctx);
    assertAdminGymScope(principal, [gymId]);
    if (studentIds.length > 8)
      throw new ConvexError("Consulte até oito alunos por vez.");
    const students = await Promise.all(
      [...new Set(studentIds)].map((id) => ctx.db.get(id)),
    );
    const today = academyToday();
    const candidates = await Promise.all(
      students.map(async (student) => {
        if (
          !student ||
          !student.gymIds.includes(gymId) ||
          student.plan?.isActive === false
        )
          return null;
        let progress = ibjjfBeltProgress(
          student.belt,
          student.dateOfBirth,
          student.beltStartedOn,
          today,
        );
        if (progress.status === "missingBeltDate") {
          const dates = currentGraduation(
            student,
            await history(ctx, student._id),
          );
          progress = ibjjfBeltProgress(
            student.belt,
            student.dateOfBirth,
            dates.beltStartedOn,
            today,
          );
        }
        if (progress.status !== "waiting" && progress.status !== "reached")
          return null;
        return {
          studentId: student._id,
          name: student.name,
          belt: student.belt,
          progress,
        };
      }),
    );
    return candidates.filter((candidate) => candidate !== null);
  },
});

export const getMyGraduation = query({
  args: { studentId: v.id("students") },
  handler: async (ctx, { studentId }) => {
    const { principal } = await getAccessibleGymIds(ctx);
    const student = principal.student;
    if (principal.isAdmin || principal.teacher || student?._id !== studentId)
      return null;
    const dates = currentGraduation(student, await history(ctx, student._id));
    const awards = dates.entries
      .filter(
        (entry) =>
          entry.degree > 0 &&
          (entry.previousBelt !== entry.belt ||
            entry.previousDegree < entry.degree),
      )
      .map((entry) => ({
        id: String(entry._id),
        degree: entry.degree,
        date:
          entry === dates.entries[0] && entry.degree === student.degree
            ? (dates.degreeAwardedOn ?? graduationDate(entry))
            : graduationDate(entry),
      }));
    if (
      dates.degreeAwardedOn &&
      !awards.some(
        (entry) =>
          entry.degree === student.degree &&
          entry.date === dates.degreeAwardedOn,
      )
    ) {
      awards.unshift({
        id: "current-degree",
        degree: student.degree,
        date: dates.degreeAwardedOn,
      });
    }
    return {
      belt: student.belt,
      degree: student.degree,
      beltStartedOn: dates.beltStartedOn,
      degreeAwardedOn: dates.degreeAwardedOn,
      awards,
    };
  },
});

const expectedRank = {
  gymId: v.id("gyms"),
  studentId: v.id("students"),
  expectedBelt: beltValidator,
  expectedDegree: v.number(),
};

async function graduationStaff(
  ctx: QueryCtx,
  args: {
    gymId: Id<"gyms">;
    studentId: Id<"students">;
    expectedBelt: Student["belt"];
    expectedDegree: number;
  },
) {
  const { principal, gymIds } = await getAccessibleGymIds(ctx);
  if ((!principal.isAdmin && !principal.teacher) || !gymIds.has(args.gymId)) {
    throw new ConvexError("Acesso restrito à equipe desta academia.");
  }
  const student = await ctx.db.get(args.studentId);
  if (!student?.gymIds.includes(args.gymId))
    throw new ConvexError("Aluno não encontrado nesta academia.");
  if (!student.gymIds.every((id) => gymIds.has(id))) {
    throw new ConvexError("Aluno vinculado a outra academia.");
  }
  if (
    student.belt !== args.expectedBelt ||
    student.degree !== args.expectedDegree
  ) {
    throw new ConvexError(
      "A graduação mudou. Confira os dados atualizados e tente novamente.",
    );
  }
  const dates = currentGraduation(student, await history(ctx, student._id));
  return { principal, student, dates };
}

export const saveRankDates = mutation({
  args: {
    ...expectedRank,
    beltStartedOn: v.optional(v.string()),
    degreeAwardedOn: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { principal, student, dates } = await graduationStaff(ctx, args);
    if (!principal.isAdmin)
      throw new ConvexError("Somente administradores podem editar as datas.");
    const beltStartedOn = args.beltStartedOn ?? dates.beltStartedOn;
    const degreeAwardedOn =
      student.degree > 0
        ? (args.degreeAwardedOn ?? dates.degreeAwardedOn)
        : undefined;
    if (beltStartedOn) validateDate(beltStartedOn);
    if (degreeAwardedOn) validateDate(degreeAwardedOn);
    if (beltStartedOn && degreeAwardedOn && degreeAwardedOn < beltStartedOn) {
      throw new ConvexError(
        "A data do último grau deve ser igual ou posterior à data da faixa.",
      );
    }
    await ctx.db.patch(student._id, {
      beltStartedOn,
      degreeAwardedOn,
      updatedAt: Date.now(),
    });
  },
});

export const awardDegree = mutation({
  args: {
    ...expectedRank,
    effectiveOn: v.string(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { principal, student, dates } = await graduationStaff(ctx, args);
    validateDate(args.effectiveOn);
    const latest = dates.entries[0];
    if (
      [
        dates.beltStartedOn,
        dates.degreeAwardedOn,
        latest && graduationDate(latest),
      ].some((date) => date && date > args.effectiveOn)
    ) {
      throw new ConvexError(
        "A data deve ser igual ou posterior à última graduação.",
      );
    }
    const notes = args.notes?.trim();
    if (notes && notes.length > 1000) {
      throw new ConvexError("A observação deve ter até 1.000 caracteres.");
    }
    const degree = student.degree + 1;
    assertDegree(degree);
    const now = Date.now();
    const graduationDates = await recordStudentGraduation(
      ctx,
      student,
      { degree },
      now,
      {
        effectiveOn: args.effectiveOn,
        recordedBy: principal.identity.subject,
        recordedByName: principal.teacher?.name ?? principal.student?.name,
        notes: notes || undefined,
      },
    );
    await ctx.db.patch(student._id, {
      degree,
      ...graduationDates,
      updatedAt: now,
    });
  },
});
