# Development — Site visits

# Development — Site visits

- Keep visitor and session details behind the existing development access checks.
- Preserve search, date-range, paging, and detail behavior unless the user requests a specific change.
- Keep sensitive visitor data within Rahyar's own project and runtime resources.
- Record visit analytics on the Windows production server (API port `3116`) and supported Vercel deployments. Keep local development and Vercel development deployments disabled.
- The visitor analytics tables are managed by the existing Prisma migrations; check migration status before changing the database schema.
