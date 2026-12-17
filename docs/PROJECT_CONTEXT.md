# My BJJ Academy product context

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

## Product and audience

My BJJ Academy is a Brazilian Portuguese management platform for Brazilian jiu-jitsu academies. It helps owners and managers organize students, collect attendance and keep a record of tuition and promotions. Teachers can manage their classes and track students' participation. Students and parents can see schedules, confirm participation and check their own or a dependent's information.

The platform centralizes work that often lives in spreadsheets, paper rosters and messaging threads. Its main value is connecting the academy schedule to dated class records, attendance, belt history and student tuition in one account.

## Business model and roles

An academy owner can start a seven-day card-free trial with up to 25 active students. The portal code defines Starter at R$39,90 per month for up to 50 active students and Full at R$99,90 per month with unlimited active students. Stripe processes the academy's subscription. Student tuition is a separate ledger where academy administrators record payments. Each unit can define its own prices and a student can have a custom price.

| Role | Typical access |
| --- | --- |
| Visitor | Marketing site, pricing, FAQ, legal notices and links to sign in or get in touch. |
| Academy administrator | Academy, locations, staff, students, tuition, privacy workspace and operational reporting. The billing owner can manage the platform subscription on the web. |
| Teacher | Assigned classes, authorized attendance and session records, own teaching history and permitted student progress information and degree actions. |
| Student | Schedule, attendance confirmation or withdrawal, profile, own tuition and current-belt history. |
| Parent or guardian | Student view for each linked dependent. An account can also have its own student or staff access and switch profiles. |
| Platform privacy operator | Separate web privacy workspace granted through a server-side allowlist. |

## Core journeys

1. An owner chooses a plan on the marketing site, signs in or creates an account, completes Stripe Checkout and sets up the academy. The owner adds units and assigns staff and students.
2. An administrator creates a student record, optionally invites a login, or links a dependent to a guardian account. The recipient signs in and selects an available profile when there is more than one.
3. A student opens the schedule, selects a class occurrence and confirms or withdraws attendance. A teacher opens the dated class record, validates the roster and can save notes and a group photo.
4. An administrator configures tuition prices and due dates, records payments and checks open or overdue balances. The academy can opt in to emailed monthly reminders.
5. Staff view an IBJJF-based next-belt estimate from age and the recorded belt start date, consult attendance and record promotions. The student sees current-belt history.

## Current state and limitations

The repository includes a public marketing site, a responsive web portal and a native iOS/Android app. The web and native clients use Convex for operational data and Clerk for identity. The site and portal use Next.js. The mobile app uses Expo and React Native. Resend sends tuition reminder emails. GA4 through Google Tag Manager measures opted-in landing interactions. The web hosting configuration targets Vercel.

The web portal manages platform subscriptions and processes privacy cases. The native app lets account holders request deletion and academy admins moderate private photos. The App Version designs cover native launch, all role-based home views, family selection, classes and attendance, staff and academy management, student details and tuition. Native release and physical device coverage require verification. Tuition entry is manual. No PIX reconciliation, Wellhub or TotalPass integration, WhatsApp reminders or face recognition workflow was found in the analyzed code. Production configuration, availability and adoption require verification separately from repository behavior.

## Terminology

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
