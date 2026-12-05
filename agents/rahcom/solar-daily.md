# Rahcom — Solar daily

# Rahcom — Solar daily

- Preserve the approved column order: CRM real-time traffic follows system name; axis code and announced/zone axis follow outage days; keep all other columns in their current positions.
- Keep sticky headers opaque and rows at 36px. Preserve labels, order, and current row behavior.
- Keep a short Solar table content-sized. Keep its bounded frame shrinkable in the page flex layout so long tables scroll inside the table viewport instead of expanding the page; account for the toolbar and any open form.
- Keep the incident visibility toggle consistent with Map and Daily Traffic. It is active by default, uses imported traffic-list incident fields, and preserves `rahcom-show-incidents`.
- Keep toolbar controls 36px high with a 12px gap before content. At the vertical edge of the table, allow scrolling to continue to the page.
- In the add/edit snapshot form, keep the test-data action and the explicit “Fill from extension” action. The extension action reads only the paired or most recently accessed open SolarWinds Esfahan > Rahcom Down and Unreachable lists, fills the two preview text boxes locally, and never saves the snapshot; the user must review and click Save. Reject data if the selected Rahyar province is not Isfahan, and show clear messages for disconnected tabs, expired SolarWinds login, or an unavailable extension.
