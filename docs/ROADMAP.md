# Roadmap and recommendations

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

## Current direction

The latest repository work establishes the native mobile app while keeping the web portal for platform subscription management and privacy case processing. The native app supports requesting account deletion and moderating private photos. Security changes add tenant scoping and reduce response fields, protect media, bound selected operations and add payment history. These describe repository direction. No dated plan or approval record for future work was found.

## Short-term priorities

- **Recommendation.** Verify login, role switching, family selection, payments, photos and session workflows on real iOS and Android devices. Compare native behavior with the portal for shared workflows and document deliberate differences.
- **Recommendation.** Add real lint scripts where they currently print placeholders and put actionable build, test and typecheck steps in CI. Cover authorization with synthetic multi-academy tests for both server and client entry points.
- **Recommendation.** Verify production Clerk/Convex/Stripe configuration, analytics publication and the status of required backfills. Record a restore drill and notification owners.

## Medium-term priorities

- **Recommendation.** Profile collection scans and client-side aggregation, especially active student capacity, administrative lists and financial summaries. Reuse indexed tenant access and cursor pagination where appropriate.
- **Recommendation.** Audit the responsive portal tables and native accessibility. Prioritize keyboard navigation, focus restoration, screen-reader output, text scaling and roster selection on narrow screens.
- **Recommendation.** Define explicit retention and export procedures for each privacy category. Evaluate automated execution after sign-off and measurements from the existing dry-run flow.

## Long-term opportunities

- **Proposal discussed.** Automatic PIX collection and reconciliation of student tuition. Evaluate provider onboarding, academy settlement, pricing, refunds and reconciliation against the manual ledger before choosing a model.
- **Proposal discussed.** Wellhub/TotalPass integration. Validate academy demand, partner eligibility, unit and attendee identity mappings and what check-in or inventory data is supported before selecting scope.
- **Proposal discussed.** WhatsApp reminders. Verify provider cost, opt-in, message templates and guardian routing. Existing reminder scheduling currently sends email.
- **Proposal discussed.** Attendance from group photos. Photo capture and access are implemented. Recognition would require a separate decision on biometric data use, consent, accuracy, operational policy and data minimization.

## Technical debt and verification backlog

- Web/native presentation duplicates some formatting and workflow orchestration. Shared Convex rules and generated DTOs are the baseline for reducing drift.
- Legacy records include graduation configuration, team affiliation and transitional reads. Verify existing deployment data before removing compatibility paths.
- The documentation audit relied on source and Git history. Provider release state, production data and real device matrix require verification.
