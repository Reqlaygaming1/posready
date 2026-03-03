# POSREADY — Architecture (v14)

## Stack
- **Frontend (Desktop UI):** Vite + React + TypeScript (`apps/desktop`)
- **Realtime backend:** Node.js + Socket.IO + PostgreSQL LISTEN/NOTIFY (`backend/realtime`)
- **Database:** PostgreSQL (schema + triggers via migrations in `database/migrations`)

## Runtime flow (high level)
1. UI loads **snapshot** from backend:
   - `GET /snapshot?area=Restaurant`
2. UI connects to Socket.IO:
   - joins a venue room (default for now)
3. PostgreSQL triggers emit NOTIFY events to channel `pos_table_events`
4. Backend receives NOTIFY, forwards as Socket event `pos:event`
5. UI updates instantly (table totals / status / ticket view)

## Services
- `apps/desktop` (Vite dev server): `http://localhost:5173`
- `backend/realtime` (HTTP + Socket): `http://localhost:4000`

## Conventions
- Events are versionable objects with `type` field (e.g. `ticket.summary`)
- UI is *pixel-perfect*; avoid changing markup structure in the OrderScreen unless explicitly requested.


## v21: Backend architecture
- `backend/realtime/server.mjs` is now a thin composition root.
- Route handlers live in `backend/realtime/src/routes/*`.
- Business logic lives in `backend/realtime/src/domain/*`.
- DB helpers in `backend/realtime/src/db/*`.


## v22: API validation
Backend routes validate inputs with Zod and return consistent `{ok:false, code, message}` errors.
