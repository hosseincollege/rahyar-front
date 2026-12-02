# Module source layout

Keep product modules grouped by name in both repositories. Workflow is a Rahyar-specific addition alongside Rahcom, Documents, Settings, and Development.

- Frontend module route trees live directly in `src/app/(workspace)/rahcom/`, `documents/`, `workflow/`, `settings/`, and `development/`. Keep `(workspace)` as the shared authenticated shell boundary; do not add parenthesized module folders or duplicate module-name nesting.
- Preserve existing public URLs when moving pages. Documents workflows at `/rahcom/bill-identifiers`, `/rahcom/inventory`, `/rahcom/invoices`, and `/rahcom/sites` live under `documents/rahcom/`; `next.config.ts` rewrites those URLs internally and their nested layout keeps `RahcomProvinceGate` applied.
- Backend module roots are `src/rahcom/`, `src/documents/`, `src/settings/`, and `src/development/`. `src/core/` remains shared infrastructure.
- Put system endpoints under `src/rahcom/system/`, the reusable workflow engine and per-process definitions under `src/documents/workflows/`, employee trip requests under `src/documents/business-trips/`, and announcements under `src/settings/notifications/`.

Update this rule and `ARCHITECTURE.md` when module ownership changes. Keep APIs, permissions, and URL behavior stable during source-only reorganizations.
