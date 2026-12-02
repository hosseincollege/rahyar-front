# Documents — Invoices

# Documents — Invoices

- Keep invoice data and workflows within Rahyar's own product and runtime resources; never reuse ERP data or configuration.
- Preserve Persian/RTL defaults and use shared localization for user-facing text.
- Preserve current labels, column order, and layout unless the user specifically requests a change.
- The Invoices table uses the approved order documented in `docs/as-built/inventory-invoices.txt`. Keep source-message dates/identifiers as provided, leave absent details empty, and keep group-sourced financial records behind the authenticated organization/province-scoped Rahcom API.
- In the Invoices table, show the visible row number first, a separate document details icon second, a separate gallery icon third, and the document number fourth. The details icon opens the information window; either gallery icon opens that document's attachments. Keep the remaining source columns in their current order.
- Keep the invoice toolbar filters after the count in this order: Jalali year, Jalali month names, and beneficiary. An empty filter means all values; apply active filters together to the table, count, and displayed-table export.
- Store every invoice attachment directly under the province's single `Invoices` folder in the project-level `Rahyar Storage` directory, outside `rahyar-front` and `rahyar-back` (for example, `ESF/Invoices`). Do not create category subfolders; retain the image category in the filename and database metadata. Use safe, unique filenames that include the invoice number, attachment category, timestamp, and sanitized original name. Keep only relative storage paths and file metadata in the database; never expose the absolute storage root through the API. Resolve the root through `RAHYAR_STORAGE_ROOT` and keep province/organization authorization on file reads.

- Invoice attachments support exactly four categories: work-start photo, work-end photo, invoice image, and payment receipt. New attachments cannot use an other category.
- The invoice table places its `وضعیت` column after the row number and the two action icons. Until an invoice-specific workflow is defined in the workflow engine, this column mirrors the persisted `وضعیت پرداخت` value; do not present it as an engine-managed workflow state.
- Display invoice document dates as complete Solar Hijri dates. Convert three-digit years such as `405` to `1405`, normalize compact dates such as `405/0825` to `1405/08/25`, and convert valid ISO Gregorian dates with the Persian calendar. Preserve the supplied day for invalid source dates and flag them for review instead of guessing a correction. Normalize dates on invoice reads and restores so the database stays consistent, and keep the project invoice workbook backup normalized too.
