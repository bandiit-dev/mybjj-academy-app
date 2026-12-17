# API reference

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

## Clients and contracts

The admin and native apps call typed Convex functions as `api.module.operation`. Queries can subscribe to reactive results, mutations update state transactionally and actions perform external I/O. A client authenticates with a Clerk JWT from the configured issuer with the `convex` audience. Internal operations are invoked by server functions, jobs or explicitly authorized operators through Convex tooling. They are separate from the public client API.

The argument lists below describe Convex's validated object. Optional keys use `?`. Typed IDs and object aliases are described in the [data model](DATA_MODEL.md). Convex validates types before the handler runs. Paginated operations accept `paginationOpts` with numeric `numItems`, a string or null `cursor`, and optional `endCursor`, `id`, `maximumRowsRead` and `maximumBytesRead`. Page responses contain `page`, `continueCursor` and `isDone`. Role, tenant, subscription, expected revision, date and cross-field checks can reject requests inside the handler. Missing permitted records may return `null` or an empty list. Authentication and access failures throw `Error` or `ConvexError`, and subscription denial uses `SUBSCRIPTION_REQUIRED`. Stripe can report structured checkout or provider errors. Treat the generated `FunctionArgs` and `FunctionReturnType` types as authoritative for full field-level response shapes. [Generated API](../packages/backend/convex/_generated/api.d.ts) · [Rules and error conditions](BUSINESS_RULES.md)

## HTTP and public resources

| Host and method | Access and input | Response and validation | Source |
| --- | --- | --- | --- |
| Convex Actions `POST /stripe/webhook` | Stripe signature in `Stripe-Signature`, raw UTF-8 Stripe event body, max 2,000,000 bytes. | `200 {"received":true}`, `400` missing/invalid signature or malformed event, `413` oversized, `503` unavailable configuration, `500` processing failed. Webhook verification precedes provider lookup and dedupe. | [HTTP router](../packages/backend/convex/http.ts) |
| Convex Actions `GET /student-photo?studentId=<id>` | Bearer Clerk JWT, student ID normalized against table. Same academy admin/teacher or student self and attached protected photo. | JPEG/PNG bytes with private no-store, `401` no identity, `404` unavailable/denied/invalid target. | [Photo HTTP action](../packages/backend/convex/studentPhotos.ts) |
| Admin `GET /api/student-photos/[studentId]` | Clerk browser session, route ID. Forwards a Convex bearer token server-side. | Streams permitted private JPEG/PNG. `401` unauthorized, `404` unavailable, `503` no Convex HTTP origin, `502` upstream or MIME failure. | [Portal photo route](../apps/admin/app/api/student-photos/%5BstudentId%5D/route.ts) |
| Admin `POST /api/security/csp-report` | Public same-site browser reports, `application/csp-report` or `application/reports+json`, up to 16,384 bytes. | `204` no body on valid report, `400` invalid JSON, `403` cross-site, `413` oversized, `415` wrong media type. Samples allowed directives for logs. | [CSP report route](../apps/admin/app/api/security/csp-report/route.ts) |
| Landing `GET /social-preview.png`, `GET /robots.txt`, `GET /sitemap.xml` | Public. No application arguments. | PNG social card, crawler rules and public URL sitemap respectively. | [Resource routes](../apps/landing/app) |

## Convex client operations

Access abbreviations below refer to the selected academy with an eligible platform subscription unless the operation is part of onboarding, billing recovery or the separate privacy gate. **Staff** means an administrator or an authorized teacher. **Self** for student operations means the selected student profile, including a linked guardian acting through it. Role scope can be further restricted by a unit, assignment, record ownership or projected response.

### attendance

[Source](../packages/backend/convex/attendance.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `getStudentAttendanceHistory` | query · Staff in scope | `studentId: Id<students>` | Total and attended class rows with date, title and units. Staff status takes precedence over enrollment. |
| `markAttendance` | mutation · Assigned staff | `classSessionId: Id<classSessions>, studentId: Id<students>, status: AttendanceStatus, markedByTeacherId?: Id<teachers>` | Attendance ID after validating student/session and marking teacher. |
| `updateAttendanceStatus` | mutation · Assigned staff | `classSessionId: Id<classSessions>, studentId: Id<students>, status: AttendanceStatus, markedByTeacherId?: Id<teachers>` | Attendance ID after recording the passed status on the student/session pair. |
| `unmarkAttendance` | mutation · Assigned staff | `classSessionId: Id<classSessions>, studentId: Id<students>` | Removed attendance ID or null when no mark exists. |
| `getSessionAttendance` | query · Assigned staff | `classSessionId: Id<classSessions>` | Scoped attendance rows with student names. |

### billing

[Source](../packages/backend/convex/billing.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `getStatus` | query · Authenticated or null while signed out | `gymId?: Id<gyms>, refreshKey?: number` | Entitlement, management and configuration flags, plan, trial state, paid-through, period end, cancellation and academy. |

### classSessions

[Source](../packages/backend/convex/classSessions.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `getClassSessionById` | query · Academy member | `classSessionId: Id<classSessions>` | Projected schedule entry or null. |
| `getUpcomingClassSessions` | query · Academy member | `limit?: number` | Upcoming scoped schedule rows. Limit 1–100. |
| `getSessionsByDate` | query · Academy member | `sessionDate: string, status?: SessionStatus` | Scoped schedule rows for date and optional status. |
| `getTeacherUpcomingSessions` | query · Admin for specified teacher or teacher self | `teacherId?: Id<teachers>, limit?: number` | Scoped upcoming rows for the teacher. Limit 1–100. |
| `getClassSessionDetail` | query · Academy member | `classSessionId: Id<classSessions>` | Schedule, template, teachers, academy and units. Roster projected for assigned staff or participation for student self. |
| `getStaffScheduleOccurrence` | query · Staff | `classId: Id<classes>, date: string` | Occurrence with date, times, staff and revision, ambiguous marker or null. Supports future changes. |
| `changeStaffScheduleOccurrence` | mutation · Authorized staff | `classId: Id<classes>, date: string, sessionId: Id<classSessions> \| null, revision: number \| null, change: { type: "cancel" } \| { type: "update", date: string, startTime: string, substituteTeacherId?: Id<teachers> \| null }` | Saves a single future override. Validates revision, duplicate date, eligibility and substitute. |
| `getStaffClassHistory` | query · Staff | `classId: Id<classes>` | Class title, access flags, next schedule date and scoped recorded or pending session entries, or null. |
| `getStaffClassCalendar` | query · Staff | `classId: Id<classes>, month: string` | Date and status rows for the requested month. Dates remain scoped to the class. |
| `getStaffClassMonthSummary` | query · Staff with session access | `classId: Id<classes>, month: string` | Past session IDs, scoped teacher names, verified present counts and outstanding confirmations for the month. |
| `getStaffUpcomingOccurrences` | query · Staff with occurrence edit access | `classId: Id<classes>, refreshDay: string` | Up to three upcoming editable dates from the next 28 days, with times and scoped teacher names. |
| `getTeacherNextToday` | query · Current teacher | `refreshMinute: number` | Earliest remaining assigned class today with its unit and schedule, or null. Skips cancelled and moved-from slots. |
| `getStaffSessionLog` | query · Assigned staff | `sessionId: Id<classSessions>` | Session title, date, start time and status, scoped roster with student check-in flag, eligible teachers with belt, notes and protected photo state. |
| `markStaffSessionPresence` | mutation · Assigned staff | `sessionId: Id<classSessions>, studentId: Id<students>` | Adds one academy student as Present. |
| `markStaffSessionPresences` | mutation · Assigned staff | `sessionId: Id<classSessions>, studentIds: Id<students>[]` | Adds an academy roster selection as Present. |
| `correctStaffSessionAttendance` | mutation · Assigned staff | `sessionId: Id<classSessions>, studentId: Id<students>, status: "Present" \| "Absent" \| "Unmarked"` | Sets Present/Absent or clears the staff mark. |
| `recordClassDate` | mutation · Authorized staff | `classId: Id<classes>, date: string, prepareOnly?: boolean` | Dated session ID. Validates a past or already-started template occurrence and optionally prepares it for editing. |
| `saveStaffSessionLog` | mutation · Assigned staff | `sessionId: Id<classSessions>, ledByTeacherId?: Id<teachers>, notes: string` | Stores eligible lead teacher, notes and completion changes. |
| `saveStaffSessionLogWithPhoto` | action · Assigned staff | `sessionId: Id<classSessions>, ledByTeacherId?: Id<teachers>, notes: string, base64: string` | Saves session log with validated base64 JPEG. Replaces old media and frees rejected uploads. |
| `removeStaffSessionPhoto` | mutation · Assigned staff | `sessionId: Id<classSessions>, expectedUploadedAt: number` | Removes the current audited photo if upload timestamp matches. |
| `getStaffSessionPhoto` | action · Assigned staff | `sessionId: Id<classSessions>` | JPEG ArrayBuffer or null after scope and expiry checks. |
| `getTeacherClassHistory` | query · Admin in scope or teacher self | `teacherId?: Id<teachers>, refreshMonth?: string` | Teacher profile, linked classes and dated taught sessions, or null. |
| `getMonthlyTeachingCounts` | query · Admin | `month: string` | Per-teacher completed class totals for a YYYY-MM report month. |

### classes

[Source](../packages/backend/convex/classes.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `createClass` | mutation · Admin | `teacherIds: Id<teachers>[], gymIds: Id<gyms>[], unityIds: Id<unities>[], duration: string, startHour: string, level: ClassLevel, classType: ClassType, weekDays: WeekDay[]` | New class ID after unit, teacher, weekday and timing checks. |
| `updateClass` | mutation · Admin | `classId: Id<classes>, teacherIds?: Id<teachers>[], gymIds?: Id<gyms>[], unityIds?: Id<unities>[], duration?: string, startHour?: string, level?: ClassLevel, classType?: ClassType, weekDays?: WeekDay[]` | Updated class ID with same validations. |
| `getClassById` | query · Academy member | `classId: Id<classes>` | Matching class document or null. |
| `getAllClasses` | query · Academy member | `{}` | Scoped recurring class documents. |
| `getStaffClasses` | query · Staff | `{}` | Admin flag and classes permitted for the role. |

### enrollments

[Source](../packages/backend/convex/enrollments.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `confirmEnrollment` | mutation · Student self | `classSessionId: Id<classSessions>, studentId?: Id<students>` | Enrollment ID and Confirmed status for non-cancelled session. |
| `cancelEnrollment` | mutation · Student self | `classSessionId: Id<classSessions>, studentId?: Id<students>` | Enrollment ID or null and Cancelled status. Rejects invalid protected attendance changes. |
| `getMyUpcomingEnrollments` | query · Student self | `{}` | Confirmed enrollment and upcoming session pairs. |
| `getMyEnrollmentForSession` | query · Student self | `classSessionId: Id<classSessions>` | Enrollment record or null. |
| `getSessionRoster` | query · Assigned staff | `classSessionId: Id<classSessions>, status?: EnrollmentStatus` | Scoped enrolled rows with student name and projected record. |
| `getMonthlyPresence` | query · Admin | `month: string` | Verified presences, pending confirmations, distinct verified attendees and most-attended class/modality for a valid YYYY-MM month. |

### graduations

[Source](../packages/backend/convex/graduations.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `getStudentProgress` | query · Staff | `studentId: Id<students>, refreshDay: string` | Rank dates, attendance-based context and next-belt reference, or null. |
| `listCandidates` | query · Admin | `gymId: Id<gyms>, refreshDay: string, studentIds: Id<students>[]` | Next-belt candidates for up to eight submitted students at a time. |
| `getMyGraduation` | query · Student self | `studentId: Id<students>` | Graduation history for the current belt and selected profile. |
| `saveRankDates` | mutation · Admin | `gymId: Id<gyms>, studentId: Id<students>, expectedBelt: Belt, expectedDegree: number, beltStartedOn?: string, degreeAwardedOn?: string` | Updates the current rank dates with stale-rank and chronology checks. |
| `awardDegree` | mutation · Staff | `gymId: Id<gyms>, studentId: Id<students>, expectedBelt: Belt, expectedDegree: number, effectiveOn: string, notes?: string` | Increments a degree, validates rank/date and records an event with optional notes. |

### gyms

[Source](../packages/backend/convex/gyms.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `createGym` | mutation · Admin | `teamName?: string, studentPaymentDueDay?: number, name: string, cnpj: string, phone: string, email: string, unityIds: Id<unities>[], founded: string, teamId: Id<teams> \| null, branding: { logoUrl?: string, primaryColor?: string, secondaryColor?: string }, teacherIds: Id<teachers>[]` | Academy ID. validates account scope and academy fields. |
| `updateGym` | mutation · Admin | `gymId: Id<gyms>, teamName?: string, studentPaymentDueDay?: number \| null, studentPaymentRemindersEnabled?: boolean, name?: string, cnpj?: string, phone?: string, email?: string, unityIds?: Id<unities>[], founded?: string, teamId?: Id<teams> \| null, branding?: { logoUrl?: string, primaryColor?: string, secondaryColor?: string }, teacherIds?: Id<teachers>[]` | Academy ID. validates settings including due day and reminder prerequisites. |
| `getGymById` | query · Academy member | `gymId: Id<gyms>` | Scoped academy or null, with display affiliation. |
| `getAllGyms` | query · Academy member | `{}` | Selected academy document with team name fallback. |

### images

[Source](../packages/backend/convex/images.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `uploadBase64` | action · Admin | `base64: string, contentType: string, fileName: string` | Storage ID and branding URL after size, type and quota checks. Student uploads use protected API. |

### onboarding

[Source](../packages/backend/convex/onboarding.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `resolvePortalAccount` | action · Authenticated | `{}` | Link resolution with verified identity or next onboarding status. |
| `getOnboardingStatus` | query · Public status probe | `{}` | Unauthenticated, ready, link_required or needs_academy, with scoped profile flags and name as available. |
| `listAcademyAccess` | query · Authenticated | `{}` | Academy ID, role and name list for memberships. |
| `listProfileAccess` | query · Authenticated | `{}` | Academy/profile choices with names, role, dependent flag and the unit name when it belongs to that choice’s academy. |
| `selectAcademy` | mutation · Authenticated with matching membership | `gymId: Id<gyms>, studentId?: Id<students>` | Persists a permitted academy/profile choice. |
| `linkExistingProfile` | mutation · Authenticated with verified email | `{}` | Returns linked true when email and profile match. |
| `bootstrapAcademyAdmin` | mutation · Authenticated eligible owner | `adminName: string, adminPhone: string, adminBelt: Belt, adminDegree: number, gymName: string, teamName?: string, cnpj: string, gymPhone: string, contactEmail: string, founded: string, unityName: string, unityAddress: string` | Creates academy, initial unit and admin teacher and associates billing. returns their IDs. |

### photoReports

Academy admins call `listPending`, `preview`, `resolve`, `listBlockedAccounts` and `unblock` in the selected academy. Viewers call `classSessions.reportStaffSessionPhoto` or `studentPhotos.report` with the visible photo version and a reason. [Source](../packages/backend/convex/photoReports.ts)

### privacy

[Source](../packages/backend/convex/privacy.ts)

Any signed-in user can call `requestAccountDeletion` with no arguments. The server checks the verified primary Clerk email and returns the case ID. `getMyAccountDeletion` returns the caller’s latest case status and protocol.

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `getAccess` | query · Academy admin or platform operator | `{}` | Scoped workspaces and actor, or null. |
| `listRequests` | query · Privacy workspace | `gymId?: Id<gyms>, status?: "received" \| "verification" \| "review" \| "completed", paginationOpts: paginationOptsValidator` | Page of requests and cursor state, filtered by scope and status. |
| `requestDetails` | query · Privacy workspace | `gymId?: Id<gyms>, requestId: Id<privacyRequests>` | Request detail, permission and event trail, or null. |
| `registerRequest` | mutation · Privacy workspace | `gymId?: Id<gyms>, kind: "access" \| "correction" \| "deletion", requesterName: string, requesterEmail: string, representation: "self" \| "representative", subjectName?: string, description: string, receivedOn: string, dueOn?: string` | New case ID after validating requester and dates. Initial assignee is the registering actor. |
| `updateRequest` | mutation · Privacy workspace | `gymId?: Id<gyms>, requestId: Id<privacyRequests>, revision: number, change: { type: "assign" } \| { type: "verify" } \| { type: "review", identityVerified: boolean } \| { type: "complete", outcome: "fulfilled" \| "partial" \| "declined", resolution: string }` | Applies verified status/assignee/outcome transition with revision and writes an event. |
| `listRetention` | query · Privacy workspace | `gymId?: Id<gyms>` | Configured categories with latest and approved rules. |
| `retentionHistory` | query · Privacy workspace | `gymId?: Id<gyms>, category: "reminders" \| "unlinkedPhotos" \| "studentRecords" \| "studentPayments" \| "portalBilling" \| "backups" \| "requests", paginationOpts: paginationOptsValidator` | Previous rule revisions in category and scope. |
| `saveRetentionDraft` | mutation · Privacy workspace | `gymId?: Id<gyms>, category: "reminders" \| "unlinkedPhotos" \| "studentRecords" \| "studentPayments" \| "portalBilling" \| "backups" \| "requests", baseVersion: number, purpose: string, storageLocation: string, startEvent: string, retentionDays?: number, disposition: "delete" \| "anonymize" \| "minimize" \| "review", exceptions: string` | Stores a validated draft, with version checks. |
| `approveRetentionRule` | mutation · Privacy workspace | `gymId?: Id<gyms>, ruleId: Id<retentionRules>` | Approves the specified current draft. |
| `previewReminderCleanup` | query · Academy privacy workspace | `gymId: Id<gyms>, ruleId: Id<retentionRules>, asOf: number, paginationOpts: paginationOptsValidator` | Dry-run paginated candidates eligible under the approved reminders rule. |

### provisioning

[Source](../packages/backend/convex/provisioning.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `inviteTeacher` | action · Admin | `name: string, email: string, phone: string, belt: Belt, degree: number, gymId: Id<gyms>, unityId: Id<unities>, role: string, picture: string, classType: TeacherClassType, userType: UserType, redirectUrl?: string` | Teacher ID after verified-user lookup or invitation and same-academy assignment checks. |
| `inviteStudent` | action · Admin | `plan?: StudentPlan, guardianEmail?: string, name: string, email: string, phone?: string, dateOfBirth?: string, belt: Belt, degree: number, gymId: Id<gyms>, unityId: Id<unities>, redirectUrl?: string, picture?: string, photoId?: Id<images>` | Student ID after account or guardian validation and capacity checks. |
| `inviteExistingStudent` | action · Admin | `plan?: StudentPlan, guardianEmail?: string, studentId: Id<students>, name: string, email: string, phone?: string, dateOfBirth?: string, belt: Belt, degree: number, gymId: Id<gyms>, unityId: Id<unities>, picture?: string, photoId?: Id<images>, redirectUrl?: string` | Links/invites the intended existing profile under the same ownership and identity checks. |

### stripe

[Source](../packages/backend/convex/stripe.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `createCheckout` | action · Billing owner or eligible new owner | `promotionCode?: string, option?: "starter" \| "full" \| "trial"` | Hosted Checkout or recovery URL after plan, trial and promotion checks. |
| `createPortal` | action · Billing owner | `gymId?: Id<gyms>` | Stripe customer portal URL for the matched academy account. |
| `confirmCheckout` | action · Billing owner or eligible new owner | `sessionId: string` | Verified boolean after checking associated checkout, subscription and price. |

### studentPhotos

[Source](../packages/backend/convex/studentPhotos.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `upload` | action · Admin of the selected academy | `gymId: Id<gyms>, base64: string, contentType: string, fileName: string` | Image ID for an unattached protected upload. Applies 2 MiB/MIME/signature and quota checks. |
| `read` | action · Scoped staff or student self | `studentId: Id<students>` | Bytes and contentType object or null. |

### studentPlans

[Source](../packages/backend/convex/studentPlans.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `getAcademyPaymentOverview` | query · Admin | `refreshDay: string` | Legacy row/unit snapshot with due and payment state. Large sets use the paged operation. |
| `getAcademyPaymentPage` | query · Admin | `refreshDay: string, gymId: Id<gyms>, paginationOpts: paginationOptsValidator` | Page of status/amount rows and cursor, capped at 40. |
| `getAcademyPaymentUnits` | query · Admin | `{}` | Selected gym, backfill readiness and available units. |
| `getStudentBilling` | query · Admin | `studentId: Id<students>, refreshDay?: string` | Student plan, periods, recorded payments and amount context. |
| `setPlanActive` | mutation · Admin | `studentId: Id<students>, isActive: boolean` | Student ID after activation/deactivation and capacity check. |
| `listPaymentEvents` | query · Admin | `studentId: Id<students>, paginationOpts: paginationOptsValidator` | Scoped student payment audit events. |
| `setPayment` | mutation · Admin | `studentId: Id<students>, planType: PlanType, periodStart: string, periodEnd: string, paid: boolean, paidOn?: string, notes?: string, amountCents?: number, reason?: string, expectedUpdatedAt?: number` | Payment ID after period and revision validation. Updates the audit atomically. |

### studentPortal

[Source](../packages/backend/convex/studentPortal.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `getOverview` | query · Student self | `refreshDay: string` | Today, profile with selected academy unit name, week totals and days, scheduled classes and tuition status, dates and price in cents per plan period. |
| `getSchedule` | query · Student self | `date: string` | Eligible schedule rows for a validated calendar date. |
| `confirmClass` | mutation · Student self | `studentId?: Id<students>, sessionId?: Id<classSessions>, classId?: Id<classes>, date?: string` | Enrollment ID and status. Pass a session ID or template and optional date, through today. |

### students

[Source](../packages/backend/convex/students.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `createStudent` | mutation · Admin for academy registration | `plan?: StudentPlan, clerkUserId: string, dateOfBirth?: string, name: string, email: string, phone: string, belt: Belt, degree: number, gymIds: Id<gyms>[], unityIds: Id<unities>[], picture?: string, photoId?: Id<images>, userType: UserType` | Student ID after role, assignment and capacity checks. |
| `updateStudent` | mutation · Admin or allowed student self fields | `studentId: Id<students>, plan?: StudentPlan, clerkUserId?: string, dateOfBirth?: string, name?: string, email?: string, phone?: string, belt?: Belt, degree?: number, gymIds?: Id<gyms>[], unityIds?: Id<unities>[], picture?: string, photoId?: Id<images>, userType?: UserType` | Student ID. Plan, photo and account fields have additional restrictions. |
| `revokeGuardianAccess` | mutation · Admin | `studentId: Id<students>` | Removes the existing guardian's profile linkage. |
| `getStudentById` | query · Admin or student self | `studentId: Id<students>` | Student record with default plan/protected photo metadata, or null. |
| `getStudentDetailsForStaff` | query · Staff in scope | `studentId: Id<students>` | Role-tagged detail. teacher sees name, photo reference and rank without admin-only fields. |
| `getGraduationHistory` | query · Staff in scope | `studentId?: Id<students>` | Recorded graduation entries. |
| `getAllStudents` | query · Admin | `paymentStatusDay?: string` | Scoped student list with plan and overdue projections. |
| `getCurrentStudent` | query · Student self | `{}` | Selected profile with plan or null. |
| `createStudentWithoutAccount` | mutation · Admin | `plan?: StudentPlan, name: string, email?: string, phone?: string, dateOfBirth?: string, belt: Belt, degree: number, gymId: Id<gyms>, unityId: Id<unities>, picture?: string, photoId?: Id<images>` | New unlinked student ID after academy/unit, profile, plan and capacity checks. |

### teachers

[Source](../packages/backend/convex/teachers.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `createTeacher` | mutation · Admin | `clerkUserId: string, name: string, email: string, phone: string, belt: Belt, degree: number, gymIds: Id<gyms>[], unityIds: Id<unities>[], role: string, picture: string, classType: TeacherClassType, classIds: Id<classes>[], userType: UserType` | Teacher ID after scope and assignment checks. Invitations use provisioning. |
| `updateTeacher` | mutation · Admin or allowed self fields | `teacherId: Id<teachers>, clerkUserId?: string, name?: string, email?: string, phone?: string, belt?: Belt, degree?: number, gymIds?: Id<gyms>[], unityIds?: Id<unities>[], role?: string, picture?: string, classType?: TeacherClassType, classIds?: Id<classes>[], userType?: UserType` | Teacher ID. Self-edit has narrowed fields and cannot change access. |
| `getTeacherById` | query · Admin or teacher self | `teacherId: Id<teachers>` | Scoped teacher profile or null. |
| `getAllTeachers` | query · Academy member | `{}` | Scoped teacher list with role-specific projection. |
| `getCurrentTeacher` | query · Teacher self | `{}` | Active teacher profile or null. |

### teams

[Source](../packages/backend/convex/teams.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `createTeam` | mutation · Admin | `gymId?: Id<gyms>, name: string, leader: string, logo: string, history: string, founded: string` | Legacy owned team ID. May establish first affiliation. |
| `updateTeam` | mutation · Admin | `teamId: Id<teams>, name?: string, leader?: string, logo?: string, history?: string, founded?: string` | Legacy team update within ownership or affiliation scope. |
| `getTeamById` | query · Academy member | `teamId: Id<teams>` | Scoped team or null. |
| `getAllTeams` | query · Academy member | `{}` | Owned or affiliated teams only. |

### unities

[Source](../packages/backend/convex/unities.ts)

| Operation | Kind and access | Arguments | Result and behavior |
| --- | --- | --- | --- |
| `createUnity` | mutation · Admin | `name: string, phone?: string, address: string, addressDetails?: UnityAddress, gymId: Id<gyms> \| null` | New unit ID after academy check. |
| `updateUnity` | mutation · Admin | `unityId: Id<unities>, name?: string, phone?: string, address?: string, addressDetails?: UnityAddress, gymId?: Id<gyms> \| null` | Unit ID after ownership and update validation. |
| `setStudentPlanPrices` | mutation · Admin | `gymId: Id<gyms>, unityId: Id<unities>, prices: UnitPlanPrices` | Stores unit price overrides/defaults as BRL cents for the selected academy. |
| `getUnityById` | query · Academy member | `unityId: Id<unities>` | Unit document or null. |
| `getAllUnities` | query · Academy member | `{}` | Scoped unit documents. |

## Internal operations

These run through Convex server calls, jobs or an authorized CLI. Client authentication and business validation still apply where the operation acts for a signed-in caller. Integrations supply verified payloads to the respective internal functions. See [deployment](DEPLOYMENT.md) for job scheduling and administrative runbooks.

| Operation | Kind | Arguments | Result and behavior |
| --- | --- | --- | --- |
| [`academyLimits.prune`](../packages/backend/convex/academyLimits.ts) | mutation | `{}` | Prunes expired quota buckets in batches. |
| [`academyStudents.backfillLinks`](../packages/backend/convex/academyStudents.ts) | mutation | `cursor?: string` | Pages through current student records and ensures indexed academy links. Schedules remaining batches. |
| [`billing.getCheckoutContext`](../packages/backend/convex/billing.ts) | query | `gymId?: Id<gyms>` | Resolves authenticated owner/academy and relevant account for Stripe actions. |
| [`billing.ensureAccount`](../packages/backend/convex/billing.ts) | mutation | `{}` | Returns or initializes the caller's billing account. |
| [`billing.setCustomer`](../packages/backend/convex/billing.ts) | mutation | `accountId: Id<billingAccounts>, customerId: string` | Stores Stripe customer association. |
| [`billing.reserveCheckout`](../packages/backend/convex/billing.ts) | mutation | `accountId: Id<billingAccounts>, trial?: boolean` | Returns a checkout attempt number or rejects an active lock or ineligible trial. |
| [`billing.finishCheckout`](../packages/backend/convex/billing.ts) | mutation | `accountId: Id<billingAccounts>, attempt: number, sessionId?: string, expiresAt?: number, trialPromotionCode?: string \| null` | Releases the matching attempt lock and stores reusable checkout data if present. |
| [`billing.findAccount`](../packages/backend/convex/billing.ts) | query | `customerId: string` | Finds the billing account by Stripe customer, or null. |
| [`billing.applyStripeSnapshot`](../packages/backend/convex/billing.ts) | mutation | `accountId: Id<billingAccounts>, customerId: string, subscriptionId: string, status: string, priceId?: string, plan?: "starter" \| "full", trialEndsAt?: number, trialUsed?: boolean, paidThrough?: number, currentPeriodEnd?: number, cancelAtPeriodEnd: boolean, checkedAt: number, eventId?: string, eventType?: string, eventCreated?: number` | Applies verified subscription fields and event ordering/deduplication checks. |
| [`billing.recordIgnoredEvent`](../packages/backend/convex/billing.ts) | mutation | `eventId: string, type: string` | Records a known ignored event for deduplication. |
| [`classSessions.authorizeStaffSessionPhoto`](../packages/backend/convex/classSessions.ts) | mutation | `sessionId: Id<classSessions>` | Validates session write scope and reserves quota. |
| [`classSessions.saveStaffSessionPhoto`](../packages/backend/convex/classSessions.ts) | mutation | `sessionId: Id<classSessions>, ledByTeacherId?: Id<teachers>, notes: string, storageId: Id<_storage>` | Persists session log and stored photo with replacement cleanup. |
| [`classSessions.expireClassPhotos`](../packages/backend/convex/classSessions.ts) | mutation | `{}` | Deletes expired media and returns processed count. |
| [`classSessions.resolveStaffSessionPhoto`](../packages/backend/convex/classSessions.ts) | query | `sessionId: Id<classSessions>` | Returns allowed, non-expired storage ID or null. |
| [`images.requireImageUploadAccess`](../packages/backend/convex/images.ts) | mutation | `{}` | Validates admin and acquires academy quota. |
| [`images.recordImage`](../packages/backend/convex/images.ts) | mutation | `storageId: Id<_storage>, url: string, contentType: string, fileName: string, size: number` | Stores uploaded public image metadata. |
| [`monthlyReminderEmails.send`](../packages/backend/convex/monthlyReminderEmails.ts) | action | `studentId: Id<students>, gymId: Id<gyms>, day: string, previousAttempt?: number` | Claims a reminder, calls Resend and finalizes an attempt. |
| [`monthlyReminders.queuePage`](../packages/backend/convex/monthlyReminders.ts) | mutation | `cursor?: string, day?: string, nextSendAt?: number` | Scans eligible students and schedules staggered sends and further pages. |
| [`monthlyReminders.claim`](../packages/backend/convex/monthlyReminders.ts) | mutation | `studentId: Id<students>, gymId: Id<gyms>, day: string, previousAttempt?: number` | Rechecks eligibility and returns send payload/attempt or null. Schedules retries where allowed. |
| [`monthlyReminders.finish`](../packages/backend/convex/monthlyReminders.ts) | mutation | `reminderId: Id<monthlyPaymentReminders>, attempt: number, providerId?: string` | Records sent/failure state for the matching attempt. |
| [`onboarding.resolveVerifiedProfile`](../packages/backend/convex/onboarding.ts) | mutation | `email: string` | Links eligible records through a provider-verified email and reports linked or needs academy. |
| [`provisioning.assertInvitationAllowed`](../packages/backend/convex/provisioning.ts) | mutation | `email: string, gymId: Id<gyms>, unityId: Id<unities>, studentId?: Id<students>, studentInvitation?: boolean, plan?: StudentPlan, guardianEmail?: string` | Validates academy, identity, capacity and quota before an external invitation. |
| [`provisioning.insertInvitedTeacher`](../packages/backend/convex/provisioning.ts) | mutation | `invitationId?: string, existingClerkUserId?: string, name: string, email: string, phone: string, belt: Belt, degree: number, gymId: Id<gyms>, unityId: Id<unities>, role: string, picture: string, classType: TeacherClassType, userType: UserType` | Persists a permitted staff profile, linked account or pending invitation. |
| [`provisioning.insertInvitedStudent`](../packages/backend/convex/provisioning.ts) | mutation | `plan?: StudentPlan, guardianEmail?: string, reuseInvitation?: boolean, invitationId?: string, existingClerkUserId?: string, name: string, email: string, phone?: string, dateOfBirth?: string, belt: Belt, degree: number, gymId: Id<gyms>, unityId: Id<unities>, picture?: string, photoId?: Id<images>` | Inserts the permitted student profile with optional guardian/login and plan. |
| [`provisioning.updateInvitedStudent`](../packages/backend/convex/provisioning.ts) | mutation | `plan?: StudentPlan, guardianEmail?: string, studentId: Id<students>, name: string, email: string, phone?: string, dateOfBirth?: string, belt: Belt, degree: number, gymId: Id<gyms>, unityId: Id<unities>, picture?: string, photoId?: Id<images>, invitationId?: string, existingClerkUserId?: string, reuseInvitation?: boolean` | Updates an existing permitted profile and invitation linkage. |
| [`seeds.seedDemoData`](../packages/backend/convex/seeds.ts) | mutation | `secret: string, adminClerkUserId?: string, teacherClerkUserId?: string, studentClerkUserId?: string` | Seeds minimal synthetic records using configured seed secret. |
| [`seeds.seedDevelopmentData`](../packages/backend/convex/seeds.ts) | mutation | `secret: string, developmentUrl: string, admin: { id: string, email: string }, guardian: { id: string, email: string }, student: { id: string, email: string }` | Seeds the development dataset and accounts after checking the configured deployment URL and secret. |
| [`stripe.processWebhook`](../packages/backend/convex/stripe.ts) | action | `event: string` | Processes a previously signature-verified serialized event and reconciles the billing snapshot. |
| [`studentPhotos.authorizeUpload`](../packages/backend/convex/studentPhotos.ts) | mutation | `gymId: Id<gyms>` | Validates academy admin and reserves upload quota. |
| [`studentPhotos.expireUpload`](../packages/backend/convex/studentPhotos.ts) | mutation | `photoId: Id<images>` | Deletes an unattached student upload when eligible. |
| [`studentPhotos.recordUpload`](../packages/backend/convex/studentPhotos.ts) | mutation | `gymId: Id<gyms>, storageId: Id<_storage>, contentType: string, fileName: string, size: number` | Stores protected metadata, returns image ID and schedules orphan expiry. |
| [`studentPhotos.resolvePhoto`](../packages/backend/convex/studentPhotos.ts) | query | `studentId: string` | Returns permitted storage ID and MIME or null after applying viewer and attachment checks. |
| [`studentPhotos.legacyPhotoBatch`](../packages/backend/convex/studentPhotos.ts) | query | `cursor: string \| null` | Loads a page of legacy photo references for migration. |
| [`studentPhotos.finalizeLegacyPhoto`](../packages/backend/convex/studentPhotos.ts) | mutation | `studentId: Id<students>, sourceId: Id<images>, newStorageId?: Id<_storage>` | Applies the protected association with reference checks and handles legacy storage cleanup. |
| [`studentPhotos.migrateLegacyPhotos`](../packages/backend/convex/studentPhotos.ts) | action | `cursor?: string` | Runs one migration page and reports cursor and unresolved items for operator review. |
| [`studentPlans.initializeExistingPlans`](../packages/backend/convex/studentPlans.ts) | mutation | `{}` | Persists missing default plans and returns updated count. |
| [`teams.recoverUnlinkedTeam`](../packages/backend/convex/teams.ts) | mutation | `teamId: Id<teams>, gymId: Id<gyms>` | Restores verified team ownership and optionally affiliation without overwriting known ownership. |
