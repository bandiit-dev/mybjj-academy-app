# Architecture

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

## System overview

```mermaid
flowchart LR
  Visitor --> Landing["Next.js landing"]
  Landing --> Portal["Next.js portal"]
  Landing -->|"With consent"| GTM["GTM → GA4"]
  Device["Expo / React Native"] --> Clerk
  Portal --> Clerk
  Portal -->|"Convex client and JWT"| Convex
  Device -->|"Convex client and JWT"| Convex
  Convex --> DB[("Convex database")]
  Convex --> Storage["Convex file storage"]
  Convex -->|"Checkout and billing lookups"| Stripe
  Stripe -->|"Signed webhooks"| Convex
  Convex -->|"Verified account lookup and invitations"| Clerk
  Convex -->|"Reminder and account deletion email"| Resend
```

The pnpm workspace contains the three apps, the Convex backend, shared TypeScript and ESLint presets, and a small shared types package. Turbo orchestrates local scripts. Convex owns the database, indexes, scheduled jobs, file storage and application authorization.

| Area | Versions at the analyzed lockfile |
| --- | --- |
| Workspace | pnpm 9.12.0, Turbo 2.9.6, TypeScript 5.9.3 |
| Web apps | Next.js 15.5.29 App Router and React 18.3.1. Admin uses Clerk Next.js 6.39.10 and React Toastify 11.2.0. Landing uses Tailwind CSS 4.3.5, ESLint and Prettier. |
| Mobile | Expo 54.0.38, Expo Router 6.0.24, React 19.1.4, React Native 0.81.6 and Clerk Expo 3.7.8. Expo modules handle fonts, secure storage, camera/library selection, image processing and the splash screen. |
| Backend | Convex 1.35.1 and Resend 4.8.0 SDK. Clerk and Stripe provider calls use HTTPS. |

[Workspace lockfile](../pnpm-lock.yaml) · [Turbo tasks](../turbo.json)

## Frontend boundaries

- **Landing.** File-based pages render marketing and legal screen components built from atoms, molecules and organisms. Tailwind 4 and Google Sans Flex define the public presentation. Its CTAs link to the portal with an optional plan selection. Consent controls loading Google Tag Manager. [Routes](../apps/landing/app) · [Components](../apps/landing/src/components)
- **Portal.** Next.js handles routing, Clerk middleware, response headers and the photo proxy. Client components subscribe to typed Convex queries and invoke mutations and actions. Server-side middleware authenticates deep links and injects a CSP nonce. A client access gate selects onboarding, subscription, admin, staff or student views. [Routes](../apps/admin/app) · [Provider and access gate](../apps/admin/src/providers/convex-client-provider.tsx)
- **Mobile.** Expo Router separates login from secured routes and exposes role-aware tabs. A guarded tab group includes the faculty directory and tuition for administrators, while retaining their existing paths. React Native screens use Convex directly and share its generated types. Convex hooks own server state. React state handles local forms, selections, errors and pending interactions. SecureStore-backed Clerk token caching persists authentication. [Router](../apps/mobile/src/app) · [Profile gate](../apps/mobile/src/lib/session.tsx)

## Authentication and data flow

1. Clerk authenticates the user through the embedded portal UI or the native mobile sign-in screen. Mobile uses Clerk's sign-in hooks for email, password and email-code steps and opens Clerk AuthView for account creation and additional access methods. Convex validates RS256 JWTs against the configured issuer and audience `convex`. Clients can use the Clerk session token with that audience or request the legacy `convex` template.
2. The account resolver uses verified Clerk email to link eligible pending profiles. Provisioning checks for an existing verified Clerk account before creating an invitation. The server derives the invitation origin from `APP_URL`.
3. The backend resolves the active academy and profile from memberships and a persisted selection. A role in one academy grants access only within the selected academy. A guardian selection also carries the selected student ID for actions that require it.
4. Server-side role, relationship and paid-academy checks gate domain functions. The client combines Convex auth and onboarding status to render the correct view. On mobile, the session ID and token mode key the Convex provider scope so a change from the sign-in token template to the session token refreshes that scope. On sign-in with multiple profiles and a linked dependent, the mobile gate waits for the selected academy and student to be reflected in the reactive onboarding status before it mounts the secure routes.
5. Photo moderation scopes reports to the academy that owns the image. Academy access checks enforce moderation blocks at the selected membership. Account deletion requests use the verified Clerk account and reach the separate platform privacy workspace.
6. Convex transactions handle database writes and coupled events. Actions handle external I/O, including provider calls and image storage, and invoke internal queries or mutations for scoped reads and writes.

[JWT provider](../packages/backend/convex/auth.config.ts) · [Principal and authorization](../packages/backend/convex/lib/auth.ts) · [Account resolution](../packages/backend/convex/onboarding.ts) · [Native root](../apps/mobile/src/app/_layout.tsx)

## Data and integration boundaries

Recurring classes and their dated sessions are separate. Enrollment intent, staff attendance, session notes and photos have distinct records. Tuition, tuition audit events and Stripe platform billing are separate datasets. Convex uses indexed references as well as legacy arrays of IDs. Application code enforces cross-record tenant integrity and semantic constraints. The [data model](DATA_MODEL.md) describes these connections and the [business rules](BUSINESS_RULES.md) specify the access and lifecycle policies.

- Stripe Checkout and the customer portal handle billing for the academy. Signed webhooks trigger a server-side subscription and invoice check, with event deduplication and checkout locking in Convex.
- Resend sends scheduled tuition reminders. Convex stores delivery attempts and retries. Clerk handles authentication and invitation communications.
- Protected student photo bytes go through an authenticated Next.js and Convex path on web, or an authorized Convex action on mobile. Class photos are also read through an authorized Convex action. Public branding media use a separate upload and URL flow.
- Analytics lives on the public landing page after consent. The events capture site activity and link clicks.

## Security and operational boundaries

Convex is the authorization boundary. UI route gates are navigation aids. Field projections reduce data exposed to each role. Invitation and photo paths have per-user and per-academy quotas. Signed Stripe payloads and CSP reports have body size limits. Photos have content validation and lifecycle controls. The admin portal uses an enforced nonce-based CSP and noindex headers. The landing uses a static-compatible enforced policy. Runtime settings and production rollout state belong to the provider environments. See [deployment](DEPLOYMENT.md) for configuration, jobs and log checks.
