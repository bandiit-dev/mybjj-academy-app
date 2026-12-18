# My BJJ Academy AI context

Generated **2026-12-18**, workspace HEAD `323c482899caf45963dc89f2548402c99b05789f`.

Generated from the repository documentation. The source documents distinguish inspected implementation from recommendations and provider settings that require verification. Coverage labels describe the analyzed source code. This export contains no runtime configuration values or customer records.

## My BJJ Academy product context

### Product and audience

My BJJ Academy is a Brazilian Portuguese management platform for Brazilian jiu-jitsu academies. It helps owners and managers organize students, collect attendance and keep a record of tuition and promotions. Teachers can manage their classes and track students' participation. Students and parents can see schedules, confirm participation and check their own or a dependent's information.

The platform centralizes work that often lives in spreadsheets, paper rosters and messaging threads. Its main value is connecting the academy schedule to dated class records, attendance, belt history and student tuition in one account.

### Business model and roles

An academy owner can start a seven-day card-free trial with up to 25 active students. The portal code defines Starter at R$39,90 per month for up to 50 active students and Full at R$99,90 per month with unlimited active students. Stripe processes the academy's subscription. Student tuition is a separate ledger where academy administrators record payments. Each unit can define its own prices and a student can have a custom price.

| Role | Typical access |
| --- | --- |
| Visitor | Marketing site, pricing, FAQ, legal notices and links to sign in or get in touch. |
| Academy administrator | Academy, locations, staff, students, tuition, privacy workspace and operational reporting. The billing owner can manage the platform subscription on the web. |
| Teacher | Assigned classes, authorized attendance and session records, own teaching history and permitted student progress information and degree actions. |
| Student | Schedule, attendance confirmation or withdrawal, profile, own tuition and current-belt history. |
| Parent or guardian | Student view for each linked dependent. An account can also have its own student or staff access and switch profiles. |
| Platform privacy operator | Separate web privacy workspace granted through a server-side allowlist. |

### Core journeys

1. An owner chooses a plan on the marketing site, signs in or creates an account, completes Stripe Checkout and sets up the academy. The owner adds units and assigns staff and students.
2. An administrator creates a student record, optionally invites a login, or links a dependent to a guardian account. The recipient signs in and selects an available profile when there is more than one.
3. A student opens the schedule, selects a class occurrence and confirms or withdraws attendance. A teacher opens the dated class record, validates the roster and can save notes and a group photo.
4. An administrator configures tuition prices and due dates, records payments and checks open or overdue balances. The academy can opt in to emailed monthly reminders.
5. Staff view an IBJJF-based next-belt estimate from age and the recorded belt start date, consult attendance and record promotions. The student sees current-belt history.

### Current state and limitations

The repository includes a public marketing site, a responsive web portal and a native iOS/Android app. The web and native clients use Convex for operational data and Clerk for identity. The site and portal use Next.js. The mobile app uses Expo and React Native. Resend sends tuition reminder emails. GA4 through Google Tag Manager measures opted-in landing interactions. The web hosting configuration targets Vercel.

The web portal manages platform subscriptions and processes privacy cases. The native app lets account holders request deletion and academy admins moderate private photos. The App Version designs cover native launch, all role-based home views, family selection, classes and attendance, staff and academy management, student details and tuition. Native release and physical device coverage require verification. Tuition entry is manual. No PIX reconciliation, Wellhub or TotalPass integration, WhatsApp reminders or face recognition workflow was found in the analyzed code. Production configuration, availability and adoption require verification separately from repository behavior.

### Terminology

| Term | Meaning |
| --- | --- |
| Academia | Tenant, represented in storage by a gym. |
| Unidade | A physical academy location. |
| Aula | A recurring class template or, in context, its occurrence on a specific day. |
| Presença confirmada | Participation declared by a student or guardian. Staff have a separate attendance record. |
| Mensalidade | Tuition owed by a student to the academy. |
| Assinatura | Subscription owed by the academy to My BJJ Academy. |
| Faixa and grau | Belt rank and stripe or degree within a belt. |
| Responsável | A guardian whose account can access one or more dependent profiles. |

## Architecture

### System overview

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

### Frontend boundaries

- **Landing.** File-based pages render marketing and legal screen components built from atoms, molecules and organisms. Tailwind 4 and Google Sans Flex define the public presentation. Its CTAs link to the portal with an optional plan selection. Consent controls loading Google Tag Manager. Routes · Components
- **Portal.** Next.js handles routing, Clerk middleware, response headers and the photo proxy. Client components subscribe to typed Convex queries and invoke mutations and actions. Server-side middleware authenticates deep links and injects a CSP nonce. A client access gate selects onboarding, subscription, admin, staff or student views. Routes · Provider and access gate
- **Mobile.** Expo Router separates login from secured routes and exposes role-aware tabs. A guarded tab group includes the faculty directory and tuition for administrators, while retaining their existing paths. React Native screens use Convex directly and share its generated types. Convex hooks own server state. React state handles local forms, selections, errors and pending interactions. SecureStore-backed Clerk token caching persists authentication. Router · Profile gate

### Authentication and data flow

1. Clerk authenticates the user through the embedded portal UI or the native mobile sign-in screen. Mobile uses Clerk's sign-in hooks for email, password and email-code steps and opens Clerk AuthView for account creation and additional access methods. Convex validates RS256 JWTs against the configured issuer and audience `convex`. Clients can use the Clerk session token with that audience or request the legacy `convex` template.
2. The account resolver uses verified Clerk email to link eligible pending profiles. Provisioning checks for an existing verified Clerk account before creating an invitation. The server derives the invitation origin from `APP_URL`.
3. The backend resolves the active academy and profile from memberships and a persisted selection. A role in one academy grants access only within the selected academy. A guardian selection also carries the selected student ID for actions that require it.
4. Server-side role, relationship and paid-academy checks gate domain functions. The client combines Convex auth and onboarding status to render the correct view. On mobile, the session ID and token mode key the Convex provider scope so a change from the sign-in token template to the session token refreshes that scope. On sign-in with multiple profiles and a linked dependent, the mobile gate waits for the selected academy and student to be reflected in the reactive onboarding status before it mounts the secure routes.
5. Photo moderation scopes reports to the academy that owns the image. Academy access checks enforce moderation blocks at the selected membership. Account deletion requests use the verified Clerk account and reach the separate platform privacy workspace.
6. Convex transactions handle database writes and coupled events. Actions handle external I/O, including provider calls and image storage, and invoke internal queries or mutations for scoped reads and writes.

### Data and integration boundaries

Recurring classes and their dated sessions are separate. Enrollment intent, staff attendance, session notes and photos have distinct records. Tuition, tuition audit events and Stripe platform billing are separate datasets. Convex uses indexed references as well as legacy arrays of IDs. Application code enforces cross-record tenant integrity and semantic constraints. The data model describes these connections and the business rules specify the access and lifecycle policies.

- Stripe Checkout and the customer portal handle billing for the academy. Signed webhooks trigger a server-side subscription and invoice check, with event deduplication and checkout locking in Convex.
- Resend sends scheduled tuition reminders. Convex stores delivery attempts and retries. Clerk handles authentication and invitation communications.
- Protected student photo bytes go through an authenticated Next.js and Convex path on web, or an authorized Convex action on mobile. Class photos are also read through an authorized Convex action. Public branding media use a separate upload and URL flow.
- Analytics lives on the public landing page after consent. The events capture site activity and link clicks.

### Security and operational boundaries

Convex is the authorization boundary. UI route gates are navigation aids. Field projections reduce data exposed to each role. Invitation and photo paths have per-user and per-academy quotas. Signed Stripe payloads and CSP reports have body size limits. Photos have content validation and lifecycle controls. The admin portal uses an enforced nonce-based CSP and noindex headers. The landing uses a static-compatible enforced policy. Runtime settings and production rollout state belong to the provider environments. See deployment for configuration, jobs and log checks.

## Feature inventory

### Product coverage

| Feature | Status | Audience and purpose | Surface and dependencies | Limits |
| --- | --- | --- | --- | --- |
| Marketing, plans and FAQ | Implemented | Visitors can compare plans, browse features by role and contact the team. | Landing `/` uses role tabs, plans, FAQ and contact CTAs. | Contact links open external channels. |
| Legal pages and search metadata | Implemented | Visitors and search engines can find public policies and site metadata. | Landing privacy and terms, sitemap, robots, canonical metadata and social card. | Provider indexing and legal review are external. |
| Analytics consent and events | Implemented | Visitors choose analytics consent. Operators can measure landing interactions. | Landing cookie banner and GTM container, GA4. | Signups and billing conversions are outside the landing events. |
| Native role-based views | Implemented | Teachers see monthly totals, their next class and session history. Students see their belt, weekly attendance and tuition in dedicated native views. Admins can review monthly dashboards and tuition, manage students, teachers and units, and edit academy settings. Staff can manage class rosters and photos. Guardians with multiple profiles choose whom to view at sign-in. | Expo Router and Convex. | Subscription management and privacy case processing are performed in the web portal. Account holders initiate deletion in the app. |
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
| Private media | Implemented | Staff manage student and class photos, and authorized viewers can enlarge them. | Web photo proxy or Convex action and native camera/library. | JPG/PNG with size limits. Teacher group-photo uploads and reported photos await admin review. Class photos expire after 180 days. |
| Student attendance and teacher metrics | Implemented | Staff review permitted attendance histories and teaching summaries. Admin sees operational totals. | Web dashboard, teacher and student detail, plus native equivalents. | Enrollment metrics and staff-validated records have different definitions. |
| Graduation and rank history | Implemented | Staff consult next-belt estimates, rank dates and recorded changes. Students see current-belt history. | Dashboard, student details and profile in web/native. | The estimate uses available birth and belt dates. Degrees are awarded by staff. |
| Tuition and audit trail | Implemented | Admins set prices, see payment status and record, correct or reverse manual payments. | Web and native `/mensalidades` and student details. | No collection, provider settlement or automatic PIX reconciliation. Audit covers writes made after introduction. |
| Tuition reminder email | Implemented | Opted-in academies remind students/guardians about qualifying unpaid monthly periods. | Academy setting, Convex jobs and Resend. | Requires sender setup and a valid due date and recipient. No WhatsApp workflow. |
| Academy subscription | Implemented | Owners start a trial, pay, use a promotion code and manage renewal/cancellation. Staff share academy entitlement. | Web `/assinatura`, plan tile, Stripe. Native shows status and a web handoff. | Only billing owner manages Checkout/customer portal. |
| Privacy request and retention workspace | Partially implemented | Academy admins and authorized platform operators log cases, decisions, rules and dry-run candidates. | Web `/privacidade` and Convex privacy. | Signed-in mobile users can request deletion and see their protocol. Platform operators process and document deletion cases, and the app sends receipt and completion emails when configured. |
| Custom graduation rules and team directory | Deprecated | The retained table and backend operations support stored data. | `graduationRules`, `teams` and web redirect from `/equipe`. | Current UI shows next-belt reference and free-text team affiliation. |
| Automatic PIX, aggregator check-in and photo recognition | Planned | Possible future improvements to payment collection and attendance. | No product code in scope. | Proposals discussed for evaluation. See roadmap for readiness and approval status. |

## Design system

### Visual foundations

My BJJ Academy uses a monochrome wordmark, a black or white shell depending on the surface, and a jiu-jitsu pattern in the auth and native launch screens. UI content is in Brazilian Portuguese. Academy logo and primary/secondary HEX values are stored as tenant settings. The built-in palette defines the main portal controls and surfaces.

| Surface | Type and real palette |
| --- | --- |
| Portal | Geist with Arial fallback. Ink `#09090b`, muted `#71717a`, border `#e4e4e7`, paper `#faf9f6`, card `#ffffff`, active sidebar `#27272a`, inactive nav `#a1a1aa`, focus token `--green: #9e9e9e`. The token name is historical. |
| Landing | Google Sans Flex Variable, Arial fallback. White `#ffffff`, black `#000000` and Tailwind grays. The mobile hero uses white copy on `#1c1b1b` and a white CTA that overlaps the top edge of the full-width photo. From `75rem`, the photo fills the hero behind the copy. Hero breakpoints use rem units to match Tailwind's responsive variants. |
| Native | Bundled Geist Regular, Semibold and Bold. Paper `#faf9f6`, ink `#09090b`, muted `#62626c`, border `#e4e4e7`, card `#ffffff`, green `#14532d`, red `#991b1b`. |
| Native App Version screens | Instrument Sans for text and controls, Red Hat Text for headings, Red Hat Mono for dates and numbers, and bundled Figma artwork and Material Symbols Outlined. Paper `#f7f3f2`, borders `#c8c5cb`, text `#1c1b1c`, secondary text `#47464b` and black primary actions. |
| Native sign-in | Red Hat Text Bold for the 24 dp title and Instrument Sans for supporting text and controls. The background runs from `#0e0e0e` through `#141313` to `#2b2a2a`. The 16 dp auth card has an outlined dark field, a light-gray primary button and a divider above the secondary actions. |

The portal uses 14 px navigation, 12 px compact labels and 10 px secondary sidebar text. Most cards use 16–24 px of spacing and rounded borders. The 240 px desktop sidebar uses 24 px vertical and 16 px horizontal padding with 8 px link corners. Web auth cards use a shadow of `0 4px 20px rgba(0, 0, 0, 0.06)` above the background pattern. Native cards use 16 dp padding and corner radius with a 1 dp border and 12 dp inner gaps. Native text uses 26 dp page titles, 16 dp section headings and fields, and 14 dp body copy with 21 dp line height. Native fields and buttons have a 46 dp minimum height and 10 dp radius. Landing sizes flow from Tailwind classes, with larger headings, generous section spacing, rounded CTA links and restrained shadows.

Privacy and moderation reuse native bordered cards, button styles and labeled form fields. Destructive actions show a confirmation dialog.

The redesigned native views share branded safe-area headers, a floating, role-aware tab bar, bordered cards, status badges, native date and time controls and fixed save actions. Student views share a belt graphic with degree markings and use a compact version in staff lists and the admin dashboard. Searchable lists combine a native search field with status, modality or unit filters. Class records use labeled camera controls, attendance buttons and a protected image preview. The launch view uses the Figma wordmark and full-viewport pattern at 30% opacity. App Version primitives · Launch

The native sign-in screen uses the wordmark and mail icon from its Figma frame. The profile picker and branded app headers share the launch wordmark. Unit and role context are available in the account screen. The sign-in content respects safe-area insets and stays scrollable with the keyboard open. The form shows validation and provider feedback inline. Native login · Profile picker

### Components and interaction

| Pattern | Portal | Landing and native |
| --- | --- | --- |
| Navigation | Dark sticky sidebar, breadcrumb and page action header. Drawer on smaller screens. Role-aware links, profile selector where applicable and logout. | Landing header uses section anchors with centered smooth scrolling, portal CTAs and a shared footer. The sticky mobile home header is dark at the top and switches to white with a dark menu icon during scroll. The full-height white drawer spans 90% of the viewport and dims the page behind it. It slides in from the left and exits to the left. The modal drawer keeps focus inside while open and skips the animation when reduced motion is enabled. Native floats the tab bar above scrolling content and uses safe-area clearance so the last item remains reachable. Administrators have five tabs. Teachers and students have three. Details use stack routes. |
| Buttons and forms | Black primary buttons, outlined secondary buttons, semantic labels and focus outlines. Input, select with inset chevron, date/time, textarea, HEX input, photo picker and field messages. | Landing `ActionLink` carries CTA styling. Native uses `Button`, `Field`, `Choose` and `DateField` with native date picker and keyboard handling. |
| Cards and data | Bordered white cards, dashboard tiles, tabular rows, horizontal scrolling for wide tables and compact badges. Use shared pagination where available. Belts use color, stripe variations and text. | Landing uses plan cards and feature cards with hover motion. Native uses compact rows, cards and searchable `FlatList` views. |
| Icons and photos | Local portal SVG assets, wordmark image, fallback initials on student rows, photo enlargement dialogs. | Landing uses component-scoped vectors and design images. Native uses Ionicons, bundled brand images and camera or library selection. |
| Dialogs and feedback | Attendance picker, student date and attendance confirmation, graduation/payment editors and photo dialogs. React Toastify uses its standard appearance at top right. Use inline copy for persistent or field-specific feedback. | Landing FAQ accordion and cookie choice banner. Native uses `Modal` for selections and photos, `Alert` for confirmation and inline `Notice` for errors. |
| Loading, empty, error | Data-dependent loading text, table empty states and validation copy. Missing access has a dedicated state. | Native uses `Pending`, no-result copy and retry or logout on account errors. Landing content renders without waiting for analytics. |

### Responsive and accessibility behavior

The portal uses CSS breakpoints to stack grids, collapse navigation into a drawer and preserve scrolling for tables. Landing layouts switch with Tailwind responsive utilities. Animation and smooth scroll honor reduced-motion preferences through CSS and anchor handling. The native app is portrait-oriented and uses touchable rows, safe-area insets, scrollable forms and platform controls. Existing accessibility measures include web focus indicators, action labels, expandable state, semantic headings and image alternatives. Native primitives mark controls by role and disabled/selected state where supported.

Keyboard and screen-reader coverage for custom dialogs, accessibility text scaling and all touch layouts require verification. Roadmap recommendations

## Application views

### Navigation and access

The public site uses a shared header and footer. The web portal has a public auth/dashboard entry and Clerk-protected deep links. Once authenticated, a Convex gate selects academy setup, billing recovery, a staff dashboard or the student area. Profile switching changes both active academy and role. The native app uses a launch screen, `/entrar`, a protected stack and tabs for home, classes and account. Student and guardian flows share the same student UI scoped to the selected profile.

In the tables, **admin** means academy administrator, **staff** means admin or teacher in the scope of the target operation, and **student** includes a guardian using that student's profile. **Owner** refers to the Stripe billing account owner. Access states are enforced by the underlying Convex operations. The API column uses Convex module names unless it gives a specific operation or HTTP path.

### Landing

| View and route | Access and layout | Content, interactions and states | Source |
| --- | --- | --- | --- |
| Home `/` | Public. Brand header and photo hero, role-based features, plan cards, FAQ, footer. On phones, the photo sits below the intro and the logo and menu stay pinned at the top while scrolling. | Anchors scroll to centered sections without changing URL fragment on normal clicks. The left-side mobile drawer contains section links and sign-in. Dismiss it with the close button, the backdrop, or Escape. Switch feature audience, choose trial/Starter/Full, open FAQ, visit portal or contact links. Cookie banner lets visitors accept/reject analytics. | Home, components |
| Política de Privacidade `/politica-de-privacidade` | Public. Shared header/footer, constrained legal text column. | Privacy disclosure and contact links. Static text. | Privacy policy |
| Termos de Uso `/termos-de-uso` | Public. Shared header/footer, constrained legal text column. | Terms and links. Static text. | Terms |

The landing also publishes `/robots.txt`, `/sitemap.xml` and PNG `/social-preview.png` as resources for search engines and previews. These routes have no interactive UI. Landing routes

### Web portal

The staff shell uses breadcrumbs, a title/action header, sidebar, cards and tables. Wide fields and cards stack at narrow breakpoints. Tables can scroll horizontally and navigation uses a drawer. Data-driven pages show loading, no-results or unavailable-data copy as applicable. Forms disable actions while busy, show inline or toast feedback, and rely on Convex for permission and semantic validation. Student pages use their own profile navigation within the same responsive portal. See design patterns and state feedback.

| View and route | Access | Layout, data, validation and actions | API and source |
| --- | --- | --- | --- |
| Entrar and Visão Geral `/` | Public auth. Admin and teacher dashboard after account resolution. | Branded split layout with sign-in/sign-up that can retain `plano`. Admin dashboard includes totals, students and classes with 10-row pagination, presence activity, popular class/type, teaching counts, belt distribution and upcoming belt changes. Teacher dashboard shows assigned work and history access. Student profile gate routes to `/aluno`. | `onboarding`, `students`, `teachers`, `unities`, `classes`, `enrollments`, `classSessions`, `graduations`. Login · Dashboard |
| Legacy auth `/sign-in/[[...sign-in]]`, `/sign-up*` | Public redirect. | Middleware sends requests to `/` with query data preserved. `/sign-up*` is a matcher without a dedicated page. | Middleware |
| Assinatura `/assinatura` | Authenticated new owner or billing recovery. Stripe actions require a billing owner. | Branded form or current-plan state, optional plan selection/coupon and Checkout/portal links. Return status can show payment confirmation, retry or unavailable payment setup. | `billing.getStatus`, `stripe`. Subscription |
| Onboarding `/onboarding` | Authenticated account with pending linking or eligible owner setup. | Profile identification and academy form with name, CNPJ, contact, date and optional affiliation. Submit to establish access. | `onboarding`. Onboarding |
| Academia `/academia` | Academy admin. | Academy, branding, team name, subscription, units and staff. Configure unit plans in cents via currency fields and open Stripe owner management. | `gyms`, `billing`, `stripe`, `unities`, `teachers`. Academy |
| Editar academia `/academia/editar` | Admin. | Identity, dates, contact, team name, logo, two HEX colors, tuition day and reminder toggle. Validates expected formats and media. Save returns to academy. | `gyms.updateGym`, `images.uploadBase64`. Management forms |
| Unidades `/unidades` | Admin. | Location table and search, academy filter, create or edit actions. | `unities.getAllUnities`, `gyms.getAllGyms`. Units list |
| Unit form `/unidades/nova`, `/unidades/[unityId]/editar` | Admin. | Name, phone, academy and address fields. Validates location ownership and input. Return to list on save. | `unities`. Management forms |
| Alunos `/alunos` | Admin. | Avatar/belt table, search, belt and unit filters, plan and status labels, details and edit links. | `students.getAllStudents`, `unities.getAllUnities`. Student list |
| Student form `/alunos/novo`, `/alunos/[studentId]/editar` | Admin. | Registration, unit, contacts, birth date, belt/degree, photo, optional account/guardian and tuition fields. Invitation requires a valid email. Amount override is optional. | `students`, `provisioning`, `studentPhotos`, `unities`. Management forms |
| Detalhes do Aluno `/alunos/[studentId]` | Staff with access. Billing and editing require admin access. | Profile and guardian, enlarged photo, attendance history, graduation and next-belt reference. Admin pane includes plan activation, payment grid/editor and changes audit. Staff can award a degree where authorized. Dates, amount and corrections are validated. | `students`, `attendance`, `studentPlans`, `graduations`, `GET /api/student-photos/[studentId]`. Student details |
| Mensalidades `/mensalidades` | Admin. | Received/open/overdue value cards, status cards, student table, search, status and unit filters, links into the student ledger. Loads backend result pages before showing full totals. | `studentPlans.getAcademyPaymentUnits`, `getAcademyPaymentPage`. Payments |
| Professores `/professores` | Admin. | Staff directory with search, belt, unit and role filters, details and edit links. | `teachers`, `unities`, `classes`. Teacher list |
| Teacher form `/professores/novo`, `/professores/[teacherId]/editar` | Admin. | Invitation, role/access, name and contact, belt and degree, photo, class types, unit and class assignments. | `teachers`, `provisioning`, `images`. Management forms |
| Teacher details/history `/professores/[teacherId]`, `/professores/meu-historico` | Admin for directory detail and teacher for own history. | Profile, assigned classes, month, teaching counts and duration, links to session records. | `teachers`, `classSessions.getTeacherClassHistory`. Teacher details |
| Aulas `/aulas` | Staff. | Recurring schedule list with filters, title and paper-list link to history, creation/edit available to admin. Teacher sees permitted entries. | `classes.getStaffClasses`. Class list |
| Class form `/aulas/nova`, `/aulas/[classId]/editar` | Admin. | Unit, staff, modality, level, weekdays, time and duration. Entries are subject to same-academy assignments and schedule validation. | `classes`, `teachers`, `unities`. Management forms |
| Class history `/aulas/[classId]` | Staff, scope checked per session. | Dated calendar, recorded/pending markers, out-of-list date registration, occurrence editor, teacher/notes, roster and photo. Roster modal searches academy students and reports present markers. Roster pages show up to 10. Staff can correct status and enlarge/remove/replace group photo. Supports a `sessao` deep link and narrow stacking. | `classSessions`, `students`. Class detail · Calendar · Schedule changes |
| Student home `/aluno` | Student. | Greeting with selected student, week and presence summary, dates and today's classes. Open a date dialog and confirm/cancel an eligible attendance entry. | `studentPortal.getOverview`, `studentPortal.getSchedule`, `studentPortal.confirmClass`, `enrollments.cancelEnrollment`. Student portal |
| Student schedule `/aluno/aulas` | Student. | Date navigation and class list with modality, time, teacher and unit. Presence confirmation and withdrawal on eligible sessions. Shows existing status and empty dates. | `studentPortal`, `enrollments`. Student portal |
| Student profile `/aluno/perfil` | Student. | Personal details, current belt/degree, graduation history and available tuition status. Read-only profile data. | `studentPortal`, `graduations.getMyGraduation`. Student portal |
| Privacidade `/privacidade` | Academy admin or platform privacy operator. | Scoped requests and retention views. Register, filter/select, verify, assign and resolve cases. Draft/approve rules, inspect versions and preview reminder cleanup. Conditional fields and revision checks protect updates. | `privacy`. Privacy page · Requests · Retention |
| Equipe `/equipe` | Authenticated deep link. | Redirects to Academia. | Route |

### Native iOS and Android

Tabs and stack screens are React Native. The floating bottom navigation overlays the scroll area. Administrators see Início, Aulas, Profs, Pagam. and Mais. Teachers and students retain three tabs, with Perfil replacing Mais for the student portal. Files in parentheses organize the routes and are omitted from the user-facing path. Forms generally use shared inline errors, pending state, date controls and searchable choice sheets. Lists show empty states and invoke Convex only for authorized data. Photos can use camera or library with permission prompts. The account gate handles missing configuration, initial authentication, account resolution, inactive student or subscription, and eligible onboarding. Billing recovery opens the web portal in the system browser. The native Academy screen displays the platform subscription. Signed-in users can request deletion from the mobile account screen. Platform privacy operators resolve the request in the web portal. Route files · Session gate · Native login

All 20 visible App Version frames are implemented across launch, teacher and admin home, family selection, class and attendance workflows, academy management, tuition and student views. Hidden frames were excluded. [App Version designs](https://www.figma.com/design/HcXcrjeSpW3YFjjoAr5lnE/My-BJJ-Academy-App?node-id=4385-13)

| View and route | Access | Layout, data and actions | API and source |
| --- | --- | --- | --- |
| Launch and Entrar `/entrar` | Public. | Branded launch and a dark sign-in card with an email-first form. If startup stalls, the launch screen offers Tentar novamente. Sign-in uses a password or email code according to the account, plus email verification when Clerk requires device confirmation. Recuperar acesso emails a code to reset the password or sign in, depending on the available method. Criar conta / academia opens native Clerk sign-up. Invalid fields and failed attempts show inline feedback. | Clerk, `onboarding.resolvePortalAccount`. Launch screen · Login |
| Home `/` | Admin, teacher, student. | Admins see totals, monthly attendance and highlights, recent students, belt transition references, belt distribution and classes taught per teacher. Teachers see monthly teaching totals and the next eligible class today. Students see the current belt and degrees, a tappable weekly strip and attendance actions for the selected date. | `studentPortal`, `enrollments`, `classes`, `classSessions`, `graduations`, `students`, `teachers`, `unities`. Home · Student |
| Aulas `/aulas` | Staff or student. | Staff search by modality, level or time, filter the recurring list by modality or unit, and open class history. The student agenda has date navigation and a filter for real attendance or session states. | `classes.getStaffClasses`, `studentPortal`, `enrollments`. Classes · Student |
| Conta `/conta` | Authenticated. | Academy/profile switching is available from the account screen. Branded headers show the same wordmark as sign-in. The account screen offers sign-out, the privacy policy and authenticated account deletion requests. Student profile shows the protected photo, belt and degree history, tuition price per period, payment status and dates. The staff menu links to admin operations or the teacher’s own history. | `onboarding`, `studentPortal`, `graduations`, `studentPhotos`. Account · Student profile |
| Alunos `/alunos`, details `/aluno/[id]`, editor `/aluno/editar` | Admin for list/edit and authorized staff for detail. | Search and filter students by active status. The student record shows the protected photo, degree actions and history, and verified monthly attendance. Admins also see contact and guardian data, can revoke guardian access, and can record, correct or reverse payments with audit history. Pagamentos shows current and past periods newest first, followed by future periods starting with the nearest. | `students`, `graduations`, `attendance`, `studentPlans`, `provisioning`, `studentPhotos`. Students |
| Class history `/aula/[id]`, editor `/aula/editar`, occurrence `/aula/programacao` | Staff for history and allowed occurrence changes and admin for the template editor. | Browse session badges and attendance counts by month, open or add a dated session, select an upcoming occurrence or another date, and reschedule or cancel it. The recurring class editor has unit, modality, level, native time, duration, weekday and teacher controls. | `classes`, `classSessions`, `teachers`, `unities`. Classes |
| Session `/sessao/[id]` | Authorized staff. | Session status and date, lead teacher, notes, protected photo preview and enlargement, camera/library selection and photo removal. Staff open a searchable bulk attendance picker, mark present or absent and clear staff marks. The save action records notes, teacher and selected photo. | `classSessions`, `students`. Session detail |
| Teachers `/professores`, detail `/professor/[id]`, own history `/professor/historico`, editor `/professor/editar` | Admin directory and editor, plus own or authorized history for staff. | The admin directory opens through Profs or Mais. Search by name or unit, expand a teacher for monthly metrics and a recent session, and open the full history with linked classes and recorded sessions. The editor supports roles, contact, photo and assignments. | `teachers`, `classSessions`, `provisioning`, `classes`, `unities`, `images`. Teachers |
| Units `/unidades`, editor `/unidade/editar` | Admin. | Search by name or address. Unit cards show contact and tuition prices by period. The unit editor supports addresses and prices. | `unities`, `gyms`. Units |
| Academy `/academia` | Admin. | Editable academy details, branding, due day and reminders, with a fixed save action. The subscription panel shows the current plan and status and points to the web portal for subscription and privacy actions. | `gyms`, `billing`, `images`. Academy |
| Tuition `/mensalidades` | Admin. | Available through Pagam. or Mais. Status and unit choices, financial summaries, student list, opens student ledger. | `studentPlans.getAcademyPaymentUnits`, `getAcademyPaymentPage`. Payments |
| Photo moderation `/moderacao` | Academy admin. | Review private photos, approve or remove them, and block or restore the access of a non-admin uploader in this academy. Authorized users report photos from the class record or enlarged student photo. | `photoReports`. Moderation |
| Escolher perfil | Signed-in identity with linked dependents and multiple accessible profiles. | Appears at sign-in for a new session. Personal and dependent profiles are grouped with academy and unit labels. The gate waits for Convex to confirm the chosen profile before opening its portal. | `onboarding.listProfileAccess`, `selectAcademy`. Choose profile |
| Setup in account gate | Eligible owner with verified active subscription. | Academy form and validation. Unpaid owner sees an access notice and a web link. | `onboarding.bootstrapAcademyAdmin`. Onboarding |

For exact DTO shapes and the available endpoints, see the API reference. The feature inventory identifies capabilities that have no interface.

## Data model

### Relationships and tenant boundaries

The Convex schema is in schema.ts. Document IDs are typed by table. `_id` and `_creationTime` are provided by Convex. Many relations are arrays for historical compatibility. The diagram groups core product relationships and omits singleton migration state, quotas and standalone webhook deduplication.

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

### Entity purposes and lifecycle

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

Data minimization and lifecycle controls include expiring unattached student uploads, replacing old photo references, class-photo retention and privacy cleanup preview. Legacy default plans and photo/link migrations are documented in deployment. Nonpayment of student tuition preserves account and ledger records.

### Enumerations and shapes

- **IDs and dates.** `Id<T>` references table `T`. Date-only values generally use `YYYY-MM-DD`, report months use `YYYY-MM`, and timestamps are numeric milliseconds. ISO date/time constraints and monetary cents are checked by handlers.
- **User and ranks.** Stored `userType` is `Normal` or `Admin`. The effective role is resolved as `admin`, `teacher` or `student`. Belt keys and Portuguese labels are listed below. Degree is a validated integer from 0 to 7.
- **Classes.** Modality is `GI` or `NOGI`. Teacher modality also supports `GI_NOGI`. Level is `Beginner` or `Advanced`. Weekdays are English weekday names. Session status is `Scheduled`, `Cancelled` or `Completed`. Enrollment is `Confirmed` or `Cancelled`. Attendance is `Present` or `Absent`.
- **Money.** Plan types are `Mensal`, `Semestral` and `Anual`. `StudentPlan` holds `type`, `startDate`, `isActive` and optional `amountCents`. `UnitPlanPrices` has optional cents in fields named after each plan. `PaymentSnapshot` holds `paid`, optional `paidOn` and `amountCents`, and `notes`. Platform plan is optional `starter` or `full`. Stripe status is stored as a string.
- **Privacy.** Request kind is `access`, `correction` or `deletion`. Status is `received`, `verification`, `review` or `completed`. Outcome is `fulfilled`, `partial` or `declined`. Retention categories are `reminders`, `unlinkedPhotos`, `studentRecords`, `studentPayments`, `portalBilling`, `backups` and `requests`. Disposition is `delete`, `anonymize`, `minimize` or `review`, and rule status is `draft` or `approved`.

## Business rules

### Identity and academy access

- Clerk identity is required for operational data. Convex verifies issuer and audience and resolves the role in the selected academy. A persisted choice is validated against the current memberships. The primary choice favors admin access, then non-dependent profiles. When choosing a default between admin academies, the resolver can prefer one with paid access.
- Administrators manage academy, units, assignments, tuition and academy privacy. Teachers can access their authorized class/session scope, own history and authorized student information. Student data and actions are limited to the current selected profile. Administrators or authorized staff receive field projections appropriate to the operation.
- Existing verified Clerk accounts can be reused across multiple academies. Invitations are sent to normalized emails and return to the server-configured portal origin. Saving dependent access verifies the guardian linkage. Revocation removes that dependent's Clerk association. Attendance actions carry a selected student check to reject stale dependent context.
- A student can be registered without authentication. A login invitation requires an email. Date of birth is optional. Belt and degree edits use supported belt keys and a degree from 0 to 7. An explicitly inactive student plan disables that student profile. Tuition in arrears does not toggle activation. Academy platform entitlement is checked separately for teachers, students and admins. Student/teacher access errors do not turn them into billing owners.
- Team affiliation may be free text. Legacy team reads and mutations stay tenant-scoped. The first owned team may establish an affiliation where one is absent. Unit, teacher and class assignments must belong to the relevant academy.

A native session with multiple accessible profiles that include a dependent opens the profile chooser. Convex resolves the exact academy and student selection before the app enters the selected view.

### Academy subscription

- The platform bills the academy per month in BRL. Trial is one-time, seven days, without a card and with a 25 active student limit. Starter is R$39,90 and limited to 50 active students. Full is R$99,90 with no active-student limit.
- New active registrations, reactivations and active additions to a capped academy check capacity. Existing active records remain intact when a limit applies. Entitlement belongs to the academy and Checkout/customer portal access belongs to the billing owner.
- Onboarding attaches a valid billing account to the new academy. A Checkout success URL alone cannot grant access. Stripe price, subscription and invoice data are verified server-side. Accepted active or retrying past-due accounts require an unexpired paid-through timestamp. Trials require an unexpired trial end and a recognized price. A trial without a payment method is set to cancel when it expires. End-of-period cancellation preserves the remaining paid time.
- Promotion codes are resolved against eligible Stripe codes. The trial flow can reserve a code for later use. Stripe enforces remaining discount restrictions at checkout. Webhook events are deduplicated and verified snapshots protect against out-of-order changes. Checkout is locked per account while being created and compatible sessions can be reused.

### Tuition, payments and reminders

- Student plans are Mensal, Semestral or Anual, advancing in 1-, 6- or 12-month periods from the start date. End-of-month dates are clamped. Dates are calendar days under the application's Brasília UTC−03 convention. A legacy missing plan defaults to active Mensal from the first day of the current Brasília month.
- The student's price override takes precedence over the unit amount for the plan. Amounts are nonnegative integer BRL cents. The academy can set an integer monthly due day from 1 to 31, clamped to short months and never earlier than the first plan start for that period. A qualifying unpaid monthly period becomes overdue after the due date.
- Only academy admins read the full tuition ledger and change payment or activation. Payment activity retains the exact plan type and period, with any saved amount, payment date and notes. A known payment date must be valid and no later than today. Correcting or reversing records requires a reason and the expected record revision. Before/after snapshots and the actor are written with the payment. The payment ledger is manual, and changing the plan preserves payment history.
- The financial view groups payments by unit and status, and shows amounts received in the current month and currently open/overdue. Saved payment amounts and configured plan amounts serve different purposes. Cases without a known fee can have a status without contributing a known value.
- Enabled academies with a due day can send an unpaid Mensal reminder three days in advance. The recipient is the guardian email when linked, otherwise the student's valid email. The backend rechecks eligibility and payment before sending, deduplicates per student/academy/month and retries up to three attempts. Resend settings must be present.

### Classes and attendance

Native staff summaries use the same academy and assignment checks as session records. The next-class tile omits cancelled or moved-from slots and uses the actual teacher assignment on an altered session. Monthly history counts verified presences separately from confirmations still awaiting review.

- A weekly template stores GI or NO-GI, level, teacher and unit, weekdays, start and duration. Dated occurrences carry schedule and staff snapshots. Cancelling, moving or assigning a substitute affects only a future occurrence. A substitute must belong to the academy. Stale changes and duplicate occurrence dates are rejected.
- The student schedule combines recurring templates with recorded occurrences and adjustments. The student portal confirms eligible sessions dated today or earlier. The lower-level enrollment mutation also supports non-cancelled future sessions in scope. A student confirmation produces a Confirmed enrollment, while cancellation keeps history as Cancelled. Staff attendance is separate. A staff Present/Absent record determines the official result and restricts self-service changes. Cancelled sessions are excluded from attendance.
- Admins or authorized assigned teachers open the session history. Staff can register a past or already-started occurrence under the date and scope checks, select the lead teacher, add an academy student to the roster and correct attendance. Saving the session notes requires an eligible lead teacher and caps notes at 3,000 characters.
- Monthly presence metrics count staff-verified Present and pending student confirmations separately. Staff marks override student confirmations and Absent is excluded. The distinct student count counts verified attendees. The most-attended class and modality ranking use verified turnout from started sessions. The teaching summary uses completed work attributed to a lead teacher and a month's range. The roster and student history distinguish self-confirmation from staff validation.

### Graduation

- The platform derives the next belt and a minimum-date reference using the code's IBJJF mapping, age by birth year, the recorded belt start date and the supported transition from black to red-and-black. It can surface missing dates, no minimum for a transition and ready or remaining time. The estimate does not verify federation registration, exceptions or black-belt activity requirements. The code uses January 1 of the minimum-age year and the belt start plus the applicable minimum months, selecting the later date. The Coral category requires manual review and Red is final.
- Staff consult attendance and graduation history when deciding whether to award a degree. There is no countdown to the next degree. Rank date edits are admin-only. Degree operations check academy access, rank bounds and chronology. Students can see current-belt history in the selected profile.

### Photos and privacy

- Student and branding uploads accept JPEG or PNG up to 2 MiB, with content signatures checked. Group photos use JPEG under the same size limit. Student images are linked to an authorized academy. Unattached student uploads expire after 24 hours. Class photos are restricted to authorized staff, can be replaced or removed and become unavailable after 180 days. The cleanup job deletes expired photos with indexed upload timestamps and preserves session and attendance history. Photo removal is audited by reason.
- Invitation confirmation limits are 60 per user and 120 per academy per clock hour. Photo upload limits are 60 per user and 240 per academy per clock hour.
- Teacher group photos require admin approval. A report hides the specific photo until an admin reviews it. Removal checks the current photo version. Blocking an uploader applies to the selected academy and can be reversed by an academy admin.
- A signed-in account holder can request deletion from the app independently of a student or academy selection. One open case is retained per Clerk identity. Operators process applicable deletions and record any data that must be retained.
- Privacy case scope is selected academy or platform workspace. Cases track verification, assignee, status, outcome and an event history. Access requests default to a 15-day deadline and reject later dates under the product rule. Updates validate a version and state transition, and completion generally follows verification and review. Retention policy changes create drafts that can be approved in scope. A reminder cleanup preview computes eligible records under its rule. See deployment for implemented cleanup jobs.

## Roadmap and recommendations

### Current direction

The latest repository work establishes the native mobile app while keeping the web portal for platform subscription management and privacy case processing. The native app supports requesting account deletion and moderating private photos. Security changes add tenant scoping and reduce response fields, protect media, bound selected operations and add payment history. These describe repository direction. No dated plan or approval record for future work was found.

### Short-term priorities

- **Recommendation.** Verify login, role switching, family selection, payments, photos and session workflows on real iOS and Android devices. Compare native behavior with the portal for shared workflows and document deliberate differences.
- **Recommendation.** Add real lint scripts where they currently print placeholders and put actionable build, test and typecheck steps in CI. Cover authorization with synthetic multi-academy tests for both server and client entry points.
- **Recommendation.** Verify production Clerk/Convex/Stripe configuration, analytics publication and the status of required backfills. Record a restore drill and notification owners.

### Medium-term priorities

- **Recommendation.** Profile collection scans and client-side aggregation, especially active student capacity, administrative lists and financial summaries. Reuse indexed tenant access and cursor pagination where appropriate.
- **Recommendation.** Audit the responsive portal tables and native accessibility. Prioritize keyboard navigation, focus restoration, screen-reader output, text scaling and roster selection on narrow screens.
- **Recommendation.** Define explicit retention and export procedures for each privacy category. Evaluate automated execution after sign-off and measurements from the existing dry-run flow.

### Long-term opportunities

- **Proposal discussed.** Automatic PIX collection and reconciliation of student tuition. Evaluate provider onboarding, academy settlement, pricing, refunds and reconciliation against the manual ledger before choosing a model.
- **Proposal discussed.** Wellhub/TotalPass integration. Validate academy demand, partner eligibility, unit and attendee identity mappings and what check-in or inventory data is supported before selecting scope.
- **Proposal discussed.** WhatsApp reminders. Verify provider cost, opt-in, message templates and guardian routing. Existing reminder scheduling currently sends email.
- **Proposal discussed.** Attendance from group photos. Photo capture and access are implemented. Recognition would require a separate decision on biometric data use, consent, accuracy, operational policy and data minimization.

### Technical debt and verification backlog

- Web/native presentation duplicates some formatting and workflow orchestration. Shared Convex rules and generated DTOs are the baseline for reducing drift.
- Legacy records include graduation configuration, team affiliation and transitional reads. Verify existing deployment data before removing compatibility paths.
- The documentation audit relied on source and Git history. Provider release state, production data and real device matrix require verification.
