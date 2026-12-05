# Top header

- Keep the authenticated top-header search in its approved position and preserve its existing search, suggestion, and clear behavior.
- Show a magnifying-glass icon inside the search field.
- On hover, highlight the search outline, magnifying-glass icon, and placeholder with the theme's primary color, and give the whole capsule the same dark, neutral `--background` surface as neighboring header controls. Keep the entered text in the normal foreground color.
- While the search input is focused, highlight only the capsule border in the theme's primary color. Do not add an inset ring or change the capsule surface; use this same border-only focus treatment for all text-entry fields and search capsules throughout the app.
- On hover, highlight the account capsule outline with the theme's primary color, matching the search capsule. Preserve its existing active-state styling.
- When the account-switcher menu is open, keep its trigger in the same solid primary/black active state as the open province selector, including while hovered. Apply the closed-state hover style only when the menu is closed.
- Match the account profile capsule to the province capsule: 36px high with `rounded-xl` corners on desktop and mobile. Make the 36px avatar circle overlap the capsule border so it fills the capsule height and visually joins the profile capsule; keep its fallback User icon at 25px, matching the adjacent 25px help icon.
- Keep the top-header province menu compact, with each province shown on one line and its list number. Keep the selected province easy to identify and the menu scoped to the top-header province selector.
- Keep the Latin “Rahyar” label in the normal foreground by default. On desktop, hover over the centered brand capsule highlights both brand labels with the theme's primary color and uses the same `--background` surface as neighboring header icons, with a primary outline, in both themes. On mobile, show only the logo in a compact circle and apply that same hover surface and outline to the circle.
- Render the account avatar's fallback initial in black on its primary-colored circle.
- On mobile, keep the toolbar-label/help toggle out of the main header row and put its question-mark icon in the three-dot menu as a labeled toggle. Keep the desktop control in the header.
- In the Persian mobile three-dot menu, use the short labels «حساب‌ها», «استان‌ها», «پروفایل», and «حالت». Keep the existing «راهنما» toggle.
- The Form / Command / AI header control selects the workspace mode. Its accessible label and tooltip must identify the workspace mode and current option, never call the control “Quick mission entry.” On mobile, list the same three modes in the three-dot menu. Follow [workspace-modes.md](workspace-modes.md) for the full behavior contract.
- Keep custom pointer-drag elasticity separate from native wheel/trackpad overscroll. A pointer handler only covers pointer drags; two-finger laptop trackpad gestures over the header must be allowed to bubble to the document so the browser can provide its normal elastic boundary response. Do not clip the document root or disable its overscroll to constrain an individual page; fix that page's overflow source within its shell.
- Keep the field background and other header controls consistent with the active theme. Do not recolor the query text on hover.
- The shared Rahcom date starts on today's Tehran-local Jalali date when Rahcom is first opened in a browser tab session. Keep a date the user selects while moving between Rahcom pages in that session; start a new tab session on today again.
- The organization name in the desktop brand capsule comes from organization settings. For the current Rahyar organization, display the legacy name «مدیر سیستم» as «های وب»; keep other organization names dynamic. After the Development > Test Data > Settings action updates the organization, refresh the header branding.
- Keep the browser tab favicon visually identical to the header road logo in `public/rahyar-road-header.png`; update the favicon assets and cache-bust the metadata URL when changing that logo.

## Current implementation reference

- Header search: `src/components/layout/top-header.tsx`.
- Header search and account capsule hover outlines: `src/app/globals.css`; account capsule and avatar sizing: `src/components/layout/top-header.tsx` (`#user-profile-header-btn`).
- Shared Rahcom date state and per-session default: `src/app/(workspace)/rahcom/_shared/rahcom-date.ts`.
