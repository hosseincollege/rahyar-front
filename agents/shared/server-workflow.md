# Windows server workflow

## Default target

- Unless the user explicitly requests local development or Vercel, make Rahyar code changes visible on the Windows server site they use: `https://rahyar-erp.ir`.
- The project has three separate targets: local development (frontend/API ports `3015`/`3016`), Vercel, and the Windows server (frontend/API ports `3115`/`3116`). Do not assume a change in one target appears in another.
- Caddy routes `rahyar-erp.ir` to the Rahyar frontend on `127.0.0.1:3115` and `api.rahyar-erp.ir` to the Rahyar API on `127.0.0.1:3116`. The frontend's Windows server build output is `.next-server`.

## What updates the server

- The running server serves its built files and processes; it does not fetch the latest GitHub source for each request. A commit or push by itself is not a Windows server deployment.
- For frontend changes, build with `npm run build:server`, restart the Rahyar frontend process on port `3115`, and verify the result from `https://rahyar-erp.ir` (and `http://127.0.0.1:3115` when useful).
- For backend changes, build the backend production output with its `npm run build`, restart only the Rahyar API process on port `3116`, and verify the affected API or feature through the public site.
- Keep Caddy, the other Rahyar service, and the database running during an ordinary single-service deployment. Database migrations and data changes require their own review and must preserve existing data.
- `C:\projects\start-erp-server.ps1` starts services whose ports are free and skips services already listening. It is a startup helper, not a deployment or restart command; do not run it expecting an existing process to load a new build.

## Deployment checks

- Inspect Git status and diffs before building. Preserve unrelated work and do not include unrelated dirty source in a server build; use an isolated worktree if needed.
- Restart only after the relevant build succeeds. Confirm that the server process is listening and the public route responds with the new asset/build or requested behavior before saying the change is live.
- If the served build is correct but a browser still shows old UI, investigate that browser's cached document/assets or service worker. Do not claim success based only on a source edit, local preview, GitHub push, Vercel result, or browser refresh instruction.
- GitHub push and Vercel deployment are separate from the default Windows server workflow. Do not push or deploy to Vercel unless the user asks.
