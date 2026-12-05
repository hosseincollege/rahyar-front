# Development — Test data

# Development — Test data

- Keep test-data actions behind the existing development access checks.
- Make destructive or bulk data actions clear in the UI and keep test fixtures separate from production data.
- Preserve Rahyar's independent database and environment; never point utilities at ERP resources.
- Keep generated Isfahan test-account credentials synchronized with their account definition. Normalize the legacy Beiranvand username to the configured lowercase username on reseed, find the existing legacy record instead of creating a duplicate, and update its password hash when that account's configured password changes.
