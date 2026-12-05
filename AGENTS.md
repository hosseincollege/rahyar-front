# Rahyar Project — Agent Guide

This is the single project-wide agent guide for Rahyar. It lives in the frontend directory, but applies to the whole project, including frontend and backend work. Keep shared instructions and durable preferences in this guide and the linked `agents/` topics; organize those topics by domain instead of creating separate frontend and backend agent guides. Rahyar is an independent multi-province system monitoring and fault management product. ERP is a separate product and is not Rahyar's source of truth.

## Product objective

Help authorized users across provinces find their assigned systems, understand outages and incidents, record repair work, and coordinate system maintenance. Keep the product complete across Rahcom, Documents, Settings, and Development while preserving strict organization and province boundaries.

## Product independence

- Treat Rahyar and ERP as independent products with separate roadmaps, source, deployments, API destinations, identity, integrations, databases, and migrations.
- Do not copy, synchronize, port, or implement changes in ERP as part of Rahyar work unless the user explicitly requests cross-product work.
- Keep the Rahyar edition limited to Rahcom, Documents, Settings, Development, and the shared workflow capability managed inside Settings. Workflow is not a standalone navigation module. ERP-only business modules, Dashboard routes, and ERP services are not Rahyar product features.
- Preserve Rahyar-specific product-edition and API-environment configuration; never point Rahyar at ERP services or data.

## User preference memory — keep it current

- The categorized user preferences in [`agents/README.md`](agents/README.md) are part of this project's working instructions. Read that index and the relevant topic file before changing the corresponding UI.
- For authenticated TopHeader changes, follow [`agents/shared/top-header.md`](agents/shared/top-header.md) through the Shared UI index; its hover rules apply in both light and dark themes.
- For every user-requested feature, correction, or explicit preference, record its durable behavior and constraints in the relevant file under `agents/` in the same task as the implementation. Do not wait for the user to ask for the documentation update; keep the note concise and specific so future changes preserve the user's intent.
- **Project-wide interactive-state visual rule:** Whenever creating or editing an interactive menu item, icon button, toggle, or capsule anywhere in Rahyar, define its default, hover, focus, and selected/active appearance to match the established shared UI. An unselected item on hover gets a subtle dark neutral `--background` capsule surface, a `--primary` outline, and `--primary` text/icons; every part of a joined capsule responds as one unit. A selected/active menu item uses the solid `--primary` capsule with black text and icons in both themes, matching the approved sidebar selection. Text-entry fields and search capsules use a border-only `--primary` focus state everywhere; do not add a focus ring, inset glow, or focused-surface change. Preserve visible keyboard focus for non-text controls. Reuse shared components/classes and theme tokens rather than inventing page-specific colors. If a control has a documented specialized treatment, follow that existing contract and update its shared topic; do not make the user repeat this preference. See [`agents/shared/navigation.md`](agents/shared/navigation.md), [`agents/shared/toolbars.md`](agents/shared/toolbars.md), and [`agents/shared/theme.md`](agents/shared/theme.md).
- Record the durable preference in plain, actionable language and include the current implementation path when useful. Keep topic files organized; add a new topic file when a preference does not fit the existing categories, and link it from `agents/README.md`.
- If a newer explicit preference changes an older one, update the older note so the guide has one current rule. Preserve unrelated approved preferences and product-specific behavior.
- Treat these notes as the user's accumulated preferences, not as permission to make unrequested UI changes. Apply them when relevant to requested work and ask only when a material ambiguity cannot be resolved from the project or prior instructions.

---

## 🏗️ 1. Architecture Rules & Conventions

### Preserve the application shell
- Keep the existing `AppShell`, `TopHeader`, sidebar structure, module navigation, and page frame intact unless the user explicitly asks for a specific structural change.
- Make only the changes the user requested for the current task. Preserve unrelated code, UI, labels, ordering, data, and behavior.
- Do not make optional cleanups, redesigns, or adjacent improvements on your own. Share those as suggestions and wait for the user's approval before applying them.
- **Stable UI contract:** Rahyar has reached a stable UI state. Treat existing icons and their behavior, tables, table titles, column labels, column order, and placement/layout as user-approved and fixed. Do not rename, remove, add, move, reorder, or otherwise alter these elements as part of unrelated work, cleanup, responsive adjustments, or inferred improvements. Change them only when the user explicitly asks for that specific change. If an improvement seems useful, describe the proposed change and wait for the user's approval before applying it. Preserve all unaffected UI and behavior when an explicitly requested change is made.
- **Approved UI baseline (2026-11-07):** The current Rahyar interface is approved as a whole, including desktop and mobile layouts, AppShell, TopHeader, sidebar, footer, toolbars, controls, spacing, table sizing, and scroll behavior. Do not make unsolicited visual or interaction changes anywhere in the app. For a requested change, modify only the specifically named part and preserve the rest of this baseline.
- **Rahcom data-list layout invariant:** Build Rahcom list pages with `RahcomDataListLayout` from `src/components/windows/data-list-layout.tsx` for the common page frame, loading/error/empty states, and table frame. Build the tool strip with `RahcomDataListToolbar` from the same file; it owns the approved Electricity toolbar icon order, button/capsule sizing, and search-field styling. Feed page-specific callbacks and labels into the shared toolbar; render unsupported actions disabled when an approved list is requested without its data/API behavior. Keep row data and column definitions page-specific. Do not recreate shared list surfaces or icon/button patterns in individual pages. Edit these shared components when the user requests global list layout changes.
- **Rahcom province prerequisite:** Rahcom is available only when the active organization has at least one active branch mapped to a supported province and the user either has a province assignment or explicitly selects one in the top header. Never auto-select the only province. Treat `all` or empty selection as no explicit selection; read province options from `/rahcom/me` and organization structure, never from a hardcoded default. Gate every `/rahcom` route with `RahcomProvinceGate`, and keep Settings > Organization Structure available.
- **Rahcom date-picker invariant:** All Rahcom toolbar date capsules use `RahcomHeaderDate` from `src/app/(workspace)/rahcom/_shared/rahcom-header-date.tsx`. Hovering either the date or weekday must apply one shared themed surface to both capsule sections, with a themed outer border and divider; override per-button toolbar hover fills. In its opened month calendar, weekday headings show only the first character of each localized weekday, with the complete weekday retained as the accessible label/title. Keep the calendar popup comfortably sized on desktop and constrained to the viewport on narrow screens. Apply calendar presentation changes in this shared component; do not build page-specific date pickers.
- **Electricity backup icon lock (2026-11-15):** Keep the cloud backup icon silhouette, spacing, and size on the Bill Identifiers and Systems pages exactly as provided in `public/cloud-sync-exact.svg`; do not redraw, replace, crop, or edit the SVG. The enclosing button may use the theme's primary background and foreground tokens for its explicitly requested active state.
- Treat each module's main destination (`href`) as its landing/overview page. Keep its submenu focused on distinct workflows and resources; never duplicate that landing page as an "Overview" submenu item. Put useful overview content on the module landing page itself, and keep submenu entries separate only when they represent genuinely distinct tasks. Apply this rule consistently across every module.
- Improve settings and module page contents within the current shell; global preferences must be additive and preserve responsive behavior.
- Persian and RTL remain the default. Apply English/LTR only when the user selects English.
- Keep province backup workbooks directly under `src/province-backup/`, prefixed by the province's three-letter code (for example, `ESF-systems.xlsx` and `ESF-electricity.xlsx`). Export shared workbook names through `src/province-backup/index.ts`.

### Immediate interaction responsiveness (Priority 1 / P0 — highest priority)
- User-perceived responsiveness is a core, non-negotiable requirement across every screen. For every new feature or edit, prioritize immediate visible feedback and an unblocked interaction path ahead of nonessential features or visual polish, and explicitly review this before finishing.
- Make every user interaction respond in the same frame: update the selected control, toggle, tab, filter, or pressed state immediately, then do network requests, persistence, and expensive calculations asynchronously.
- Every toolbar icon and every selectable navigation item follows this rule explicitly: the click handler must synchronously update local selected/pressed state, so the clicked item becomes active and its previous selection becomes inactive immediately. This visual state must not be derived from fetched data, a completed route transition, a deferred value, or a persistence response. Start map/table refreshes, navigation, network requests, and persistence independently after the immediate state update; they may finish later or in parallel. For non-toggle actions, give immediate local feedback (for example, open the dialog or show a local pending state). Never disable the whole toolbar while results load.
- In click/change handlers, commit the optimistic local selection before the first `await`; never put persistence or data loading ahead of the visible state change. Start async work with `void` or after the state update, then reconcile on success and roll back with an inline error on failure.
- For navigation links, highlight the destination immediately on activation and clear the optimistic highlight when the router confirms the new pathname. Keep the current shell mounted while destination data loads.
- Never make a visible control wait for a server response before showing the user's selection. Keep optimistic UI state local and reconcile it with the response; show a clear error and restore state if the operation fails.
- Do not add a global shell progress bar, logo progress ring, or other persistent shell-wide progress animation. For work that continues after the immediate response, use a small, context-specific loading state next to the content or action being updated. Keep its space stable and do not block or dim the whole page.
- For route changes, update the selected navigation state immediately, then load the destination in stages: preserve the shell and stable layout, show local skeleton/loading feedback for pending content, and reveal loaded data as it arrives. Avoid blanking/rebuilding the whole page or causing layout jumps while waiting.
- Keep expensive filtering, sorting, and rendering work off the urgent interaction path. Use deferred values, transitions, pagination/virtualization, or incremental rendering when needed, and avoid broad state updates that delay unrelated controls.
- Treat immediate visible response as Priority 1 for every new feature and every edit. Before finishing, audit every toolbar icon, toggle, tab, filter, and sidebar destination: verify the selected/pressed state updates in the click handler before any `await`, and that the new item activates while the old one deactivates without waiting for the map, table, route, or server. Keep expensive result updates deferred if needed, with only local loading feedback. Optimize the remaining data load as far as practical without delaying the user's action.
- Apply these responsiveness rules to every Rahyar module and re-check them whenever a component, data flow, or interaction is added or edited.
- **Search input responsiveness invariant:** Keep the controlled text input on the urgent path so each keystroke appears immediately. Do not put a large table or its filtering, sorting, grouping, or row rendering in the same urgent update as the input. For local search, precompute normalized searchable text when source data changes, defer expensive result updates with a transition or deferred query, and keep the input's draft state local so typing does not synchronously rerender the full table. Once data is loaded, filter locally without a per-keystroke network request or debounce; reserve debounce for initial remote loading when necessary. Use the authenticated TopHeader system search as the reference behavior: cache its system list, search locally while typing, and cap suggestions to a small visible set.
- **Popup appearance and response:** All popovers and dialogs across Rahyar must use the same opaque, solid card surface and compact visual language as the Systems row information popup. Never use glass-like/translucent surfaces, backdrop blur, or dim/blur the page behind these popups. On activation, open the popup synchronously with the data already available; if additional information requires asynchronous loading, show the popup immediately with a small in-context loading indicator and fill it when ready. Do not delay opening while preparing or fetching details.

### Frontend (Next.js App Router):
- **Layout Persistence:** All authenticated pages live under `src/app/(workspace)/`. Never re-instantiate `AppShell` inside child page components to prevent sidebar flickering/state resets.
- **RTL & Persian UI:** The app is strictly Persian RTL with Tailwind CSS (`dir="rtl"`, Vazirmatn font).
- **State Management:** Use the database as the source of truth for per-user locale and light/dark contrast, and for organization-wide accent preset/colors, shell background, calendar, and timezone. Load both scopes through the shared preferences provider on startup/login and save them through permission-checked APIs. Local storage may be a hydration cache only; theme mode and ephemeral UI state may use local storage with hydration guards.
- **Internationalization:** Keep the supported locale registry and locale metadata in `src/lib/languages/index.ts`, with one complete translation dictionary per locale in `src/lib/languages/messages/<locale>.ts`; use `src/lib/ui-messages.ts` as the shared lookup entry point. Add or remove a language through the registry and its locale file. Persian and Arabic use RTL; other supported locales use LTR. Every new or edited user-facing string must have translations for all supported locales; use the shared localization layer instead of component-level language conditionals.
- **Localization workflow:** Every feature that adds or changes user-facing text or variables must update the matching shared translation keys in all ten locale files (`fa`, `en`, `ar`, `zh-CN`, `fr`, `es`, `de`, `ru`, `ja`, `pt-BR`). Keep keys aligned and include the locales/files updated in the completion report.
- **RTL/LTR workflow:** Design every page and component for both directions. Read the selected locale direction from the shared preferences/locale registry, apply it to the page, prefer logical CSS utilities (`text-start`, `start/end`, `ms/me`, `ps/pe`) instead of physical left/right positioning, and explicitly use LTR for technical identifiers when appropriate.
- **Accent preview:** Preview unsaved organization-wide accent colors only inside the authenticated Rahyar shell; restore the persisted accent when leaving settings without saving. Keep public landing and login pages on the default blue brand color. Store separate light and dark color values and restrict organization-wide changes to users with settings write permission.
- **Contrast preferences:** Keep independent saved light and dark contrast levels in the authenticated shell. Preview changes in settings and persist them only through the explicit save action.
- **Shell accent consistency:** Use `--primary`, `--primary-soft`, and `--primary-hover` for accents in the authenticated header, sidebar, and Rahcom pages; do not hardcode blue utility colors for shell accents.
- **Selected sidebar entries (approved 2026-11-26):** Match the selected submenu and the visible module-landing title in the second column to the solid `--primary` selected-module capsule, with black text in both light and dark themes and matching capsule heights. Keep the module title vertically centered, rounded, and unclipped. Preserve this approved design unless the user explicitly requests a change; keep it aligned with `agents/shared/navigation.md`.
- **Sidebar navigation hover:** In both sidebar columns, hovering an unselected item highlights its capsule border, text, and icon/index with `--primary` and uses `--background` for the capsule surface, matching the top-header icon hover. Define this in scoped global CSS on `.sidebar-nav-item` and keep selected-item styling readable. Keep this aligned with `agents/shared/navigation.md`.
- **Organization logo:** The saved header logo shadow is one of `NONE`, `DARK`, or `LIGHT` (white). Keep settings, API, import/export data, and header behavior aligned; do not add a surrounding frame.
- **Top header hover:** Hovering the authenticated search capsule or account capsule highlights its outline with `--primary`. Preserve all other header behavior and active-state styling. Keep this preference aligned with `agents/shared/top-header.md`.
- **Global workspace modes:** The header mode control cycles between Form, Command, and AI workspace modes. These are global interaction modes available throughout the application; do not label, place, or implement the control as Mission-only. Keep Mission as a separate feature and preserve its existing UI and behavior when changing the global mode control.
- **Notifications:** Keep any Rahcom alerts organization-scoped and province-aware. Do not restore dashboard-only notification pages or create client-side notification history as a substitute for persisted records.

### Backend (NestJS + Prisma):
- **Modular Design:** Every feature has its own Module, Controller, Service, and DTOs with `class-validator`.
- **RBAC & Auth:** Every route must be protected with `@UseGuards(JwtAuthGuard, RolesGuard)` unless marked `@Public()`.
- **Database:** Prisma multi-file schema (`prisma/schema/*.prisma`). Never break relational integrity.

---

## 🎯 2. Autonomous Workflow (How AI must think & work)

Whenever assigned a task:
1. **Analyze First:** Check existing Prisma models and frontend routes before writing code.
2. **Plan Steps:** Output a quick 3-to-4 step checklist before code implementation.
3. **Execute End-to-End:** 
   - Step A: DTOs & Service in NestJS.
   - Step B: Controller endpoints.
   - Step C: Frontend API Client in `src/lib/`.
   - Step D: UI Page in `src/app/(workspace)/`.
4. **Self-Review:** Ensure no memory leaks, hydration errors, or layout re-mountings.

---

## 📋 3. Project Roadmap & Modules Status

- [x] **Authentication & RBAC** (JWT, Roles, Global Guard)
- [x] **Core Layout & Shell** (Sidebar, TopHeader, Theme Toggle)
- **Rahcom:** Province-scoped systems, fault monitoring, traffic and solar reports, imported tickets, maintenance activities, and history.
- **Settings:** Organization identity, accounts, roles, province assignments, preferences, announcements, and Rahcom data administration.
- **Development:** Restricted development utilities and demo data management.
- Track remaining audit work and validation evidence in `../AUDIT.md`. Do not restore ERP business modules as roadmap items.
## Default Environment: Windows Server

- Before editing or reporting a Rahyar change, distinguish local development (`3015`/`3016`), Vercel, and the Windows server (`3115`/`3116`). Read [`ENVIRONMENTS.md`](ENVIRONMENTS.md) when the user asks where a change will appear or how to run/deploy it. The `3115`/`3116` ports are required behind Caddy; do not remove them. Local edits and Git pushes do not, by themselves, update the Windows server.
- Unless the user names another target, Rahyar work is intended for the Windows server site they use, `https://rahyar-erp.ir`. Local development and Vercel are separate targets; use them only when the user explicitly asks for local or Vercel work.
- The live site is served by Caddy to frontend 127.0.0.1:3115 and API 127.0.0.1:3116. Keep source checkouts at C:\projects\rahyar\rahyar-front and C:\projects\rahyar\rahyar-back. Store generated builds, release staging, rollback copies, logs, temporary files, uploads, and runtime backups in C:\projects\rahyar\rahyar-ops. Do not create compatibility junctions in either source checkout. The frontend publisher builds and runs a complete release snapshot under the operations folder because Next.js requires its build directory to remain inside its project workspace.
- The running Windows server does not read the current GitHub branch on each request. A Git commit or push alone does not update it. Build the relevant server artifact from the intended source changes, restart only the corresponding Rahyar process, then verify the public Rahyar domain or API before reporting completion.
- For frontend changes, use `npm run build:server` and the server frontend process on port `3115`. For backend changes, use the backend's production build and restart its process on port `3116`. Keep the other service, Caddy, and the database running unless the change specifically requires them.
- Before building, inspect Git status and diffs. Preserve unrelated user changes and exclude unrelated dirty source from the deployment build; use an isolated worktree when needed. Do not treat a successful local build, Git push, Vercel deployment, or stale open browser tab as proof that the Windows server is updated.
- `C:\projects\start-erp-server.ps1` is a startup helper: it skips services whose ports are already listening. Running it while Rahyar is already running does not deploy a new build or restart the existing process. Check the active process and use the correct server restart path after building.
- GitHub commits/pushes and Vercel deployments are separate actions. Do not push or deploy to Vercel unless the user explicitly asks; the user's default preference authorizes updating the Windows server for requested Rahyar code changes.

## Independent Rahyar product scope

- This repository is the Rahyar frontend only. Rahyar and ERP are independent products; do not treat ERP as canonical, synchronize changes, or port ERP code unless cross-product work is explicitly requested.
- Rahyar includes Rahcom, Documents, Settings, and Development as product modules. Do not expose or retain Dashboard or other business modules in navigation, routes, or product setup. Keep shared shell features only where these modules need them.
- Keep Rahyar API host/port, Vercel settings, environment files, secrets, and integrations specific to Rahyar. Never point them at ERP resources. Preserve src/lib/product-edition.ts and src/lib/api-environment.ts.
- Rahyar owns its database and migration history. Never reuse ERP database connections or run migrations unless explicitly requested.
- Inspect this repository Git status and diffs before editing; preserve unrelated work. Do not edit ERP unless cross-product work is explicitly requested.
- Preserve Rahyar organization identity as رهیار and administrator-customized organization details and logo.
- Keep global search in the authenticated top header between assistant/action icons and centered company identity; keep it out of Tools tabs and usable on narrow screens.
- Top-header Rahcom system search must use the selected province and show every matching system. Do not impose or rely on an arbitrary fixed suggestion cap (such as eight); filter the complete selected-province systems list when the search endpoint is capped. If a real technical constraint ever requires limiting results, provide explicit pagination or load-more and explain the constraint.
- Bill identifier assignments support only Rahcom, USO, and VSAT families. Do not add other system families to the UI, API, validation, or documentation.
- The user will move project folders. Do not move or rename directories.

## Shared Rahyar and ERP administration UI

- For shared administration experiences, especially Settings, module display management, TopHeader, and shell controls, inspect both Rahyar and ERP when changing either one and implement the compatible improvement in both products.
- Adapt each implementation to that product's modules, permissions, translations, and architecture. Do not blindly copy product-specific pages or code.
- Keep business features, APIs, data, identity, integrations, environments, and deployments product-specific. This shared-UI rule is an explicit exception to the default product separation above.

## Product presentations and negotiation pitches

- Frame a product presentation around the audience's operational problem and desired outcome. Open with a relevant question, learn the audience's priorities, connect product capabilities to concrete user benefits, demonstrate one short real workflow, state limits honestly, and close with a specific low-friction next step.
- Keep slide text concise and audience-facing; put the complete natural spoken script in each slide's PowerPoint speaker notes and duplicate it in one adjacent UTF-8 text file labeled by slide number. Keep the two versions aligned.
- Do not invent customer outcomes, performance figures, or completed capabilities. Demonstrate only workflows visible in the version being presented; use authorized, non-sensitive sample data.
- When editing an existing deck, preserve its approved visual theme and readable layout. Remove an obsolete Word script only when the user explicitly asks.

## Project documentation
- Keep `docs/as-built/` current as features, modules, APIs, data models, and workflows change. Record implemented behavior and relevant source paths; distinguish proposed work from implemented behavior.
- Keep `docs/presentation/` useful for the user's course presentation. Update its technical descriptions when the system architecture or demonstrated workflows change.

## Rahcom incident toggle invariant
- In Aggregate, the incident-label toggle controls tagged records and the Label column together: when active, show incident-marked systems and the column immediately after system name; when inactive, remove those systems from the result and hide the column. Derive labels only from marked source columns in the imported traffic list.
- In Aggregate, place axis code and axis name at the end of the table, after Solar status when that column is enabled.
- The shared «سرقت و تخریب» icon is a visibility toggle for incident records from the imported daily traffic list. Its incident fields are سرقت، تخریب، تعریض، and جابه‌جایی.
- The toggle is active by default. Active means incident-marked systems remain visible with the normal records; inactive means hide systems marked in those traffic-list fields while preserving all other records.
- Always classify this toggle from the traffic-list snapshot. Do not switch its source to `RahcomSystem.incidentType` or `RahcomSystem.incidentDetails`, and do not restore the two-button source selector.
- Keep the toggle state and behavior consistent wherever the «سرقت و تخریب» icon is shown, including the map, daily traffic, and solar daily views. Preserve the preference under `rahcom-show-incidents`.
- **Daily traffic table layout invariant:** Preserve the approved column labels and order. In rendered order, place the row number first, then «تردد لحظه‌ای CRM», then the source-provided «سرقت» and «تخریب» columns, then «کد سامانه»; retain every other column's current label, order, and behavior. Change this layout only when the user explicitly requests it.
- **Bill identifiers table layout invariant:** Preserve the displayed column order: «ردیف», «شناسه قبض», «کد سامانه», «آدرس انشعاب», «منطقه / امور», «نام مشترک», «وضعیت بررسی». Keep this order and these labels unchanged unless the user explicitly requests a change.

- **Solar daily table layout invariant:** Preserve the approved Solar daily column order. The CRM real-time traffic column now follows system name; axis code and announced/zone axis follow outage days. Keep every other column in its current position, and change this order only when the user explicitly requests it.
- **System detail popup layout invariant:** In the Systems table and map, keep the popup order as system code, system name, axis name, axis code, then actions for copying coordinates, editing (when permitted), routing, and history. Change this layout only when the user explicitly requests it.
- **Rahcom table header invariant:** Keep table headers sticky with fully opaque card backgrounds in Systems, Daily Traffic, Road List, Solar Daily, Tickets, Aggregate, and Bill Identifiers so row content never shows through while scrolling. Preserve each table's approved column labels and order.
- **Rahcom table row-height invariant:** Keep every data row in all Rahcom tables at 36px, matching Daily Traffic. Prevent wrapped content or oversized controls from expanding rows; keep long text accessible through its existing details or a title tooltip. Change this density only when the user explicitly asks.
- Avoid native `title` tooltips on table data cells that repeat cell content; keep hover tooltips for distinct interactive controls such as edit, delete, and info buttons.
- **Map toolbar height invariant:** Keep map toolbar controls and capsules at the Systems count capsule's height (36px), vertically centered in the toolbar. Preserve this sizing unless the user explicitly requests a change.
- **Rahcom toolbar spacing invariant:** In Map, Systems, Daily Traffic, Road List, Solar Daily, Tickets, Aggregate, Actions, and Bill Identifiers, keep toolbar controls 36px high and vertically centered. Keep exactly 12px of visual space between the toolbar controls and the page content, accounting for the mobile toolbar's scrollbar gutter. Preserve all other layout, table titles, and column order unless the user explicitly asks for a change.
- **Map and Systems vertical alignment:** Keep the Systems page top inset equal to the Map page top inset, with toolbar controls centered on the same 36px height and the same 12px gap before the table/map.
- **Mobile Daily Traffic and Road List horizontal drag:** On `/rahcom/daily-traffic` and `/rahcom/road-list`, keep the page free of horizontal document overflow and keep wide-table scrolling contained in its table scroller. Preserve the approved TopHeader interaction: vertical touch panning remains native; dragging the TopHeader horizontally gives a resisted, temporary horizontal shift and springs back on release; ordinary taps/clicks on header controls continue to work. Do not replace this with unrestricted page overflow or remove the elastic drag behavior unless the user explicitly requests it.

## Visual left/right in RTL UI
- Interpret left and right as the user's visible screen positions, never as JSX child order or RTL start/end. In RTL flex rows, child order may render opposite to LTR; inspect the actual container direction and reason from the rendered screen.
- When a user specifies positions for TopHeader controls, write down the intended visual order (for example: logo on the right, stacked organization text on the left) and place controls accordingly. Confirm the final visual order before reporting.

## Systems page Compare control invariant
- On the Systems page, the control named **Compare** uses the shared `RahcomCompareIcon` from `src/components/windows/toolbar.tsx`, whose icon is two simple document outlines. Keep it distinct from `RahcomTagIcon` and other incident icons.
- Preserve the Compare control's name, icon, and behavior unless the user explicitly asks to change that specific control. It filters Systems rows to systems carrying their label/incident data in the Systems database or matching theft/damage values in the imported traffic snapshot for the selected date.
- The theft/damage column is visible only while Compare is active. Its heading comes from the selected day's traffic file, and each cell shows that system's matching traffic-row value; show an em dash when the selected date has no uploaded traffic file/value. The Systems label column continues to use the Systems database record.
- The Systems table's station-name value comes from `RahcomSystem.stationName`; its heading is “Station Name in Systems” (localized as “نام ایستگاه در سامانه‌ها” in Persian). Do not switch either source without an explicit request.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Windows server configuration

- Keep local development on frontend/API ports 3015/3016. The Windows server uses frontend/API ports 3115/3116; a browser opened at `localhost:3115` uses `localhost:3116`, while domain access uses `https://api.rahyar-erp.ir`. Caddy routes `rahyar-erp.ir` to 3115 and `api.rahyar-erp.ir` to 3116.
- Preserve the complete server release snapshot in C:\projects\rahyar\rahyar-ops\frontend\build\active, with its Next.js output at `.next`. Do not reuse Vercel or local-development build output for the Windows server.
- Rahyar has no demo login or demo account. Do not restore demo credentials, demo account provisioning, or demo users in account import samples.
- Apply database changes to the existing Windows server database with `npm exec -- prisma migrate deploy --schema=prisma/schema`; preserve the database and migration history.

## Git hygiene and preparing changes

- Rahyar frontend and backend are separate Git repositories. Check `git status --short` and inspect the relevant diffs in the repository being changed before editing, staging, or publishing. Preserve unrelated and pre-existing workspace changes.
- Keep installed dependencies and generated output out of Git. Store build output, staging builds, backups, logs, scratch files, uploads, and runtime data outside both source checkouts in `C:\projects\rahyar\rahyar-ops`; retain dependency installations and local environment configuration as ignored local files. Do not create deployment or data junctions inside either checkout.
- Do not leave legacy `.next-server-backups`, `.next-server-staging-*`, `.next-server-backup-*`, or `.next-server-previous*` folders in `rahyar-front`. The frontend publisher archives any it finds under `rahyar-ops\frontend\archive\project-local-builds`; keep all backend `dist` and release staging output under `rahyar-ops\backend\build` as well.
- Limit deployed-build rollback copies to the three most recent verified releases per service. After a successful health check, remove older generated frontend builds from `rahyar-ops\frontend\build\backups` and backend builds from `rahyar-ops\backend\build\backups`; keep the pre-release rollback copy until the new service passes verification.
- Keep each repository's package manifest and lockfile (`package.json` and `package-lock.json`) tracked together. They describe dependency versions; `node_modules/` is installed locally and must not be committed.
- Never commit secrets or local environment files. Track only the safe `.env.example`; keep `.env*`, credentials, keys, and local database dumps ignored.
- Do not blanket-ignore spreadsheets or user data: some province workbooks under `src/province-backup/` are intentional tracked project assets. Keep temporary imports, exports, and database backups in the ignored scratch/backup directories instead.
- Before staging, review ignored and untracked files with `git status --short --untracked-files=all` and `git check-ignore -v <path>` as needed. Stage only the reviewed paths for the requested change; do not use `git add .`, `git add -A`, force-add ignored output, or include unrelated dirty files by default.
- Before a commit, inspect `git diff --cached` and confirm no dependency folders, build output, secrets, local data, or unrelated changes are staged. Do not commit, push, or publish to GitHub unless the user explicitly asks for that Git operation. A Windows server deployment is separate from a Git commit or push.
