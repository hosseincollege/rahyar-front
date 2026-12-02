# Rahyar project preference guide

This is the shared preference index for the whole Rahyar project, including frontend and backend work. The `AGENTS.md` in the frontend directory is the single project-wide agent guide; do not create separate frontend or backend agent guides. Current topics are grouped by the frontend modules and shared UI. Read the relevant topic before changing that area, and add durable preferences for other project domains here under `agents/` as they arise.

The default target for requested Rahyar code changes is the Windows server site. GitHub and Vercel do not update that server automatically. Follow [the server workflow](shared/server-workflow.md), and use local or Vercel only when the user explicitly names that target.

## Modules

- [Rahcom](rahcom/README.md)
- [Documents](documents/README.md)
- [Settings](settings/README.md)
- [Development](development/README.md)
- [Workflow engine](workflows/README.md)
- [Shared UI](shared/README.md): theme, shell, top header, and behavior used across modules.

Each navigation option has its own same-named Markdown file in its module folder. Keep the index in sync when navigation options change. If a newer explicit preference replaces an older one, update the existing note so there is one current rule. These notes record user intent; they do not authorize unrelated changes.
- [Module source layout](shared/module-structure.md): frontend route groups and backend module roots.
