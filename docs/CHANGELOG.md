# Changelog

Last updated **2026-12-17** · App Store review changes reviewed against `77e6366afda7503589b3ae75f6c8a4afa5edb490`.

Significant repository changes are grouped using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) categories. There are no Git release tags in the analyzed checkout. Historical entries summarize selected commits under Unreleased without inferring release dates or deployed versions.

## [Unreleased]

### Added

- Added mobile account deletion requests, privacy links and academy photo moderation for App Store review.

- Established repository agent guidance, centralized architecture and product documentation and a reproducible AI context export.
- Added native role-based Expo screens for academy, staff, students and guardians (`f5e3ece`).
- Added class photos, protected student photo viewing, date-based session controls, attendance tools and operational reports (`25a62aa`, `a4dd248`, `a75fca0`, `75a01a3`, `c351ca2`).
- Added family linking/profile switching, tuition management, reminder emails, privacy case/retention workspaces and landing analytics (`b271394`, `4e7ba4e`, `c02888f`, `842def8`, `bf131e0`, `85e1c62`).
- Added Starter and Full plan choices and trial support (`3977690`, `7460730`).

### Changed

- Updated the iOS bundle identifier to `com.bandiitdev.mybjjacademy-mobile` for TestFlight distribution.
- Switched native navigation to a floating tab bar and added direct Professores and Mensalidades tabs for administrators.
- Applied the visible App Version designs for native launch, teacher home and history, class history and editing, occurrence changes, teachers, units, academy settings, the staff menu and student home and profile. Added scoped schedule and roster summaries and displayed the configured tuition price per period.
- Completed the App Version redesign with Alunos, the student agenda, the student record, Mensalidades, family profile selection, the admin dashboard, the staff class list and the class record.
- Matched the native email-first login to the Figma design and added branded password and email-code steps.
- Set the Starter active-student limit to 50 (`0952295`).
- Updated belt tracking to show next-belt timing and student rank history (`0834a06`, `8989f4c`).
- Updated landing presentation and SEO (`c456c6c`, `dea1e40`).

### Deprecated

- The legacy team-management interface was replaced by academy affiliation. The old route redirects to the academy view.
- Stored custom graduation rules remain in the schema for compatibility. Current projections use the built-in next-belt reference.

### Removed

- Replaced the prior mobile implementation with a new React Native route and component structure (`f5e3ece`).

### Fixed

- Preserved trial plan intent through signup (`a2106b5`).
- Fixed a mobile drawer logout visibility issue (`830d98a`).
- Addressed product QA regressions before the native mobile refactor (`636113f`).

### Security

- Hardened tenant and role authorization for classes/sessions and teams, response projections, Clerk token audience and invitation destinations (`6766a93`, `40a10b3`, `ae93ef1`).
- Added scoped student photos, web security headers, throttling, CSP reporting and class-photo retention (`09d76ed`, `7930a65`, `79448ed`).
- Added payment change audit records and CI dependency inventory (`61c7475`).
