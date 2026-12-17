import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, internalQuery, mutation, query, type QueryCtx } from "./_generated/server";
import { getModerationBlock, requireAdmin, resolveAcademyMembership } from "./lib/auth";

async function adminReport(ctx: QueryCtx, id: Id<"photoReports">) {
  const admin = await requireAdmin(ctx);
  const report = await ctx.db.get(id);
  if (!report || !(admin.teacher ?? admin.student)?.gymIds.includes(report.gymId)) {
    throw new ConvexError("Denúncia indisponível nesta academia.");
  }
  return { admin, report };
}

async function currentPhoto(ctx: QueryCtx, report: Doc<"photoReports">) {
  if ("sessionId" in report.target) {
    const { sessionId } = report.target;
    const log = await ctx.db.query("classSessionLogs")
      .withIndex("by_sessionId", q => q.eq("sessionId", sessionId)).unique();
    return log?.groupPhotoStorageId === report.storageId ? { log } : null;
  }
  const student = await ctx.db.get(report.target.studentId);
  const photo = student?.photoId === report.target.photoId ? await ctx.db.get(student.photoId) : null;
  return photo?.storageId === report.storageId && student ? { student, photo } : null;
}

export const listPending = query({
  args: {},
  handler: async ctx => {
    const admin = await requireAdmin(ctx);
    const gymId = (admin.teacher ?? admin.student)?.gymIds[0];
    if (!gymId) return [];
    const reports = await ctx.db.query("photoReports")
      .withIndex("by_gym_status", q => q.eq("gymId", gymId).eq("status", "pending")).order("desc").take(50);
    return reports.map(report => ({
      id: report._id, kind: "sessionId" in report.target ? "class" as const : "student" as const,
      reason: report.reason, canBlock: Boolean(report.uploadedBy && report.uploadedBy !== admin.identity.subject),
    }));
  },
});

export const listBlockedAccounts = query({
  args: {},
  handler: async ctx => {
    const admin = await requireAdmin(ctx);
    const gymId = (admin.teacher ?? admin.student)?.gymIds[0];
    if (!gymId) return [];
    const blocks = await ctx.db.query("academyModerationBlocks")
      .withIndex("by_gym_user", q => q.eq("gymId", gymId)).take(50);
    return Promise.all(blocks.map(async block => {
      const { memberships } = await resolveAcademyMembership(ctx, block.clerkUserId);
      return { id: block._id, name: memberships.get(gymId)?.profile.name ?? "Perfil desvinculado" };
    }));
  },
});

export const unblock = mutation({
  args: { blockId: v.id("academyModerationBlocks") },
  handler: async (ctx, { blockId }) => {
    const admin = await requireAdmin(ctx);
    const block = await ctx.db.get(blockId);
    if (!block || !(admin.teacher ?? admin.student)?.gymIds.includes(block.gymId)) {
      throw new ConvexError("Bloqueio indisponível nesta academia.");
    }
    await ctx.db.delete(blockId);
  },
});

export const previewStorage = internalQuery({
  args: { reportId: v.id("photoReports") },
  handler: async (ctx, { reportId }) => {
    const { report } = await adminReport(ctx, reportId);
    return report.status === "pending" && await currentPhoto(ctx, report) ? report.storageId : null;
  },
});

export const preview = action({
  args: { reportId: v.id("photoReports") },
  handler: async (ctx, { reportId }): Promise<{ bytes: ArrayBuffer; contentType: string } | null> => {
    const id = await ctx.runQuery(internal.photoReports.previewStorage, { reportId });
    const blob = id && await ctx.storage.get(id);
    return blob ? { bytes: await blob.arrayBuffer(), contentType: blob.type || "image/jpeg" } : null;
  },
});

export const resolve = mutation({
  args: { reportId: v.id("photoReports"), remove: v.boolean(), blockUploader: v.boolean() },
  handler: async (ctx, { reportId, remove, blockUploader }) => {
    const { admin, report } = await adminReport(ctx, reportId);
    if (report.status !== "pending") return;
    const photo = await currentPhoto(ctx, report);
    if (blockUploader) {
      const uploader = report.uploadedBy;
      const member = uploader && (await resolveAcademyMembership(ctx, uploader)).memberships.get(report.gymId);
      if (!remove || !uploader || !member || member.role === "admin") {
        throw new ConvexError("Este usuário não pode ser bloqueado por esta denúncia. Você pode remover a foto.");
      }
      if (!await getModerationBlock(ctx, report.gymId, uploader)) {
        await ctx.db.insert("academyModerationBlocks", {
          gymId: report.gymId, clerkUserId: uploader, blockedBy: admin.identity.subject, reportId,
        });
      }
    }
    if (remove && photo) {
      await ctx.storage.delete(report.storageId);
      if (photo.log) {
        await ctx.db.patch(photo.log._id, { groupPhotoStorageId: undefined, groupPhotoUpdatedAt: undefined, groupPhotoUploadedBy: undefined });
        await ctx.db.insert("classPhotoRemovalEvents", {
          sessionId: photo.log.sessionId, gymIds: [report.gymId], reason: "manual",
          actorId: admin.identity.subject, removedAt: Date.now(),
        });
      } else if (photo.student && photo.photo) {
        await ctx.db.patch(photo.student._id, { photoId: undefined, picture: "", updatedAt: Date.now() });
        await ctx.db.delete(photo.photo._id);
      }
    }
    await ctx.db.patch(reportId, { status: remove || !photo ? "removed" : "approved", resolvedBy: admin.identity.subject, updatedAt: Date.now() });
  },
});
