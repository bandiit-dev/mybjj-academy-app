import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { academyToday } from "./studentPlans";

type Rank = Pick<Doc<"students">, "belt" | "degree">;

export async function recordStudentGraduation(
  ctx: MutationCtx,
  student: Pick<Doc<"students">, "_id" | "belt" | "degree">,
  changes: Partial<Rank>,
  recordedAt: number,
  options: {
    effectiveOn?: string;
    recordedBy?: string;
    recordedByName?: string;
    notes?: string;
  } = {},
) {
  const belt = changes.belt ?? student.belt;
  const degree = changes.degree ?? student.degree;
  if (belt === student.belt && degree === student.degree) return {};

  const effectiveOn = options.effectiveOn ?? academyToday(recordedAt);
  await ctx.db.insert("studentGraduations", {
    studentId: student._id,
    previousBelt: student.belt,
    previousDegree: student.degree,
    belt,
    degree,
    recordedAt,
    ...options,
    effectiveOn,
  });
  return {
    ...(belt !== student.belt ? { beltStartedOn: effectiveOn } : {}),
    degreeAwardedOn: degree > 0 ? effectiveOn : undefined,
  };
}

export function graduationDate(entry: Doc<"studentGraduations">) {
  return entry.effectiveOn ?? academyToday(entry.recordedAt);
}

export function currentBeltHistory(
  belt: Rank["belt"],
  history: Doc<"studentGraduations">[],
) {
  const entries: Doc<"studentGraduations">[] = [];
  for (const entry of history) {
    if (entry.belt !== belt) break;
    entries.push(entry);
    if (entry.previousBelt !== belt) break;
  }
  return entries;
}

export function currentGraduation(
  student: Pick<
    Doc<"students">,
    "belt" | "degree" | "beltStartedOn" | "degreeAwardedOn"
  >,
  history: Doc<"studentGraduations">[],
) {
  const entries = currentBeltHistory(student.belt, history);
  const beltChange = entries.find((entry) => entry.belt !== entry.previousBelt);
  const degreeChange = entries.find((entry) => entry.degree === student.degree);
  return {
    beltStartedOn:
      student.beltStartedOn ?? (beltChange && graduationDate(beltChange)),
    degreeAwardedOn:
      student.degree > 0
        ? (student.degreeAwardedOn ??
          (degreeChange && graduationDate(degreeChange)))
        : undefined,
    entries,
  };
}
