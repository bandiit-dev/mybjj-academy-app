# Admin Portal (`apps/admin`)

Responsive Next.js App Router portal for academy staff, students and guardians. Clerk authenticates users and Convex resolves academy, role, profile and entitlement. See the [view inventory](../../docs/APPLICATION_VIEWS.md#web-portal) and [configuration guide](../../docs/DEVELOPMENT.md#environment-variables).

## Run

1. Copy `.env.example` to `.env.local`.
2. Fill `NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`.
3. Run `pnpm dev:admin` from repository root.

## Authentication URLs

The public `/` route shows the branded, embedded login when signed out and the
admin dashboard after Clerk and Convex authentication and academy access checks
complete. The embedded sign-in/sign-up flow uses hash routing, so it does not need
a dedicated `/sign-in` page. Middleware explicitly redirects unauthenticated
protected-page requests to `/` on the same origin. `/sign-in` and `/sign-up`
bookmarks redirect to `/` while preserving invitation query parameters. Logout
and newly created invitations also return to `/`.

The provider and middleware set both Clerk sign-in and sign-up URLs to `/`.
The matching environment defaults are listed in `.env.example`. Existing team,
student, teacher and academy role checks remain enforced by the access gate and
Convex backend.

To run routing regression tests, start a local app with
`pnpm --filter @mybjj/admin exec next dev --port 3010`, then run
`pnpm --filter @mybjj/admin test:auth`. `AUTH_TEST_BASE_URL` can select another
local port. These tests do not create accounts or send invitations.

## Subscription access

After authentication, unpaid academy admins and new owners go to `/assinatura`.
Stripe confirms entitlement before the backend grants access. New owners then complete academy setup. `/academia` includes
plan price, paid period, renewal/cancellation details and subscription management.

See [backend subscription setup](../../packages/backend/README.md#portal-subscription-stripe)
for Stripe product, customer portal, webhook and Convex environment configuration.
No additional Stripe environment variables are needed in Vercel.
