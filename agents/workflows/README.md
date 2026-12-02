# Workflow engine

- The workflow module is generic at the engine layer; keep each business process in its own definition file. The first process is the Isfahan mission flow in `rahyar-back/src/documents/workflows/mission.workflow.ts`.
- Mission stages are registration, mission-owner review, automatic numbering and administrator approval, accounting transfer reference, and payment completion. Return/reject actions end the request with an auditable event.
- Workflow instances and events are organization- and province-scoped in the database. The API determines allowed actions and enforces the assignee; never rely on hidden buttons or client-supplied province alone.
- Starting a workflow creates a new request and does not import old spreadsheet rows. Do not infer approval/payment state for historical missions.
- Accounting transfer and payment are tracked as workflow actions and references. They do not issue an accounting voucher or move money; add such integrations only with an explicit accounting API contract.
- The navigation module can be hidden through Settings > Display Management. Preserve the active organization/province scoping and the process-definition-per-file structure when adding another workflow.
