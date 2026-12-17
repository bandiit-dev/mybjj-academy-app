# Data model

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

## Relationships and tenant boundaries

The Convex schema is in [schema.ts](../packages/backend/convex/schema.ts). Document IDs are typed by table. `_id` and `_creationTime` are provided by Convex. Many relations are arrays for historical compatibility. The diagram groups core product relationships and omits singleton migration state, quotas and standalone webhook deduplication.

```mermaid
erDiagram
  gyms ||--o{ unities : owns
  gyms }o--o| teams : affiliates
  gyms }o--o{ teachers : assigns
  gyms }o--o{ students : registers
  gyms ||--o{ academyStudentLinks : indexes
  gyms ||--o{ academySelections : selects
  gyms |o--o| billingAccounts : associates
  gyms |o--o{ privacyRequests : scopes
  gyms |o--o{ retentionRules : scopes
  unities }o--o{ students : locates
  unities }o--o{ teachers : assigns
  unities }o--o{ classes : hosts
  teachers }o--o{ classes : teaches
  classes ||--o{ classSessions : schedules
  classSessions ||--o| classSessionLogs : records
  teachers ||--o{ classSessionLogs : leads
  classSessions ||--o{ classPhotoRemovalEvents : audits
  classSessions ||--o{ enrollments : gathers
  classSessions ||--o{ attendance : validates
  students ||--o{ enrollments : confirms
  students ||--o{ attendance : receives
  students ||--o{ studentGraduations : progresses
  students ||--o{ studentPayments : owes
  studentPayments ||--o{ studentPaymentEvents : audits
  students ||--o{ monthlyPaymentReminders : schedules
  students |o--o| images : references
  privacyRequests ||--o{ privacyRequestEvents : audits
```

The active academy/profile is derived from Clerk identity, stored memberships and `academySelections`. Tenant-scoped reads check target gym membership and project allowed fields. Sessions validate against their recurring class scope and assigned teachers. Students and dependents use a scoped student selection. Academy tuition reads use `academyStudentLinks`, which is maintained with student writes and backfilled for existing data. The schema's indexes support lookup and ordering. Ownership, uniqueness where expected, and referential checks are enforced in handlers.

## Entity purposes and lifecycle

| Entity | Role and lifecycle |
| --- | --- |
| `gyms` | Academy and tenant settings. Stores branding fields, contacts, optional team label, tuition due day and reminders switch. |
| `unities` | Location and optional structured Brazilian address and plan pricing. Nullable academy link reflects the stored schema. |
| `teams` | Legacy affiliation and academy-owned team record. Explicit ownership is optional for compatibility. |
| `teachers`, `students` | Separate role profiles tied to Clerk ID when applicable. Guardian email and optional login linkage provide dependent access. Student plan activity, contacts and rank dates are optional where indicated below. |
| `academySelections` | Current academy and optional student selection for a Clerk identity. |
| `academyStudentLinks`, `academyStudentLinkState` | Student lookup relationship and backfill-completion state for financial pages. |
| `billingAccounts`, `billingEvents` | Stripe entitlement/owner and known checkout state. Event IDs are used for deduplication. |
| `studentPayments`, `studentPaymentEvents` | Payment per student/plan/period and a transactionally coupled audit history keyed by gym and student. Corrections preserve prior snapshots. |
| `monthlyPaymentReminders` | Delivery state with recipient/content, retry and terminal timestamps. Dedupe key is student, academy, month. |
| `classes`, `classSessions`, `classSessionLogs` | Recurring assignment, concrete occurrence with optional schedule override, and one teacher/notes/photo record per session. |
| `enrollments`, `attendance` | Student intention and staff result for a session. One record of each kind per student and session. |
| `images`, `classPhotoRemovalEvents` | Managed branding/student image metadata and audit trail of class photo replacement, removal or expiry. Binary files are stored in Convex `_storage`. Class session photos are referenced by the log itself. |
| `studentGraduations`, `graduationRules` | Rank/degree change history and retained legacy custom-rule table. Current eligibility reference uses IBJJF code. |
| `privacyRequests`, `privacyRequestEvents`, `retentionRules` | Scoped protocol, event trail and versioned retention policy. Missing gym denotes platform scope. An optional `requesterClerkUserId` identifies a self-service deletion case. |
| `photoReports`, `academyModerationBlocks` | Photo review records reference a storage ID, report scope and actual uploader when known. Access blocks are indexed by academy and Clerk user. |
| `academyRateLimits` | Fixed-window counters pruned by expiration. |

Data minimization and lifecycle controls include expiring unattached student uploads, replacing old photo references, class-photo retention and privacy cleanup preview. Legacy default plans and photo/link migrations are documented in [deployment](DEPLOYMENT.md#schema-migrations-and-operational-jobs). Nonpayment of student tuition preserves account and ledger records.

## Enumerations and shapes

- **IDs and dates.** `Id<T>` references table `T`. Date-only values generally use `YYYY-MM-DD`, report months use `YYYY-MM`, and timestamps are numeric milliseconds. ISO date/time constraints and monetary cents are checked by handlers.
- **User and ranks.** Stored `userType` is `Normal` or `Admin`. The effective role is resolved as `admin`, `teacher` or `student`. Belt keys and Portuguese labels are listed below. Degree is a validated integer from 0 to 7.
- **Classes.** Modality is `GI` or `NOGI`. Teacher modality also supports `GI_NOGI`. Level is `Beginner` or `Advanced`. Weekdays are English weekday names. Session status is `Scheduled`, `Cancelled` or `Completed`. Enrollment is `Confirmed` or `Cancelled`. Attendance is `Present` or `Absent`.
- **Money.** Plan types are `Mensal`, `Semestral` and `Anual`. `StudentPlan` holds `type`, `startDate`, `isActive` and optional `amountCents`. `UnitPlanPrices` has optional cents in fields named after each plan. `PaymentSnapshot` holds `paid`, optional `paidOn` and `amountCents`, and `notes`. Platform plan is optional `starter` or `full`. Stripe status is stored as a string.
- **Privacy.** Request kind is `access`, `correction` or `deletion`. Status is `received`, `verification`, `review` or `completed`. Outcome is `fulfilled`, `partial` or `declined`. Retention categories are `reminders`, `unlinkedPhotos`, `studentRecords`, `studentPayments`, `portalBilling`, `backups` and `requests`. Disposition is `delete`, `anonymize`, `minimize` or `review`, and rule status is `draft` or `approved`.

[Validation and belt constants](../packages/backend/convex/lib/validators.ts) · [Privacy enums](../packages/backend/convex/lib/privacy.ts) · [Plans and cents](../packages/backend/convex/lib/studentPlans.ts)

## Schema reference

Fields marked with `?` are optional. Field and index references follow the schema declaration. `UnityAddress` is shown below. The aliases also appear in the [API reference](API_REFERENCE.md).

| Table | Fields | Indexes and their ordered keys |
| --- | --- | --- |
| `privacyRequests` | `gymId?: Id<gyms>, kind: "access" \| "correction" \| "deletion", status: "received" \| "verification" \| "review" \| "completed", requesterName: string, requesterEmail: string, representation: "self" \| "representative", subjectName?: string, description: string, receivedOn: string, dueOn?: string, assignedTo: string, assignedToName: string, identityVerifiedAt?: number, outcome?: "fulfilled" \| "partial" \| "declined", resolution?: string, revision: number, updatedAt: number` | `by_gymId(gymId)`, `by_gym_status(gymId, status)`, `by_requester_kind(requesterClerkUserId, kind)` |
| `privacyRequestEvents` | `requestId: Id<privacyRequests>, actorId: string, actorName: string, status: "received" \| "verification" \| "review" \| "completed", kind: "registered" \| "assigned" \| "statusChanged"` | `by_request(requestId)` |
| `retentionRules` | `gymId?: Id<gyms>, category: "reminders" \| "unlinkedPhotos" \| "studentRecords" \| "studentPayments" \| "portalBilling" \| "backups" \| "requests", version: number, status: "draft" \| "approved", purpose: string, storageLocation: string, startEvent: string, retentionDays?: number, disposition: "delete" \| "anonymize" \| "minimize" \| "review", exceptions: string, authoredBy: string, authoredByName: string, approvedBy?: string, approvedByName?: string, approvedAt?: number` | `by_gym_category_version(gymId, category, version)`, `by_gym_category_status_version(gymId, category, status, version)` |
| `academySelections` | `clerkUserId: string, gymId: Id<gyms>, studentId?: Id<students>` | `by_clerkUserId(clerkUserId)` |
| `billingAccounts` | `ownerClerkUserId: string, gymId?: Id<gyms>, stripeCustomerId?: string, stripeSubscriptionId?: string, checkoutSessionId?: string, checkoutExpiresAt?: number, checkoutAttempt: number, checkoutLockUntil?: number, status: string, priceId?: string, plan?: "starter" \| "full", trialEndsAt?: number, trialUsed?: boolean, trialCheckoutReserved?: boolean, trialPromotionCode?: string, paidThrough?: number, currentPeriodEnd?: number, cancelAtPeriodEnd: boolean, stripeSyncedAt: number, lastEventCreated: number, createdAt: number, updatedAt: number` | `by_owner(ownerClerkUserId)`, `by_gymId(gymId)`, `by_customer(stripeCustomerId)`, `by_subscription(stripeSubscriptionId)` |
| `billingEvents` | `eventId: string, type: string, processedAt: number` | `by_eventId(eventId)` |
| `images` | `storageId: Id<_storage>, url?: string, studentPhotoGymId?: Id<gyms>, attachedToStudent?: boolean, contentType: string, fileName: string, size: number, uploadedBy: string, createdAt: number` | `by_uploadedBy(uploadedBy)`, `by_url(url)` |
| `gyms` | `teamName?: string, studentPaymentDueDay?: number, studentPaymentRemindersEnabled?: boolean, name: string, cnpj: string, phone: string, email: string, unityIds: Id<unities>[], founded: string, teamId: Id<teams> \| null, branding: { logoUrl?: string, primaryColor?: string, secondaryColor?: string }, teacherIds: Id<teachers>[], createdAt: number, updatedAt: number` | `by_cnpj(cnpj)`, `by_email(email)`, `by_brandingLogo(branding.logoUrl)`, `by_studentPaymentRemindersEnabled(studentPaymentRemindersEnabled)` |
| `unities` | `name?: string, phone?: string, address: string, addressDetails?: UnityAddress, studentPlanPrices?: UnitPlanPrices, gymId: Id<gyms> \| null, createdAt: number, updatedAt: number` | `by_gymId(gymId)` |
| `teams` | `ownerGymId?: Id<gyms>, name: string, leader: string, logo: string, history: string, founded: string, createdAt: number, updatedAt: number` | `by_logo(logo)` |
| `teachers` | `clerkUserId: string, name: string, email: string, phone: string, belt: Belt, degree: number, gymIds: Id<gyms>[], unityIds: Id<unities>[], role: string, picture: string, classType: TeacherClassType, classIds: Id<classes>[], userType: UserType, createdAt: number, updatedAt: number` | `by_clerkUserId(clerkUserId)`, `by_picture(picture)`, `by_email(email)` |
| `students` | `plan?: StudentPlan, clerkUserId?: string, guardianEmail?: string, photoId?: Id<images>, dateOfBirth?: string, name: string, email: string, phone: string, belt: Belt, degree: number, beltStartedOn?: string, degreeAwardedOn?: string, gymIds: Id<gyms>[], unityIds: Id<unities>[], picture: string, userType: UserType, createdAt: number, updatedAt: number` | `by_clerkUserId(clerkUserId)`, `by_guardianEmail(guardianEmail)`, `by_picture(picture)`, `by_email(email)` |
| `academyStudentLinkState` | `completedAt: number` | Default Convex indexes |
| `academyStudentLinks` | `gymId: Id<gyms>, studentId: Id<students>` | `by_gymId(gymId)`, `by_studentId(studentId)` |
| `studentGraduations` | `studentId: Id<students>, previousBelt: Belt, previousDegree: number, belt: Belt, degree: number, recordedAt: number, effectiveOn?: string, recordedBy?: string, recordedByName?: string, notes?: string` | `by_studentId(studentId)` |
| `graduationRules` | `gymId: Id<gyms>, belt: Belt, fromDegree?: number, nextBelt?: Belt, minimumDegree?: number, minimumClasses?: number, minimumDays?: number` | `by_gymId_belt_fromDegree(gymId, belt, fromDegree)` |
| `studentPayments` | `studentId: Id<students>, planType: PlanType, periodStart: string, periodEnd: string, paid: boolean, paidOn?: string, amountCents?: number, notes: string, recordedBy: string, createdAt: number, updatedAt: number` | `by_studentId(studentId)`, `by_studentId_paidOn(studentId, paidOn)`, `by_period(studentId, planType, periodStart, periodEnd)` |
| `studentPaymentEvents` | `gymId: Id<gyms>, studentId: Id<students>, paymentId: Id<studentPayments>, planType: PlanType, periodStart: string, periodEnd: string, kind: "recorded" \| "corrected" \| "reversed", before: null \| PaymentSnapshot, after: PaymentSnapshot, reason: string, actorId: string, actorName?: string, recordedAt: number` | `by_gym_student(gymId, studentId)` |
| `monthlyPaymentReminders` | `studentId: Id<students>, gymId: Id<gyms>, month: string, dueDate: string, recipient: string, subject: string, text: string, attempts: number, retryAfter: number, providerId?: string, sentAt?: number, failedAt?: number` | `by_student_gym_month(studentId, gymId, month)`, `by_gym_dueDate(gymId, dueDate)` |
| `classes` | `teacherIds: Id<teachers>[], gymIds: Id<gyms>[], unityIds: Id<unities>[], duration: string, startHour: string, level: ClassLevel, classType: ClassType, weekDays: WeekDay[], createdAt: number, updatedAt: number` | `by_classType(classType)`, `by_level(level)`, `by_academy_scope(gymIds)` |
| `classSessions` | `classId: Id<classes>, sessionDate: string, originalSessionDate?: string, originalStartsAt?: number, substituteTeacherId?: Id<teachers>, startsAt: number, endsAt: number, teacherIds: Id<teachers>[], gymIds: Id<gyms>[], unityIds: Id<unities>[], status: SessionStatus, notes?: string, createdAt: number, updatedAt: number` | `by_classId(classId)`, `by_classId_sessionDate(classId, sessionDate)`, `by_sessionDate(sessionDate)`, `by_originalSessionDate_classId(originalSessionDate, classId)`, `by_status(status)`, `by_sessionDate_status(sessionDate, status)`, `by_academy_date(gymIds, sessionDate, startsAt)`, `by_academy_status_date(gymIds, status, sessionDate, startsAt)`, `by_academy_original_date(gymIds, originalSessionDate)` |
| `academyRateLimits` | `key: string, expiresAt: number, count: number` | `by_key(key)`, `by_expiresAt(expiresAt)` |
| `classPhotoRemovalEvents` | `sessionId: Id<classSessions>, gymIds: Id<gyms>[], reason: "manual" \| "expired" \| "replaced", actorId?: string, removedAt: number` | `by_sessionId(sessionId)` |
| `classSessionLogs` | `sessionId: Id<classSessions>, ledByTeacherId: Id<teachers>, notes: string, groupPhotoStorageId?: Id<_storage>, groupPhotoUpdatedAt?: number, updatedAt: number` | `by_sessionId(sessionId)`, `by_ledByTeacherId(ledByTeacherId)`, `by_groupPhotoUpdatedAt(groupPhotoUpdatedAt)` |
| `enrollments` | `classSessionId: Id<classSessions>, studentId: Id<students>, status: EnrollmentStatus, confirmedAt?: number, cancelledAt?: number, createdAt: number, updatedAt: number` | `by_classSessionId(classSessionId)`, `by_studentId(studentId)`, `by_classSessionId_studentId(classSessionId, studentId)` |
| `attendance` | `classSessionId: Id<classSessions>, studentId: Id<students>, status: AttendanceStatus, markedByTeacherId: Id<teachers>, markedAt: number, createdAt: number, updatedAt: number` | `by_classSessionId(classSessionId)`, `by_studentId(studentId)`, `by_classSessionId_studentId(classSessionId, studentId)` |

### Embedded shapes

- `UnityAddress` · `street: string, number: string, complement: string, district: string, city: string, state: string, postalCode: string`.
- `Belt` · `White` (Branca), `GrayWhite` (Cinza e Branca), `Gray` (Cinza), `GrayBlack` (Cinza e Preta), `YellowWhite` (Amarela e Branca), `Yellow` (Amarela), `YellowBlack` (Amarela e Preta), `OrangeWhite` (Laranja e Branca), `Orange` (Laranja), `OrangeBlack` (Laranja e Preta), `GreenWhite` (Verde e Branca), `Green` (Verde), `GreenBlack` (Verde e Preta), `Blue` (Azul), `Purple` (Roxa), `Brown` (Marrom), `Black` (Preta), `Coral` (Coral), `Red` (Vermelha).
