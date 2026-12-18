# Design system

Last updated **2026-12-18** · Landing hero breakpoints reviewed against baseline `323c482899caf45963dc89f2548402c99b05789f`.

## Visual foundations

My BJJ Academy uses a monochrome wordmark, a black or white shell depending on the surface, and a jiu-jitsu pattern in the auth and native launch screens. UI content is in Brazilian Portuguese. Academy logo and primary/secondary HEX values are stored as tenant settings. The built-in palette defines the main portal controls and surfaces.

| Surface | Type and real palette |
| --- | --- |
| Portal | Geist with Arial fallback. Ink `#09090b`, muted `#71717a`, border `#e4e4e7`, paper `#faf9f6`, card `#ffffff`, active sidebar `#27272a`, inactive nav `#a1a1aa`, focus token `--green: #9e9e9e`. The token name is historical. |
| Landing | Google Sans Flex Variable, Arial fallback. White `#ffffff`, black `#000000` and Tailwind grays. The mobile hero uses white copy on `#1c1b1b` and a white CTA that overlaps the top edge of the full-width photo. From `75rem`, the photo fills the hero behind the copy. Hero breakpoints use rem units to match Tailwind's responsive variants. |
| Native | Bundled Geist Regular, Semibold and Bold. Paper `#faf9f6`, ink `#09090b`, muted `#62626c`, border `#e4e4e7`, card `#ffffff`, green `#14532d`, red `#991b1b`. |
| Native App Version screens | Instrument Sans for text and controls, Red Hat Text for headings, Red Hat Mono for dates and numbers, and bundled Figma artwork and Material Symbols Outlined. Paper `#f7f3f2`, borders `#c8c5cb`, text `#1c1b1c`, secondary text `#47464b` and black primary actions. |
| Native sign-in | Red Hat Text Bold for the 24 dp title and Instrument Sans for supporting text and controls. The background runs from `#0e0e0e` through `#141313` to `#2b2a2a`. The 16 dp auth card has an outlined dark field, a light-gray primary button and a divider above the secondary actions. |

The portal uses 14 px navigation, 12 px compact labels and 10 px secondary sidebar text. Most cards use 16–24 px of spacing and rounded borders. The 240 px desktop sidebar uses 24 px vertical and 16 px horizontal padding with 8 px link corners. Web auth cards use a shadow of `0 4px 20px rgba(0, 0, 0, 0.06)` above the background pattern. Native cards use 16 dp padding and corner radius with a 1 dp border and 12 dp inner gaps. Native text uses 26 dp page titles, 16 dp section headings and fields, and 14 dp body copy with 21 dp line height. Native fields and buttons have a 46 dp minimum height and 10 dp radius. Landing sizes flow from Tailwind classes, with larger headings, generous section spacing, rounded CTA links and restrained shadows.

[Portal styles](../apps/admin/app/styles.css) · [Landing styles](../apps/landing/app/globals.css) · [Native primitives and tokens](../apps/mobile/src/components/ui.tsx)

Privacy and moderation reuse native bordered cards, button styles and labeled form fields. Destructive actions show a confirmation dialog.

The redesigned native views share branded safe-area headers, a floating, role-aware tab bar, bordered cards, status badges, native date and time controls and fixed save actions. Student views share a belt graphic with degree markings and use a compact version in staff lists and the admin dashboard. Searchable lists combine a native search field with status, modality or unit filters. Class records use labeled camera controls, attendance buttons and a protected image preview. The launch view uses the Figma wordmark and full-viewport pattern at 30% opacity. [App Version primitives](../apps/mobile/src/components/app-version.tsx) · [Launch](../apps/mobile/src/components/launch-screen.tsx)

The native sign-in screen uses the wordmark and mail icon from its Figma frame. The profile picker and branded app headers share the launch wordmark. Unit and role context are available in the account screen. The sign-in content respects safe-area insets and stays scrollable with the keyboard open. The form shows validation and provider feedback inline. [Native login](../apps/mobile/src/screens/sign-in.tsx) · [Profile picker](../apps/mobile/src/screens/choose-profile.tsx)

## Components and interaction

| Pattern | Portal | Landing and native |
| --- | --- | --- |
| Navigation | Dark sticky sidebar, breadcrumb and page action header. Drawer on smaller screens. Role-aware links, profile selector where applicable and logout. | Landing header uses section anchors with centered smooth scrolling, portal CTAs and a shared footer. The sticky mobile home header is dark at the top and switches to white with a dark menu icon during scroll. The full-height white drawer spans 90% of the viewport and dims the page behind it. It slides in from the left and exits to the left. The modal drawer keeps focus inside while open and skips the animation when reduced motion is enabled. Native floats the tab bar above scrolling content and uses safe-area clearance so the last item remains reachable. Administrators have five tabs. Teachers and students have three. Details use stack routes. |
| Buttons and forms | Black primary buttons, outlined secondary buttons, semantic labels and focus outlines. Input, select with inset chevron, date/time, textarea, HEX input, photo picker and field messages. | Landing `ActionLink` carries CTA styling. Native uses `Button`, `Field`, `Choose` and `DateField` with native date picker and keyboard handling. |
| Cards and data | Bordered white cards, dashboard tiles, tabular rows, horizontal scrolling for wide tables and compact badges. Use shared pagination where available. Belts use color, stripe variations and text. | Landing uses plan cards and feature cards with hover motion. Native uses compact rows, cards and searchable `FlatList` views. |
| Icons and photos | Local portal SVG assets, wordmark image, fallback initials on student rows, photo enlargement dialogs. | Landing uses component-scoped vectors and design images. Native uses Ionicons, bundled brand images and camera or library selection. |
| Dialogs and feedback | Attendance picker, student date and attendance confirmation, graduation/payment editors and photo dialogs. React Toastify uses its standard appearance at top right. Use inline copy for persistent or field-specific feedback. | Landing FAQ accordion and cookie choice banner. Native uses `Modal` for selections and photos, `Alert` for confirmation and inline `Notice` for errors. |
| Loading, empty, error | Data-dependent loading text, table empty states and validation copy. Missing access has a dedicated state. | Native uses `Pending`, no-result copy and retry or logout on account errors. Landing content renders without waiting for analytics. |

[Portal auth layout](../apps/admin/src/components/auth-page-layout.tsx) · [Attendance picker](../apps/admin/src/components/session-attendance-picker.tsx) · [Toast container](../apps/admin/src/components/portal-toasts.tsx) · [Landing components](../apps/landing/src/components) · [Native photo UI](../apps/mobile/src/components/photo.tsx)

## Responsive and accessibility behavior

The portal uses CSS breakpoints to stack grids, collapse navigation into a drawer and preserve scrolling for tables. Landing layouts switch with Tailwind responsive utilities. Animation and smooth scroll honor reduced-motion preferences through CSS and anchor handling. The native app is portrait-oriented and uses touchable rows, safe-area insets, scrollable forms and platform controls. Existing accessibility measures include web focus indicators, action labels, expandable state, semantic headings and image alternatives. Native primitives mark controls by role and disabled/selected state where supported.

Keyboard and screen-reader coverage for custom dialogs, accessibility text scaling and all touch layouts require verification. [Roadmap recommendations](ROADMAP.md)
