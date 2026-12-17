import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export function photoReview(ctx: Pick<QueryCtx, "db">, storageId: Id<"_storage">) {
  return ctx.db.query("photoReports").withIndex("by_storage", q => q.eq("storageId", storageId)).unique();
}

export async function canDisplayPhoto(ctx: Pick<QueryCtx, "db">, storageId: Id<"_storage">) {
  const review = await photoReview(ctx, storageId);
  return !review || review.status === "approved";
}

export async function queuePhotoReview(
  ctx: MutationCtx,
  report: Pick<Doc<"photoReports">, "gymId" | "target" | "storageId" | "uploadedBy" | "reportedBy" | "reason">,
) {
  const reason = report.reason.trim();
  if (!reason || reason.length > 500) throw new ConvexError("Informe um motivo com até 500 caracteres.");
  const existing = await photoReview(ctx, report.storageId);
  if (existing?.status === "pending") return existing._id;
  if (existing?.status === "removed") throw new ConvexError("Esta foto já foi removida.");
  if (existing) {
    await ctx.db.patch(existing._id, {
      reason, reportedBy: report.reportedBy, status: "pending", resolvedBy: undefined, updatedAt: Date.now(),
    });
    return existing._id;
  }
  return ctx.db.insert("photoReports", { ...report, reason, status: "pending", updatedAt: Date.now() });
}
