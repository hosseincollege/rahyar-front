# Legacy Projects page

The Projects page remains available through its existing direct route, but it is intentionally omitted from Settings navigation. Keep project data and page behavior intact unless the user separately asks to remove the Projects feature itself.

- Keep project search input responsive while typing; do not synchronously couple each keystroke to a large table render.
- Preserve current project fields, labels, order, and layout unless explicitly requested.
