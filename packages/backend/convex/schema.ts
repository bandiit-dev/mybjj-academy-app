import { defineSchema, defineTable } from "convex/server";
import { beltValidator, teacherClassTypeValidator, unityAddressValidator } from "./lib/validators";
import { planTypeValidator, studentPlanValidator, unitPlanPricesValidator } from "./lib/studentPlans";
import { v } from "convex/values";
import { privacyRequestKind, privacyRequestStatus, privacyRequestOutcome, retentionCategory, retentionDisposition, retentionRuleStatus } from "./lib/privacy";

const paymentSnapshotValidator = v.object({
  paid: v.boolean(),
  paidOn: v.optional(v.string()),
  amountCents: v.optional(v.number()),
  notes: v.string(),
});

const userTypeValidator = v.union(v.literal("Normal"), v.literal("Admin"));

const classTypeValidator = v.union(v.literal("GI"), v.literal("NOGI"));
const classLevelValidator = v.union(v.literal("Beginner"), v.literal("Advanced"));

const weekDayValidator = v.union(
  v.literal("Sunday"),
  v.literal("Monday"),
  v.literal("Tuesday"),
  v.literal("Wednesday"),
  v.literal("Thursday"),
  v.literal("Friday"),
  v.literal("Saturday")
);

const classSessionStatusValidator = v.union(
  v.literal("Scheduled"),
  v.literal("Cancelled"),
  v.literal("Completed")
);

const enrollmentStatusValidator = v.union(v.literal("Confirmed"), v.literal("Cancelled"));
const attendanceStatusValidator = v.union(v.literal("Present"), v.literal("Absent"));

export default defineSchema({
  privacyRequests: defineTable({
    gymId: v.optional(v.id("gyms")),
    kind: privacyRequestKind,
    status: privacyRequestStatus,
    requesterName: v.string(),
    requesterEmail: v.string(),
    requesterClerkUserId: v.optional(v.string()),
    representation: v.union(v.literal("self"), v.literal("representative")),
    subjectName: v.optional(v.string()),
    description: v.string(),
    receivedOn: v.string(),
    dueOn: v.optional(v.string()),
    assignedTo: v.string(),
    assignedToName: v.string(),
    identityVerifiedAt: v.optional(v.number()),
    outcome: v.optional(privacyRequestOutcome),
    resolution: v.optional(v.string()),
    revision: v.number(),
    updatedAt: v.number(),
  }).index("by_gymId", ["gymId"]).index("by_gym_status", ["gymId", "status"])
    .index("by_requester_kind", ["requesterClerkUserId", "kind"]),

  photoReports: defineTable({
    gymId: v.id("gyms"),
    target: v.union(v.object({ sessionId: v.id("classSessions") }), v.object({ studentId: v.id("students"), photoId: v.id("images") })),
    storageId: v.id("_storage"),
    reportedBy: v.string(),
    uploadedBy: v.optional(v.string()),
    reason: v.string(),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("removed")),
    resolvedBy: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_storage", ["storageId"]).index("by_gym_status", ["gymId", "status"]),

  academyModerationBlocks: defineTable({
    gymId: v.id("gyms"),
    clerkUserId: v.string(),
    reportId: v.id("photoReports"),
    blockedBy: v.string(),
  }).index("by_gym_user", ["gymId", "clerkUserId"]),

  privacyRequestEvents: defineTable({
    requestId: v.id("privacyRequests"),
    actorId: v.string(),
    actorName: v.string(),
    status: privacyRequestStatus,
    kind: v.union(v.literal("registered"), v.literal("assigned"), v.literal("statusChanged")),
  }).index("by_request", ["requestId"]),

  retentionRules: defineTable({
    gymId: v.optional(v.id("gyms")),
    category: retentionCategory,
    version: v.number(),
    status: retentionRuleStatus,
    purpose: v.string(),
    storageLocation: v.string(),
    startEvent: v.string(),
    retentionDays: v.optional(v.number()),
    disposition: retentionDisposition,
    exceptions: v.string(),
    authoredBy: v.string(),
    authoredByName: v.string(),
    approvedBy: v.optional(v.string()),
    approvedByName: v.optional(v.string()),
    approvedAt: v.optional(v.number()),
  }).index("by_gym_category_version", ["gymId", "category", "version"])
    .index("by_gym_category_status_version", ["gymId", "category", "status", "version"]),

  academySelections: defineTable({
    clerkUserId: v.string(),
    gymId: v.id("gyms"),
    studentId: v.optional(v.id("students")),
  }).index("by_clerkUserId", ["clerkUserId"]),

  billingAccounts: defineTable({
    ownerClerkUserId: v.string(), gymId: v.optional(v.id("gyms")),
    stripeCustomerId: v.optional(v.string()), stripeSubscriptionId: v.optional(v.string()),
    checkoutSessionId: v.optional(v.string()), checkoutExpiresAt: v.optional(v.number()),
    checkoutAttempt: v.number(), checkoutLockUntil: v.optional(v.number()),
    status: v.string(), priceId: v.optional(v.string()),
    plan: v.optional(v.union(v.literal("starter"), v.literal("full"))),
    trialEndsAt: v.optional(v.number()), trialUsed: v.optional(v.boolean()),
    trialCheckoutReserved: v.optional(v.boolean()),
    trialPromotionCode: v.optional(v.string()),
    paidThrough: v.optional(v.number()), currentPeriodEnd: v.optional(v.number()),
    cancelAtPeriodEnd: v.boolean(), stripeSyncedAt: v.number(), lastEventCreated: v.number(),
    createdAt: v.number(), updatedAt: v.number()
  }).index("by_owner", ["ownerClerkUserId"]).index("by_gymId", ["gymId"])
    .index("by_customer", ["stripeCustomerId"]).index("by_subscription", ["stripeSubscriptionId"]),
  billingEvents: defineTable({eventId: v.string(), type: v.string(), processedAt: v.number()})
    .index("by_eventId", ["eventId"]),

  images: defineTable({
    storageId: v.id("_storage"),
    url: v.optional(v.string()),
    studentPhotoGymId: v.optional(v.id("gyms")),
    attachedToStudent: v.optional(v.boolean()),
    contentType: v.string(),
    fileName: v.string(),
    size: v.number(),
    uploadedBy: v.string(),
    createdAt: v.number()
  }).index("by_uploadedBy", ["uploadedBy"]).index("by_url", ["url"]),

  gyms: defineTable({
    teamName: v.optional(v.string()),
    studentPaymentDueDay: v.optional(v.number()),
    studentPaymentRemindersEnabled: v.optional(v.boolean()),
    name: v.string(),
    cnpj: v.string(),
    phone: v.string(),
    email: v.string(),
    unityIds: v.array(v.id("unities")),
    founded: v.string(),
    teamId: v.union(v.id("teams"), v.null()),
    branding: v.object({
      logoUrl: v.optional(v.string()),
      primaryColor: v.optional(v.string()),
      secondaryColor: v.optional(v.string())
    }),
    teacherIds: v.array(v.id("teachers")),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_cnpj", ["cnpj"])
    .index("by_email", ["email"])
    .index("by_brandingLogo", ["branding.logoUrl"])
    .index("by_studentPaymentRemindersEnabled", ["studentPaymentRemindersEnabled"]),

  unities: defineTable({
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    address: v.string(),
    addressDetails: v.optional(unityAddressValidator),
    studentPlanPrices: v.optional(unitPlanPricesValidator),
    gymId: v.union(v.id("gyms"), v.null()),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_gymId", ["gymId"]),

  teams: defineTable({
    ownerGymId: v.optional(v.id("gyms")),
    name: v.string(),
    leader: v.string(),
    logo: v.string(),
    history: v.string(),
    founded: v.string(),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index("by_logo", ["logo"]),

  teachers: defineTable({
    clerkUserId: v.string(),
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    belt: beltValidator,
    degree: v.number(),
    gymIds: v.array(v.id("gyms")),
    unityIds: v.array(v.id("unities")),
    role: v.string(),
    picture: v.string(),
    classType: teacherClassTypeValidator,
    classIds: v.array(v.id("classes")),
    userType: userTypeValidator,
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_clerkUserId", ["clerkUserId"])
    .index("by_picture", ["picture"])
    .index("by_email", ["email"]),

  students: defineTable({
    plan: v.optional(studentPlanValidator),
    clerkUserId: v.optional(v.string()),
    guardianEmail: v.optional(v.string()),
    photoId: v.optional(v.id("images")),
    dateOfBirth: v.optional(v.string()),
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    belt: beltValidator,
    degree: v.number(),
    beltStartedOn: v.optional(v.string()),
    degreeAwardedOn: v.optional(v.string()),
    gymIds: v.array(v.id("gyms")),
    unityIds: v.array(v.id("unities")),
    picture: v.string(),
    userType: userTypeValidator,
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_clerkUserId", ["clerkUserId"])
    .index("by_guardianEmail", ["guardianEmail"])
    .index("by_picture", ["picture"])
    .index("by_email", ["email"]),

  academyStudentLinkState: defineTable({ completedAt: v.number() }),

  academyStudentLinks: defineTable({
    gymId: v.id("gyms"),
    studentId: v.id("students"),
  }).index("by_gymId", ["gymId"]).index("by_studentId", ["studentId"]),

  studentGraduations: defineTable({
    studentId: v.id("students"),
    previousBelt: beltValidator,
    previousDegree: v.number(),
    belt: beltValidator,
    degree: v.number(),
    recordedAt: v.number(),
    effectiveOn: v.optional(v.string()),
    recordedBy: v.optional(v.string()),
    recordedByName: v.optional(v.string()),
    notes: v.optional(v.string()),
  }).index("by_studentId", ["studentId"]),

  // Keep previously saved rules for deployments that already contain these records.
  graduationRules: defineTable({
    gymId: v.id("gyms"),
    belt: beltValidator,
    fromDegree: v.optional(v.number()),
    nextBelt: v.optional(beltValidator),
    minimumDegree: v.optional(v.number()),
    minimumClasses: v.optional(v.number()),
    minimumDays: v.optional(v.number()),
  }).index("by_gymId_belt_fromDegree", ["gymId", "belt", "fromDegree"]),

  studentPayments: defineTable({
    studentId: v.id("students"), planType: planTypeValidator,
    periodStart: v.string(), periodEnd: v.string(), paid: v.boolean(),
    paidOn: v.optional(v.string()), amountCents: v.optional(v.number()),
    notes: v.string(), recordedBy: v.string(),
    createdAt: v.number(), updatedAt: v.number()
  }).index("by_studentId", ["studentId"])
    .index("by_studentId_paidOn", ["studentId", "paidOn"])
    .index("by_period", ["studentId", "planType", "periodStart", "periodEnd"]),

  studentPaymentEvents: defineTable({
    gymId: v.id("gyms"),
    studentId: v.id("students"),
    paymentId: v.id("studentPayments"),
    planType: planTypeValidator,
    periodStart: v.string(),
    periodEnd: v.string(),
    kind: v.union(v.literal("recorded"), v.literal("corrected"), v.literal("reversed")),
    before: v.union(v.null(), paymentSnapshotValidator),
    after: paymentSnapshotValidator,
    reason: v.string(),
    actorId: v.string(),
    actorName: v.optional(v.string()),
    recordedAt: v.number(),
  }).index("by_gym_student", ["gymId", "studentId"]),

  monthlyPaymentReminders: defineTable({
    studentId: v.id("students"),
    gymId: v.id("gyms"),
    month: v.string(),
    dueDate: v.string(),
    recipient: v.string(),
    subject: v.string(),
    text: v.string(),
    attempts: v.number(),
    retryAfter: v.number(),
    providerId: v.optional(v.string()),
    sentAt: v.optional(v.number()),
    failedAt: v.optional(v.number()),
  }).index("by_student_gym_month", ["studentId", "gymId", "month"])
    .index("by_gym_dueDate", ["gymId", "dueDate"]),

  classes: defineTable({
    teacherIds: v.array(v.id("teachers")),
    gymIds: v.array(v.id("gyms")),
    unityIds: v.array(v.id("unities")),
    duration: v.string(),
    startHour: v.string(),
    level: classLevelValidator,
    classType: classTypeValidator,
    weekDays: v.array(weekDayValidator),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_classType", ["classType"])
    .index("by_level", ["level"])
    .index("by_academy_scope", ["gymIds"]),

  classSessions: defineTable({
    classId: v.id("classes"),
    sessionDate: v.string(),
    originalSessionDate: v.optional(v.string()),
    originalStartsAt: v.optional(v.number()),
    substituteTeacherId: v.optional(v.id("teachers")),
    startsAt: v.number(),
    endsAt: v.number(),
    teacherIds: v.array(v.id("teachers")),
    gymIds: v.array(v.id("gyms")),
    unityIds: v.array(v.id("unities")),
    status: classSessionStatusValidator,
    notes: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_classId", ["classId"])
    .index("by_classId_sessionDate", ["classId", "sessionDate"])
    .index("by_sessionDate", ["sessionDate"])
    .index("by_originalSessionDate_classId", ["originalSessionDate", "classId"])
    .index("by_status", ["status"])
    .index("by_sessionDate_status", ["sessionDate", "status"])
    .index("by_academy_date", ["gymIds", "sessionDate", "startsAt"])
    .index("by_academy_status_date", ["gymIds", "status", "sessionDate", "startsAt"])
    .index("by_academy_original_date", ["gymIds", "originalSessionDate"]),

  academyRateLimits: defineTable({
    key: v.string(),
    expiresAt: v.number(),
    count: v.number(),
  }).index("by_key", ["key"]).index("by_expiresAt", ["expiresAt"]),

  classPhotoRemovalEvents: defineTable({
    sessionId: v.id("classSessions"),
    gymIds: v.array(v.id("gyms")),
    reason: v.union(v.literal("manual"), v.literal("expired"), v.literal("replaced")),
    actorId: v.optional(v.string()),
    removedAt: v.number(),
  }).index("by_sessionId", ["sessionId"]),

  classSessionLogs: defineTable({
    sessionId: v.id("classSessions"),
    ledByTeacherId: v.id("teachers"),
    notes: v.string(),
    groupPhotoStorageId: v.optional(v.id("_storage")),
    groupPhotoUpdatedAt: v.optional(v.number()),
    groupPhotoUploadedBy: v.optional(v.string()),
    updatedAt: v.number()
  }).index("by_sessionId", ["sessionId"])
    .index("by_ledByTeacherId", ["ledByTeacherId"])
    .index("by_groupPhotoUpdatedAt", ["groupPhotoUpdatedAt"]),

  enrollments: defineTable({
    classSessionId: v.id("classSessions"),
    studentId: v.id("students"),
    status: enrollmentStatusValidator,
    confirmedAt: v.optional(v.number()),
    cancelledAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_classSessionId", ["classSessionId"])
    .index("by_studentId", ["studentId"])
    .index("by_classSessionId_studentId", ["classSessionId", "studentId"]),

  attendance: defineTable({
    classSessionId: v.id("classSessions"),
    studentId: v.id("students"),
    status: attendanceStatusValidator,
    markedByTeacherId: v.id("teachers"),
    markedAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_classSessionId", ["classSessionId"])
    .index("by_studentId", ["studentId"])
    .index("by_classSessionId_studentId", ["classSessionId", "studentId"])
});
