import { insertAcademyStudent, syncAcademyStudentLinks } from "./lib/academyStudents";
import { reserveAcademyCapacity } from "./lib/academyLimits";
import { assertActiveStudentCapacity, getStudentPlan, studentPlanValidator, validateStudentPlan } from "./lib/studentPlans";
import { ConvexError, v } from "convex/values";
import { assertDateOfBirth, assertDegree, assertInvitationEmail, beltValidator, teacherClassTypeValidator } from "./lib/validators";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalMutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { getProfilesByClerkId, requireAcademyUnitAdmin } from "./lib/auth";
import { recordStudentGraduation } from "./lib/studentGraduation";
import { claimStudentPhoto, rejectPublicStudentPhoto } from "./lib/studentPhotos";
import { INVITATION_PREFIX, profilesWithAccessEmail } from "./lib/accountInvitations";

const userTypeValidator = v.union(v.literal("Normal"), v.literal("Admin"));

async function checkInvitationAllowed(
  ctx: QueryCtx | MutationCtx,
  args: {
    email: string;
    guardianEmail?: string;
    gymId: Id<"gyms">;
    unityId: Id<"unities">;
    studentId?: Id<"students">;
    existingClerkUserId?: string;
    invitationId?: string;
    reuseInvitation?: boolean;
  },
) {
  const principal = await requireAcademyUnitAdmin(ctx, args.gymId, args.unityId);
  if (args.studentId) {
    const student = await ctx.db.get(args.studentId);
    if (!student) throw new Error("Student not found");
    const gymIds = new Set([...(principal.teacher?.gymIds ?? []), ...(principal.student?.gymIds ?? [])]);
    if (!student.gymIds.some(id => gymIds.has(id))) throw new Error("Forbidden: student belongs to another academy");
    if (student.gymIds.some(id => !gymIds.has(id))) throw new Error("Forbidden: the student profile is shared with another academy");
    if (student.clerkUserId) throw new Error("Student already has an account or pending invitation");
  }
  assertInvitationEmail(args.guardianEmail ?? args.email);
  if (args.guardianEmail !== undefined) {
    const { teachers, students } = await profilesWithAccessEmail(ctx, args.guardianEmail);
    const pendingIds = [...teachers, ...students]
      .map(profile => profile.clerkUserId)
      .filter((id): id is string => Boolean(id?.startsWith(INVITATION_PREFIX)))
      .map(id => id.slice(INVITATION_PREFIX.length));
    if (args.reuseInvitation && (!args.invitationId || !pendingIds.includes(args.invitationId))) {
      throw new Error("O acesso do responsável mudou. Tente salvar novamente.");
    }
    return { principal, pendingInvitationId: pendingIds[0] };
  }
  const email = args.email.trim().toLowerCase();
  const [teachers, students] = await Promise.all([
    ctx.db.query("teachers").withIndex("by_email", q => q.eq("email", email)).collect(),
    ctx.db.query("students").withIndex("by_email", q => q.eq("email", email)).collect(),
  ]);
  const matches = [...teachers, ...students.filter(student =>
    student._id !== args.studentId && student.guardianEmail !== email)];
  if (matches.some(profile =>
    profile.gymIds?.includes(args.gymId) ||
    (args.invitationId && profile.clerkUserId?.startsWith("invitation:"))
  )) throw new Error("A profile already exists for this email");
  if (args.existingClerkUserId) {
    const linked = await getProfilesByClerkId(ctx, args.existingClerkUserId);
    const personalProfiles = [...linked.teachers, ...linked.students.filter(student => !student.guardianEmail)];
    if (personalProfiles.some(profile => profile.gymIds.includes(args.gymId))) {
      throw new Error("A profile already exists in this academy for this account");
    }
  }
  return { principal };
}

export const assertInvitationAllowed = internalMutation({
  args: {
    email: v.string(), gymId: v.id("gyms"), unityId: v.id("unities"), studentId: v.optional(v.id("students")),
    studentInvitation: v.optional(v.boolean()), plan: v.optional(studentPlanValidator),
    guardianEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { principal, ...invitation } = await checkInvitationAllowed(ctx, args);
    if (args.studentInvitation) {
      const previous = args.studentId ? await ctx.db.get(args.studentId) : null;
      const plan = args.plan ?? getStudentPlan(previous ?? {});
      await assertActiveStudentCapacity(ctx, [args.gymId], plan, previous ?? undefined);
    }
    const allowed = await reserveAcademyCapacity(ctx, "invitation", args.gymId, principal.identity.subject);
    return { ...invitation, allowed };
  }
});

export const insertInvitedTeacher = internalMutation({
  args: {
    invitationId: v.optional(v.string()), existingClerkUserId: v.optional(v.string()), name: v.string(), email: v.string(), phone: v.string(), belt: beltValidator,
    degree: v.number(), gymId: v.id("gyms"), unityId: v.id("unities"), role: v.string(),
    picture: v.string(), classType: teacherClassTypeValidator, userType: userTypeValidator
  },
  handler: async (ctx, args) => {
    await checkInvitationAllowed(ctx, args);
    assertDegree(args.degree); const now = Date.now();
    const teacherId = await ctx.db.insert("teachers", {
      clerkUserId: invitedClerkUserId(args), name: args.name.trim(), email: args.email.trim().toLowerCase(),
      phone: args.phone.trim(), belt: args.belt, degree: args.degree, gymIds: [args.gymId], unityIds: [args.unityId],
      role: args.role.trim(), picture: args.picture.trim(), classType: args.classType, classIds: [],
      userType: args.userType, createdAt: now, updatedAt: now
    });
    const gym = await ctx.db.get(args.gymId);
    if (gym && !gym.teacherIds.includes(teacherId)) await ctx.db.patch(args.gymId, { teacherIds: [...gym.teacherIds, teacherId], updatedAt: now });
    return teacherId;
  }
});

export const insertInvitedStudent = internalMutation({
  args: {
    plan: v.optional(studentPlanValidator),
    guardianEmail: v.optional(v.string()), reuseInvitation: v.optional(v.boolean()),
    invitationId: v.optional(v.string()), existingClerkUserId: v.optional(v.string()), name: v.string(), email: v.string(), phone: v.optional(v.string()), dateOfBirth: v.optional(v.string()), belt: beltValidator,
    degree: v.number(), gymId: v.id("gyms"), unityId: v.id("unities"),
    picture: v.optional(v.string()), photoId: v.optional(v.id("images")),
  },
  handler: async (ctx, args) => {
    const { principal } = await checkInvitationAllowed(ctx, args);
    rejectPublicStudentPhoto(args.picture);
    const plan = validateStudentPlan(getStudentPlan(args));
    assertDateOfBirth(args.dateOfBirth);
    assertDegree(args.degree); const now = Date.now();
    await assertActiveStudentCapacity(ctx, [args.gymId], plan);
    return insertAcademyStudent(ctx, {
      plan,
      guardianEmail: args.guardianEmail?.trim().toLowerCase(),
      clerkUserId: invitedClerkUserId(args), name: args.name.trim(), email: args.email.trim().toLowerCase(),
      phone: (args.phone ?? "").trim(), dateOfBirth: args.dateOfBirth, belt: args.belt, degree: args.degree, gymIds: [args.gymId], unityIds: [args.unityId],
      picture: "", ...await claimStudentPhoto(ctx, args.photoId, [args.gymId], principal.identity.subject),
      userType: "Normal", createdAt: now, updatedAt: now
    });
  }
});

function invitedClerkUserId({ invitationId, existingClerkUserId }: {
  invitationId?: string; existingClerkUserId?: string;
}) {
  if (existingClerkUserId) return existingClerkUserId;
  if (invitationId) return `${INVITATION_PREFIX}${invitationId}`;
  throw new Error("Missing Clerk account or invitation");
}

async function existingClerkAccount(email: string) {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("Clerk provisioning is not configured");
  const normalized = email.trim().toLowerCase();
  const params = new URLSearchParams({ email_address: normalized });
  const response = await fetch(`https://api.clerk.com/v1/users?${params}`, {
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Could not look up the Clerk account");
  const users = await response.json() as Array<{
    id: string;
    email_addresses?: Array<{ email_address: string; verification?: { status: string } }>;
  }>;
  const verified = users.filter(user => user.email_addresses?.some(address =>
    address.email_address.trim().toLowerCase() === normalized &&
    address.verification?.status === "verified"
  ));
  if (verified.length > 1) throw new Error("Multiple accounts already use this email");
  return verified[0]?.id;
}

class DuplicateClerkInvitation extends Error {}

// Older portals can still send redirectUrl while deployments are rolling out.
// The server always builds the destination independently.
const legacyRedirectUrlValidator = v.optional(v.string());

function invitationRedirectUrl() {
  const configuredUrl = process.env.APP_URL?.trim();
  if (!configuredUrl) throw new Error("Configure APP_URL para enviar convites.");
  const url = new URL(configuredUrl);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || (url.protocol !== "https:" && !(url.protocol === "http:" && isLocal))) {
    throw new Error("APP_URL deve indicar a origem HTTPS do portal.");
  }
  return new URL("/", url.origin).href;
}

async function createClerkInvitation(email: string) {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("Clerk provisioning is not configured");
  const response = await fetch("https://api.clerk.com/v1/invitations", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email_address: email.trim().toLowerCase(), redirect_url: invitationRedirectUrl(), ignore_existing: false }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json() as { id?: string; errors?: Array<{ code?: string; long_message?: string; message?: string }> };
  if (!response.ok && body.errors?.some(error => error.code === "duplicate_record")) {
    throw new DuplicateClerkInvitation("A pending invitation already exists for this email");
  }
  if (!response.ok || !body.id) throw new Error(body.errors?.[0]?.long_message ?? body.errors?.[0]?.message ?? "Could not create Clerk invitation");
  return body.id;
}

async function saveInvitation<ProfileId>(
  invitationId: string | undefined,
  save: () => Promise<ProfileId>
) {
  try {
    return await save();
  } catch (error) {
    if (!invitationId) throw error;
    try {
      const response = await fetch(`https://api.clerk.com/v1/invitations/${encodeURIComponent(invitationId)}/revoke`, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` },
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) console.error("Account invitation revocation failed", response.status);
    } catch {
      console.error("Account invitation revocation failed");
    }
    throw error;
  }
}

export const inviteTeacher = action({
  args: {
    name: v.string(), email: v.string(), phone: v.string(), belt: beltValidator, degree: v.number(),
    gymId: v.id("gyms"), unityId: v.id("unities"), role: v.string(), picture: v.string(),
    classType: teacherClassTypeValidator, userType: userTypeValidator, redirectUrl: legacyRedirectUrlValidator
  },
  handler: async (ctx, args): Promise<Id<"teachers">> => {
    if (!(await ctx.auth.getUserIdentity())) throw new Error("Unauthorized");
    const invitation = await ctx.runMutation(internal.provisioning.assertInvitationAllowed, { email: args.email, gymId: args.gymId, unityId: args.unityId });
    if (!invitation.allowed) throw new ConvexError("Limite de convites atingido. Tente novamente na próxima hora.");
    assertDegree(args.degree);
    const existingClerkUserId = await existingClerkAccount(args.email);
    const invitationId = existingClerkUserId
      ? undefined
      : await createClerkInvitation(args.email);
    const { redirectUrl: _legacyRedirectUrl, ...profile } = args;
    return saveInvitation(invitationId, () =>
      ctx.runMutation(internal.provisioning.insertInvitedTeacher, { ...profile, invitationId, existingClerkUserId })
    );
  }
});

async function prepareStudentAccess(
  email: string,
  guardian: boolean,
  pendingInvitationId?: string,
): Promise<{
  link: { existingClerkUserId?: string; invitationId?: string; reuseInvitation?: boolean };
  issuedInvitationId?: string;
}> {
  const existingClerkUserId = await existingClerkAccount(email);
  if (existingClerkUserId) return { link: { existingClerkUserId } };
  if (pendingInvitationId) {
    return { link: { invitationId: pendingInvitationId, reuseInvitation: true } };
  }
  try {
    const invitationId = await createClerkInvitation(email);
    return { link: { invitationId }, issuedInvitationId: invitationId };
  } catch (error) {
    if (!guardian || !(error instanceof DuplicateClerkInvitation)) throw error;
    // A previous link may have been removed while the invitation remained pending.
    const normalized = email.trim().toLowerCase();
    const params = new URLSearchParams({ status: "pending", query: normalized });
    const response = await fetch(`https://api.clerk.com/v1/invitations?${params}`, {
      headers: { Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw error;
    type Invitation = { id?: string; email_address?: string; status?: string };
    const result = await response.json() as Invitation[] | { data: Invitation[] };
    const invitations = Array.isArray(result) ? result : result.data;
    const invitation = invitations?.find(item =>
      item.email_address?.trim().toLowerCase() === normalized && item.status === "pending",
    );
    if (invitation?.id) return { link: { invitationId: invitation.id } };
    const linkedAccount = await existingClerkAccount(email);
    if (linkedAccount) return { link: { existingClerkUserId: linkedAccount } };
    throw error;
  }
}

export const inviteStudent = action({
  args: {
    plan: v.optional(studentPlanValidator),
    guardianEmail: v.optional(v.string()),
    name: v.string(), email: v.string(), phone: v.optional(v.string()), dateOfBirth: v.optional(v.string()), belt: beltValidator, degree: v.number(),
    gymId: v.id("gyms"), unityId: v.id("unities"), redirectUrl: legacyRedirectUrlValidator,
    picture: v.optional(v.string()), photoId: v.optional(v.id("images")),
  },
  handler: async (ctx, args): Promise<Id<"students">> => {
    if (!(await ctx.auth.getUserIdentity())) throw new Error("Unauthorized");
    rejectPublicStudentPhoto(args.picture);
    const invitation = await ctx.runMutation(internal.provisioning.assertInvitationAllowed, {
      email: args.email, guardianEmail: args.guardianEmail, gymId: args.gymId,
      unityId: args.unityId, studentInvitation: true, plan: args.plan,
    });
    if (args.plan) validateStudentPlan(args.plan);
    assertDateOfBirth(args.dateOfBirth);
    assertDegree(args.degree);
    if (!invitation.allowed) throw new ConvexError("Limite de convites atingido. Tente novamente na próxima hora.");
    const { redirectUrl: _legacyRedirectUrl, ...profile } = args;
    const access = await prepareStudentAccess(
      args.guardianEmail ?? args.email, args.guardianEmail !== undefined, invitation.pendingInvitationId,
    );
    return saveInvitation(access.issuedInvitationId, () =>
      ctx.runMutation(internal.provisioning.insertInvitedStudent, { ...profile, ...access.link })
    );
  }
});

const existingStudentInvitationArgs = {
  plan: v.optional(studentPlanValidator),
  guardianEmail: v.optional(v.string()),
  studentId: v.id("students"), name: v.string(), email: v.string(), phone: v.optional(v.string()),
  dateOfBirth: v.optional(v.string()), belt: beltValidator, degree: v.number(),
  gymId: v.id("gyms"), unityId: v.id("unities"),
  picture: v.optional(v.string()), photoId: v.optional(v.id("images")),
};

export const updateInvitedStudent = internalMutation({
  args: { ...existingStudentInvitationArgs, invitationId: v.optional(v.string()),
    existingClerkUserId: v.optional(v.string()), reuseInvitation: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const { principal } = await checkInvitationAllowed(ctx, args);
    rejectPublicStudentPhoto(args.picture);
    if (args.plan) validateStudentPlan(args.plan);
    assertDateOfBirth(args.dateOfBirth);
    assertDegree(args.degree);
    const previous = (await ctx.db.get(args.studentId))!;
    await assertActiveStudentCapacity(ctx, [args.gymId], args.plan ?? getStudentPlan(previous), previous);
    const updatedAt = Date.now();
    const graduationDates = await recordStudentGraduation(ctx, previous, args, updatedAt, {
      recordedBy: principal.identity.subject,
      recordedByName: principal.teacher?.name ?? principal.student?.name,
    });
    await ctx.db.patch(args.studentId, {
      ...graduationDates,
      ...(args.plan ? { plan: args.plan } : {}),
      guardianEmail: args.guardianEmail?.trim().toLowerCase(),
      name: args.name.trim(), email: args.email.trim().toLowerCase(), phone: (args.phone ?? "").trim(),
      dateOfBirth: args.dateOfBirth, belt: args.belt, degree: args.degree,
      gymIds: [args.gymId], unityIds: [args.unityId],
      ...await claimStudentPhoto(ctx, args.photoId, [args.gymId], principal.identity.subject, previous.photoId),
      clerkUserId: invitedClerkUserId(args), updatedAt
    });
    await syncAcademyStudentLinks(ctx, args.studentId, [args.gymId]);
    return args.studentId;
  }
});

export const inviteExistingStudent = action({
  args: { ...existingStudentInvitationArgs, redirectUrl: legacyRedirectUrlValidator },
  handler: async (ctx, args): Promise<Id<"students">> => {
    if (!(await ctx.auth.getUserIdentity())) throw new Error("Unauthorized");
    rejectPublicStudentPhoto(args.picture);
    if (args.plan) validateStudentPlan(args.plan);
    assertDateOfBirth(args.dateOfBirth);
    assertDegree(args.degree);
    if (!args.name.trim()) throw new Error("Student name is required");
    const invitation = await ctx.runMutation(internal.provisioning.assertInvitationAllowed, {
      studentId: args.studentId, email: args.email, guardianEmail: args.guardianEmail,
      gymId: args.gymId, unityId: args.unityId, studentInvitation: true, plan: args.plan,
    });
    if (!invitation.allowed) throw new ConvexError("Limite de convites atingido. Tente novamente na próxima hora.");
    const { redirectUrl: _legacyRedirectUrl, ...profile } = args;
    const access = await prepareStudentAccess(
      args.guardianEmail ?? args.email, args.guardianEmail !== undefined, invitation.pendingInvitationId,
    );
    return saveInvitation(access.issuedInvitationId, () =>
      ctx.runMutation(internal.provisioning.updateInvitedStudent, { ...profile, ...access.link })
    );
  }
});
