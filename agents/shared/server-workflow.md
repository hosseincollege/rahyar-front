# Windows server workflow

## Default target

- Use [`../../ENVIRONMENTS.md`](../../ENVIRONMENTS.md) as the short user-facing map of local, Vercel, and Windows server targets. The Windows ports are internal Caddy upstreams, not alternatives to local development ports.
- Unless the user explicitly requests local development or Vercel, make Rahyar code changes visible on the Windows server site they use: `https://rahyar-erp.ir`.
- The project has three separate targets: local development (frontend/API ports `3015`/`3016`), Vercel, and the Windows server (frontend/API ports `3115`/`3116`). Do not assume a change in one target appears in another.
- Caddy routes `rahyar-erp.ir` to the Rahyar frontend on `127.0.0.1:3115` and `api.rahyar-erp.ir` to the Rahyar API on `127.0.0.1:3116`. The frontend's Windows server build output is `.next-server`.

## What updates the server

- The running server serves its built files and processes; it does not fetch the latest GitHub source for each request. A commit or push by itself is not a Windows server deployment.
- For frontend changes, build with `npm run build:server`, restart the Rahyar frontend process on port `3115`, and verify the result from `https://rahyar-erp.ir` (and `http://127.0.0.1:3115` when useful).
- From PowerShell, publish frontend changes with `npm.cmd run publish:server` in `rahyar-front`; `npm` may resolve to the blocked `npm.ps1` shim when script execution is disabled. The publisher builds to an isolated staging directory, checks the Development routes, keeps a rollback copy, swaps the build while the old process is stopped, restarts the frontend, and checks the local login page. If that command fails, it restores the previous build and reports the log path.
- For backend changes, never build directly into `dist` while the API on port `3116` is running. Generate Prisma, compile to a unique `.dist-stage-<timestamp>` directory with `npx tsc --project tsconfig.build.json --outDir <stage>`, copy `src/rahcom/data/uso-sites.json` to the matching staged path, and compare staged/live file lists plus the data-asset hash. Then stop only the verified Rahyar API process, move the previous `dist` into `dist-backups/` with a clear Persian rollback name, install the staged output, restart with `npm.cmd run start:server`, and verify an API health route plus the affected authenticated endpoint. Ignore staging and rollback directories in the backend `.gitignore`.
- Keep Caddy, the other Rahyar service, and the database running during an ordinary single-service deployment. Database migrations and data changes require their own review and must preserve existing data.
- `C:\projects\start-erp-server.ps1` starts services whose ports are free and skips services already listening. It is a startup helper, not a deployment or restart command; do not run it expecting an existing process to load a new build.

## Deployment checks

- Inspect Git status and diffs before building. Preserve unrelated work and do not include unrelated dirty source in a server build; use an isolated worktree if needed.
- Restart only after the relevant build succeeds. Confirm that the server process is listening and the public route responds with the new asset/build or requested behavior before saying the change is live.
- If the served build is correct but a browser still shows old UI, investigate that browser's cached document/assets or service worker. Do not claim success based only on a source edit, local preview, GitHub push, Vercel result, or browser refresh instruction.
- GitHub push and Vercel deployment are separate from the default Windows server workflow. Do not push or deploy to Vercel unless the user asks.

## Preserve the published working baseline

- Treat the latest user-approved and published Rahyar behavior as the baseline for every follow-up change. A deployment must carry that baseline forward; never rebuild from an older checkout or overwrite newer workspace changes with `HEAD`, a stale worktree, or an older server build.
- Before building, inspect both frontend and backend working trees and identify the complete set of user-requested changes that must ship. If using an isolated worktree, explicitly bring over every required change from the active workspace and verify feature entry points (routes, navigation, overview widgets, and API handlers) are present before building.
- Do not discard or reset unrelated dirty workspace changes to make a deployment easier. Build from a reviewed snapshot that preserves the current approved product state, and make only the requested changes on top of it.
- After restart, verify the specific previously published features as well as the new change on the public site. If a feature disappears, restore its code and navigation from the latest approved source before completing the deployment.
- When a user reports a regression after publishing, treat it as a deployment-baseline failure: compare the live build with the active source, restore the missing behavior, and update this guide or the relevant topic when the cause reveals a repeatable workflow gap.

## Prevent stale or mixed server releases

- Treat a disappearing Development menu item or a change that appears to revert as a release-state problem until source, built output, running process, and the public page have been compared. A route existing in source alone does not prove it is in the release.
- `C:\projects\start-erp-server.ps1` is only a startup helper. When ports `3115` or `3116` are already occupied, it skips those services; running it does not deploy, rebuild, or restart Rahyar. Check the owning process and its logs instead of treating a successful helper run as deployment evidence.
- For the frontend on the Windows server, run `npm.cmd run publish:server` from `rahyar-front`. The earlier failed publish attempts were caused by TypeScript loading stale generated route declarations from previous builds and archived output folders; keep generated build folders excluded in `tsconfig.json`. A publish build must run in a unique staging directory, validate the Development route manifest, and only then replace `.next-server`.
- A release must leave `tsconfig.json` and `next-env.d.ts` byte-for-byte as they were before the staged build. Next can write the temporary `distDir` into generated route declarations; restore the original files in a `finally` path even when the build fails, so publishing cannot leave the workspace configured for a temporary output folder.
- The frontend server reads `.next-server`. Do not run a production build into that directory while the live frontend is serving it. Build a staged release from a reviewed checkout that contains the full approved baseline, verify its route manifest includes every existing Development page, then stop the old frontend, retain its output for rollback, install the staged output, and start the intended server command. Apply the same build-then-swap sequence to backend `dist`; never overwrite output under a running process.
- After startup, verify the listening PID, startup log, public HTML, and the specific menu links and pages against that same release. For Development, check `/development/site-visits`, `/development/design-specs`, and `/development/backups`. Confirm the visitor page label and saved menu visibility through the authenticated UI before editing routes or translations; organization display settings can intentionally hide individual navigation items.
- If the browser reports a Next.js Server Reference or asset/build mismatch, treat the page and server as different release generations: finish the release swap, restart the matching process, then reload and verify the public page before making another source edit. Do not report a change as published based only on a local build or a startup-helper log.
- Keep `.next-server` as the active frontend build directory. Name every retained build or rollback copy in clear Persian so its purpose is obvious; use `نسخه-پشتیبان` or `نسخه-بازگشت`, followed by the affected feature when relevant, then the Jalali date and Tehran local time: `__تاریخ-۱۴۰۵-۰۹-۰۹__ساعت-۱۹-۳۰-۰۰`. Convert the timestamp with the `Iran Standard Time` timezone and `PersianCalendar`; do not use Gregorian/UTC dates in these folder names. Never rename or archive the active `.next-server` as if it were a backup.
- Keep generated release archives excluded from Git. When naming convention changes, update `.gitignore` at the same time so retained build folders do not appear as project source or get accidentally committed.
