# Feature inventory

Last updated **2026-12-09** · implementation reviewed at `12d8f6dde080d744a8e9898d8aaf5fbdfa890e41` with the mobile sign-in redesign.

**Implemented** means reachable product code with backend support where relevant. **Partially implemented** means some of the described capability is reachable. **Planned** records a proposal with no current implementation or release commitment. **Deprecated** describes withdrawn product behavior or compatibility-only code.

## Product coverage

| Feature | Status | Audience and purpose | Surface and dependencies | Limits |
| --- | --- | --- | --- | --- |
| Marketing, plans and FAQ | Implemented | Visitors can compare plans, browse features by role and contact the team. | Landing `/` uses role tabs, plans, FAQ and contact CTAs. | Contact links open external channels. |
| Legal pages and search metadata | Implemented | Visitors and search engines can find public policies and site metadata. | Landing privacy and terms, sitemap, robots, canonical metadata and social card. | Provider indexing and legal review are external. |
| Analytics consent and events | Implemented | Visitors choose analytics consent. Operators can measure landing interactions. | Landing cookie banner and GTM container, GA4. | Signups and billing conversions are outside the landing events. |
| Native role-based views | Implemented | Teachers see monthly totals, their next class and session history. Students see their belt, weekly attendance and tuition in dedicated native views. Admins can review monthly dashboards and tuition, manage students, teachers and units, and edit academy settings. Staff can manage class rosters and photos. Guardians with multiple profiles choose whom to view at sign-in. | Expo Router and Convex. | Subscription management and privacy actions are web-only. |
| Sign-in, invitations and account linking | Implemented | All account holders use Clerk. Admins invite staff or students and reuse eligible existing accounts. | Portal `/`, mobile email-first `/entrar`, Convex onboarding and provisioning. The mobile form supports access recovery by email. | Requires Clerk environment and verified identity. Mobile delegates account creation and additional access methods to Clerk's native view. |
| Initial academy setup | Implemented | Billing owner creates the tenant after access is verified. | Web `/assinatura` → `/onboarding`. The mobile gate supports setup with active billing. | Trial and paid checkout are web actions. |
| Academy and profile switching | Implemented | Multi-role users and families select a linked academy or dependent. | Web sidebar, native account and session gate. | Only existing allowed profiles. Disabled students cannot use the student portal. |
| Academy settings and units | Implemented | Admins manage contact details, affiliation label, location, branding and tuition configuration. | Web `/academia`, `/unidades` and forms, plus native Academy and Units. | The old team directory is withdrawn. |
| Student administration | Implemented | Admins register, find, edit and activate students, with dedicated controls for photos, graduation and tuition. | Web `/alunos` routes and native Students, backed by Convex students and media. | Accounts are optional, except invitations require a valid login email. |
| Family access | Implemented | Admins link or revoke guardians. Guardians can act for the selected dependent. | Student editor, profile switcher and selected student confirmation. | Each dependent is a student record. There is no standalone family billing account. |
| Teacher administration | Implemented | Admins invite and edit staff, rank, roles, units and assignments. | Web `/professores` routes and native Teachers. | Capability depends on resolved academy and admin access. |
| Recurring classes and occurrence changes | Implemented | Admins manage weekly classes. Authorized staff can adjust future occurrences. | Web `/aulas` routes and native Classes and Programação. | Overrides preserve the weekly template. |
| Student schedule and declared attendance | Implemented | Students/guardians view their week and schedule, confirm or withdraw attendance. | Web `/aluno`, `/aluno/aulas`, plus native overview and Aulas tab. | Staff-validated attendance has separate precedence. |
| Staff session history and rosters | Implemented | Authorized staff select occurrences, register dates, add/correct attendance and save teacher and notes. | Web class detail and roster picker, plus native class history and session detail. | Staff scope, date rules and roster validation apply. |
| Private media | Implemented | Staff manage student and class photos, and authorized viewers can enlarge them. | Web photo proxy or Convex action and native camera/library. | JPG/PNG with size limits. Class photos expire after 180 days. |
| Student attendance and teacher metrics | Implemented | Staff review permitted attendance histories and teaching summaries. Admin sees operational totals. | Web dashboard, teacher and student detail, plus native equivalents. | Enrollment metrics and staff-validated records have different definitions. |
| Graduation and rank history | Implemented | Staff consult next-belt estimates, rank dates and recorded changes. Students see current-belt history. | Dashboard, student details and profile in web/native. | The estimate uses available birth and belt dates. Degrees are awarded by staff. |
| Tuition and audit trail | Implemented | Admins set prices, see payment status and record, correct or reverse manual payments. | Web and native `/mensalidades` and student details. | No collection, provider settlement or automatic PIX reconciliation. Audit covers writes made after introduction. |
| Tuition reminder email | Implemented | Opted-in academies remind students/guardians about qualifying unpaid monthly periods. | Academy setting, Convex jobs and Resend. | Requires sender setup and a valid due date and recipient. No WhatsApp workflow. |
| Academy subscription | Implemented | Owners start a trial, pay, use a promotion code and manage renewal/cancellation. Staff share academy entitlement. | Web `/assinatura`, plan tile, Stripe. Native shows status and a web handoff. | Only billing owner manages Checkout/customer portal. |
| Privacy request and retention workspace | Partially implemented | Academy admins and authorized platform operators log cases, decisions, rules and dry-run candidates. | Web `/privacidade` and Convex privacy. | Case workflow is implemented. General deletion automation and native case actions are outside current scope. |
| Custom graduation rules and team directory | Deprecated | The retained table and backend operations support stored data. | `graduationRules`, `teams` and web redirect from `/equipe`. | Current UI shows next-belt reference and free-text team affiliation. |
| Automatic PIX, aggregator check-in and photo recognition | Planned | Possible future improvements to payment collection and attendance. | No product code in scope. | Proposals discussed for evaluation. See roadmap for readiness and approval status. |

## Source cross-reference

Use the [view inventory](APPLICATION_VIEWS.md) for role, form, filtering and source paths, the [API reference](API_REFERENCE.md) for Convex modules and the [business rules](BUSINESS_RULES.md) for row-level restrictions, eligibility and time calculations.
