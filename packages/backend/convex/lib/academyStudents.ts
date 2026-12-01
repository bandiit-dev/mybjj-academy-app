import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

export async function syncAcademyStudentLinks(
  ctx: Pick<MutationCtx, "db">,
  studentId: Id<"students">,
  gymIds: Id<"gyms">[],
) {
  const links = await ctx.db
    .query("academyStudentLinks")
    .withIndex("by_studentId", (q) => q.eq("studentId", studentId))
    .collect();
  const remaining = new Set(gymIds);
  for (const link of links) {
    if (!remaining.delete(link.gymId)) await ctx.db.delete(link._id);
  }
  for (const gymId of remaining)
    await ctx.db.insert("academyStudentLinks", { studentId, gymId });
}

export async function insertAcademyStudent(
  ctx: Pick<MutationCtx, "db">,
  student: Omit<Doc<"students">, "_id" | "_creationTime">,
) {
  const id = await ctx.db.insert("students", student);
  await syncAcademyStudentLinks(ctx, id, student.gymIds);
  return id;
}
