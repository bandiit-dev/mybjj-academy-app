import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

export const prune = internalMutation({
  args: {},
  handler: async (ctx) => {
    const expired = await ctx.db
      .query("academyRateLimits")
      .withIndex("by_expiresAt", (q) => q.lte("expiresAt", Date.now()))
      .take(200);
    await Promise.all(expired.map((bucket) => ctx.db.delete(bucket._id)));
    if (expired.length === 200)
      await ctx.scheduler.runAfter(0, internal.academyLimits.prune, {});
  },
});
