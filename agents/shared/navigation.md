# Sidebar navigation

- Show the selected submenu item with the same solid theme-primary capsule used for the selected module in the first sidebar column.
- Keep the selected submenu item's text and index black in both light and dark themes.
- When the first sidebar column is collapsed, show the module title at the top of the second column in a rounded capsule, vertically centered like its submenu entries. On the module landing page, fill it with the solid primary color and black text.
- In the collapsed-sidebar second column, do not draw a divider beneath the module title; keep the space from its capsule to the first submenu equal to the gap between submenu items. Implement this in `src/components/layout/sidebar.tsx`.
- Keep the module title capsule and submenu capsules at the same height in the second column. Remove heading padding that clips the capsule within its capped height.
- On hover, highlight either column's unselected navigation capsule outline, text, and any icon or index with the theme's primary color. Use `--background` for the capsule surface, matching the authenticated top-header icon hover so it darkens slightly against the sidebar surface. Define this in scoped global CSS on `.sidebar-nav-item`, rather than relying only on utility classes. Preserve the selected item's solid capsule and readable foreground.
- Reuse the `.sidebar-nav-item` hover and selected styles for province options in the top-header dropdown, including the primary capsule, selected text/checkmark color, and numbered option color. Keep this menu visually consistent with the sidebar in both themes.
- **Approved sidebar capsule design (2026-11-26):** The module title capsule at the top of the second column is approved as vertically centered, rounded, and the same height as submenu capsules, with no clipping. Preserve this exact layout and hover behavior; change it only when the user explicitly requests a change.
- When the sidebar is collapsed, reduce the excess space above the second-column module title slightly and use the stronger border token for its divider so the line reads clearly.
- Center the module landing title horizontally inside its capsule in the second column, consistently for every module. Keep submenu item alignment unchanged.

## Current implementation reference

- Sidebar module and submenu states: `src/components/layout/sidebar.tsx` and `.sidebar-nav-item` rules in `src/app/globals.css`.
- Selected submenu and module-landing foreground: `src/app/globals.css` (`.sidebar-subitem-selected`, `.sidebar-module-landing-selected`).
