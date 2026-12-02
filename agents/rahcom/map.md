# Rahcom — Map

# Rahcom — Map

- Keep the incident visibility toggle consistent with Daily Traffic and Solar Daily. It is active by default and classifies incidents from the imported traffic snapshot using its marked incident fields; preserve `rahcom-show-incidents`.
- Keep toolbar controls at 36px and the gap to page content at 12px. Keep map toolbar controls vertically centered to the Systems count capsule height.
- System detail popup order: system code, system name, axis name, axis code, then coordinate copy, edit when permitted, route, and history actions.
- On mobile, preserve native vertical touch panning and the approved resisted horizontal TopHeader drag interaction.
- The “show system on map” action from any system information popup opens the Map page with that system code in the search capsule and filters the map to that system. When already on Map, update the search and map in place without reloading or navigating again.
- At displayed zoom level 6, when no source filter or map search is active, nearby system markers sharing the same first three digits show one localized three-digit prefix label per nearby group. At level 7 and above, show each complete system code. When any source filter or map search is active, retain the existing complete-code labels.
