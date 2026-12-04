# Frontend folder map

| Path | Purpose |
| --- | --- |
| `src/` | Application source code. |
| `public/` | Static assets shipped with the frontend. |
| `scripts/` | Build, publishing, and maintenance scripts. |
| `agents/` | Project-specific operating instructions. |
| `docs/` | Architecture and project documentation. |
| `node_modules/` | Locally installed dependencies; ignored by Git. |
| `.next/` | Local Next.js output when running development locally; ignored by Git. |
| `.retired/` | Retired application modules kept for reference. |

The Windows server release is a complete copied project workspace under `C:\projects\rahyar\rahyar-ops\frontend\build\active`. Staging and rollback snapshots also stay under `rahyar-ops`; no server build, log, or backup junction belongs in this source checkout.
