# Row information windows and editors

- Keep compact and expanded row information views separate from their edit forms under `src/components/windows/`. Use dedicated `*-edit.tsx` files for information, electricity, mission, and site editing; keep field changes controlled by the caller so existing save and permission logic remains authoritative.
- Use the pencil cutouts from the supplied reference image, without its square frame: outline on compact window edit actions and filled on expanded detail edit actions. Keep the two icons visually consistent in size and placement.
- Show the generic copy-all icon and header copy-code icon only in system information windows; mission and site information windows do not need those controls. Keep system copy and its related behavior unchanged.

