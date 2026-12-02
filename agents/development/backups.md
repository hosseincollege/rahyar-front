# Development — Backups

- Keep the backup mode administrator-controlled and organization-scoped.
- Automatic mode mirrors successful changes from the electricity, inventory, and invoice data services to the persistent backup copy. Manual mode changes only the primary database until an administrator saves a backup from Development > Backups.
- Enabling automatic mode first captures the current data. Keep the backup files outside the application build output; use `RAHYAR_BACKUP_DIR` to point the API at a persistent server location.
- Keep downloads limited to the signed-in administrator's organization. Include invoice attachment bytes when they are available in storage.
- If automatic storage fails, show the failure on the Backups page and keep the primary database write successful so the user does not repeat a completed operation.
