# Business rules

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

## Identity and academy access

- Clerk identity is required for operational data. Convex verifies issuer and audience and resolves the role in the selected academy. A persisted choice is validated against the current memberships. The primary choice favors admin access, then non-dependent profiles. When choosing a default between admin academies, the resolver can prefer one with paid access.
- Administrators manage academy, units, assignments, tuition and academy privacy. Teachers can access their authorized class/session scope, own history and authorized student information. Student data and actions are limited to the current selected profile. Administrators or authorized staff receive field projections appropriate to the operation.
- Existing verified Clerk accounts can be reused across multiple academies. Invitations are sent to normalized emails and return to the server-configured portal origin. Saving dependent access verifies the guardian linkage. Revocation removes that dependent's Clerk association. Attendance actions carry a selected student check to reject stale dependent context.
- A student can be registered without authentication. A login invitation requires an email. Date of birth is optional. Belt and degree edits use supported belt keys and a degree from 0 to 7. An explicitly inactive student plan disables that student profile. Tuition in arrears does not toggle activation. Academy platform entitlement is checked separately for teachers, students and admins. Student/teacher access errors do not turn them into billing owners.
- Team affiliation may be free text. Legacy team reads and mutations stay tenant-scoped. The first owned team may establish an affiliation where one is absent. Unit, teacher and class assignments must belong to the relevant academy.

[Auth and memberships](../packages/backend/convex/lib/auth.ts) · [Provisioning](../packages/backend/convex/provisioning.ts) · [Students](../packages/backend/convex/students.ts) · [Teams](../packages/backend/convex/teams.ts)

A native session with multiple accessible profiles that include a dependent opens the profile chooser. Convex resolves the exact academy and student selection before the app enters the selected view.

## Academy subscription

- The platform bills the academy per month in BRL. Trial is one-time, seven days, without a card and with a 25 active student limit. Starter is R$39,90 and limited to 50 active students. Full is R$99,90 with no active-student limit.
- New active registrations, reactivations and active additions to a capped academy check capacity. Existing active records remain intact when a limit applies. Entitlement belongs to the academy and Checkout/customer portal access belongs to the billing owner.
- Onboarding attaches a valid billing account to the new academy. A Checkout success URL alone cannot grant access. Stripe price, subscription and invoice data are verified server-side. Accepted active or retrying past-due accounts require an unexpired paid-through timestamp. Trials require an unexpired trial end and a recognized price. A trial without a payment method is set to cancel when it expires. End-of-period cancellation preserves the remaining paid time.
- Promotion codes are resolved against eligible Stripe codes. The trial flow can reserve a code for later use. Stripe enforces remaining discount restrictions at checkout. Webhook events are deduplicated and verified snapshots protect against out-of-order changes. Checkout is locked per account while being created and compatible sessions can be reused.

[Entitlements and pricing](../packages/backend/convex/lib/portalBilling.ts) · [Stripe actions](../packages/backend/convex/stripe.ts) · [Billing state](../packages/backend/convex/billing.ts)

## Tuition, payments and reminders

- Student plans are Mensal, Semestral or Anual, advancing in 1-, 6- or 12-month periods from the start date. End-of-month dates are clamped. Dates are calendar days under the application's Brasília UTC−03 convention. A legacy missing plan defaults to active Mensal from the first day of the current Brasília month.
- The student's price override takes precedence over the unit amount for the plan. Amounts are nonnegative integer BRL cents. The academy can set an integer monthly due day from 1 to 31, clamped to short months and never earlier than the first plan start for that period. A qualifying unpaid monthly period becomes overdue after the due date.
- Only academy admins read the full tuition ledger and change payment or activation. Payment activity retains the exact plan type and period, with any saved amount, payment date and notes. A known payment date must be valid and no later than today. Correcting or reversing records requires a reason and the expected record revision. Before/after snapshots and the actor are written with the payment. The payment ledger is manual, and changing the plan preserves payment history.
- The financial view groups payments by unit and status, and shows amounts received in the current month and currently open/overdue. Saved payment amounts and configured plan amounts serve different purposes. Cases without a known fee can have a status without contributing a known value.
- Enabled academies with a due day can send an unpaid Mensal reminder three days in advance. The recipient is the guardian email when linked, otherwise the student's valid email. The backend rechecks eligibility and payment before sending, deduplicates per student/academy/month and retries up to three attempts. Resend settings must be present.

[Period rules](../packages/backend/convex/lib/studentPlans.ts) · [Payment operations](../packages/backend/convex/studentPlans.ts) · [Reminder eligibility](../packages/backend/convex/monthlyReminders.ts)

## Classes and attendance

Native staff summaries use the same academy and assignment checks as session records. The next-class tile omits cancelled or moved-from slots and uses the actual teacher assignment on an altered session. Monthly history counts verified presences separately from confirmations still awaiting review.

- A weekly template stores GI or NO-GI, level, teacher and unit, weekdays, start and duration. Dated occurrences carry schedule and staff snapshots. Cancelling, moving or assigning a substitute affects only a future occurrence. A substitute must belong to the academy. Stale changes and duplicate occurrence dates are rejected.
- The student schedule combines recurring templates with recorded occurrences and adjustments. The student portal confirms eligible sessions dated today or earlier. The lower-level enrollment mutation also supports non-cancelled future sessions in scope. A student confirmation produces a Confirmed enrollment, while cancellation keeps history as Cancelled. Staff attendance is separate. A staff Present/Absent record determines the official result and restricts self-service changes. Cancelled sessions are excluded from attendance.
- Admins or authorized assigned teachers open the session history. Staff can register a past or already-started occurrence under the date and scope checks, select the lead teacher, add an academy student to the roster and correct attendance. Saving the session notes requires an eligible lead teacher and caps notes at 3,000 characters.
- Monthly presence metrics count staff-verified Present and pending student confirmations separately. Staff marks override student confirmations and Absent is excluded. The distinct student count counts verified attendees. The most-attended class and modality ranking use verified turnout from started sessions. The teaching summary uses completed work attributed to a lead teacher and a month's range. The roster and student history distinguish self-confirmation from staff validation.

[Class templates](../packages/backend/convex/classes.ts) · [Session management](../packages/backend/convex/classSessions.ts) · [Enrollment](../packages/backend/convex/enrollments.ts) · [Student schedule](../packages/backend/convex/studentPortal.ts) · [Attendance](../packages/backend/convex/attendance.ts)

## Graduation

- The platform derives the next belt and a minimum-date reference using the code's IBJJF mapping, age by birth year, the recorded belt start date and the supported transition from black to red-and-black. It can surface missing dates, no minimum for a transition and ready or remaining time. The estimate does not verify federation registration, exceptions or black-belt activity requirements. The code uses January 1 of the minimum-age year and the belt start plus the applicable minimum months, selecting the later date. The Coral category requires manual review and Red is final.
- Staff consult attendance and graduation history when deciding whether to award a degree. There is no countdown to the next degree. Rank date edits are admin-only. Degree operations check academy access, rank bounds and chronology. Students can see current-belt history in the selected profile.

[IBJJF reference implementation](../packages/backend/convex/lib/ibjjfGraduation.ts) · [Graduation operations](../packages/backend/convex/graduations.ts)

## Photos and privacy

- Student and branding uploads accept JPEG or PNG up to 2 MiB, with content signatures checked. Group photos use JPEG under the same size limit. Student images are linked to an authorized academy. Unattached student uploads expire after 24 hours. Class photos are restricted to authorized staff, can be replaced or removed and become unavailable after 180 days. The cleanup job deletes expired photos with indexed upload timestamps and preserves session and attendance history. Photo removal is audited by reason.
- Invitation confirmation limits are 60 per user and 120 per academy per clock hour. Photo upload limits are 60 per user and 240 per academy per clock hour.
- Teacher group photos require admin approval. A report hides the specific photo until an admin reviews it. Removal checks the current photo version. Blocking an uploader applies to the selected academy and can be reversed by an academy admin.
- A signed-in account holder can request deletion from the app independently of a student or academy selection. One open case is retained per Clerk identity. Operators process applicable deletions and record any data that must be retained.
- Privacy case scope is selected academy or platform workspace. Cases track verification, assignee, status, outcome and an event history. Access requests default to a 15-day deadline and reject later dates under the product rule. Updates validate a version and state transition, and completion generally follows verification and review. Retention policy changes create drafts that can be approved in scope. A reminder cleanup preview computes eligible records under its rule. See [deployment](DEPLOYMENT.md) for implemented cleanup jobs.

[Privacy operations](../packages/backend/convex/privacy.ts) · [Photo operations](../packages/backend/convex/studentPhotos.ts) · [Image validation](../packages/backend/convex/lib/imageValidation.ts) · [Quotas](../packages/backend/convex/lib/academyLimits.ts)
