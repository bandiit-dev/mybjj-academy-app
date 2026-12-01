import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { syncAcademyStudentLinks } from "./lib/academyStudents";
import { v } from "convex/values";

export const backfillLinks = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const result = await ctx.db
      .query("students")
      .paginate({ cursor: cursor ?? null, numItems: 100 });
    for (const student of result.page)
      await syncAcademyStudentLinks(ctx, student._id, student.gymIds);
    if (!result.isDone) {
      await ctx.scheduler.runAfter(0, internal.academyStudents.backfillLinks, {
        cursor: result.continueCursor,
      });
    } else {
      const state = await ctx.db.query("academyStudentLinkState").first();
      if (state) await ctx.db.patch(state._id, { completedAt: Date.now() });
      else
        await ctx.db.insert("academyStudentLinkState", {
          completedAt: Date.now(),
        });
      console.info("security.academy_student_links_backfilled");
    }
    return { done: result.isDone, processed: result.page.length };
  },
});
