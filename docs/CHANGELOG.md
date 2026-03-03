# Changelog

## v15 (Repo tooling)
- Added .gitignore, .editorconfig, .nvmrc
- Added migration runner: `npm run db:migrate` (tracks applied files)
- Root npm workspaces for apps/backend

## v14 (Enterprise restructure)
- Introduced enterprise folder layout: `apps/`, `backend/`, `database/`, `docs/`
- Added technical docs: Architecture, Database, Realtime, Ticket lifecycle
- Root orchestrator scripts: `npm run dev:all`

## v13
- Orderscreen restored to pixel-perfect v11 layout (DB-backed, realtime)

## v12
- Table → Order linking (open table → load ticket + lines)

## v11
- Tickets + ticket_lines schema + snapshot totals + ticket.summary events
