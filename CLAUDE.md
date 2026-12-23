@AGENTS.md

# General rules

- Always maintain the project structure.
- Always use Tailwind CSS for styling.
- Always create API routes for CRUD operations.
- Always use the design skill when changing the UI.
- Reusable UI components go in `src/components`; page-specific ones go in `src/app/{page}/components`.
- Use [shadcn/ui](https://ui.shadcn.com/) when installing and building components.
- `src/lib` holds utilities and helpers (database connection and the like). `src/app/api` holds API routes.
- Do not change files unless clearly asked to. When intent is ambiguous, answer and recommend first.
- Read relevant files before making claims about them.
- After completing a task that involves tool use, give a short summary of the work done.

## Git commits

- Commit after each completed feature, fix, refactor or docs update, using conventional commit messages (`feat:`, `fix:`, `docs:` ...).
- Before committing: make sure `npm run lint` and `npm run build` pass, review the diff, and never commit secrets or temporary files.
