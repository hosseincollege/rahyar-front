# Rahcom — Systems

- The Systems toolbar search hover highlights its outline, magnifying-glass icon, and placeholder with the theme's primary color, and gives the whole capsule a subtle dark neutral background. Keep typed text in the normal foreground color.
- Apply hover color directly to the placeholder, icon, and outline; keep typed input text in the normal foreground color.
- In the system information popup, active electricity and location action buttons keep the theme-colored capsule and use black icons.
- The systems count capsule with the location icon gets a themed outline and a subtle dark neutral surface on hover.
- At the vertical edge of the table, wheel/touch scrolling continues to the page; horizontal scrolling stays inside the table.
- On narrow mobile screens, keep the Systems toolbar on one row and scroll it horizontally inside its own clipped frame, matching the Map toolbar. Do not let toolbar gestures scroll the whole page; keep horizontal table swipes contained in the table viewport.
- Keep the Systems page frame at the same fixed available height as Mission (`h-full min-h-0`) and use the shared vertical workspace scroller. Do not apply a Systems-only `overflow-hidden` to `[data-workspace-main]`; at the table's vertical edge, touch scrolling should continue to the page.
- On mobile RTL pages, keep the closed drawer positioned inside the app shell (`.erp-app-shell` is `relative` and clips its contents; the mobile drawer is `absolute`, with the existing desktop `md:sticky` behavior). This prevents its translated closed state from widening the document. Do not add `overflow: clip` or `overscroll-behavior: none` to `html`/`body` for this page: the document must retain native scrolling and trackpad overscroll so the header can spring naturally, as it does on Mission.
- Keep horizontal overflow constrained within the Systems content, toolbar, and table viewports. The page root can use `overflow-x: clip` locally, but native two-finger trackpad gestures started over the top header must bubble to the document and retain the browser's normal elastic response. Keep the shared vertical workspace scroller.
- Keep the approved columns, labels, order, row density, and popup layout unchanged unless explicitly requested.
- Use the Rahcom sidebar's CCTV icon for the Systems information column header and each row's information action; keep the accessible label describing the information action.

Implementation: `src/app/(workspace)/rahcom/systems/rahcom-systems-list.tsx`, shared viewport in `src/components/windows/table.tsx`, and styles in `src/app/globals.css`.

## Mobile layout and overscroll incident (2026-12-01)

The mobile Systems page had two related-looking but separate regressions. Diagnose them separately:

1. **The whole page shifted sideways.** The closed RTL mobile drawer used `position: fixed` and a translated closed state, so it escaped the app shell and contributed to document overflow. At a 400 CSS-pixel viewport, Chrome reported a 575-pixel document, `scrollX = -175`, and the app shell began at x=175. Keep `.erp-app-shell` positioned `relative` with its existing `overflow-hidden`, and keep the mobile drawer `absolute` inside it. The drawer still uses the existing `md:sticky` desktop override. After this fix, the document measured 400 pixels wide and the shell began at x=0.

2. **Two-finger trackpad gestures over the top header stopped springing.** Mission's document retained native overflow (`html` computed to `auto auto`; `body` to `hidden auto`), while a mobile-only rule for `.rahcom-horizontal-overflow-page` set both `html` and `body` to `overflow: clip`. That suppressed the browser's native boundary overscroll. Remove the root `html`/`body` clipping rule; keep clipping scoped to the Systems content and table. After the fix, Systems' root overflow matched Mission and the document stayed 400 pixels wide.

The header's custom `enableMobileHorizontalElasticDrag` pointer handler is a separate mouse/touch drag behavior. It does not replace native two-finger wheel/trackpad overscroll. Keep Systems included in that handler's route condition if the custom pointer drag is intended, but do not use it as the fix for trackpad gestures. In Chrome mobile emulation, test the user's actual gesture with the pointer over the top header, and compare root/body computed overflow with Mission. Preserve the one-row toolbar, contained horizontal table scrolling, and shared vertical workspace scroller while doing so.

Avoid these regressions when adjusting the mobile frame:

- Do not put the transformed closed RTL drawer in a viewport-fixed position outside the clipped app shell.
- Do not clip `html` or `body` or disable root overscroll to solve drawer width; contain the drawer and page content instead.
- Do not apply a Systems-only `overflow-hidden` to `[data-workspace-main]`; it breaks the shared page scrolling behavior.
- Do not infer touchpad behavior from the pointer drag cursor or handler alone. Verify native wheel/overscroll behavior separately.
