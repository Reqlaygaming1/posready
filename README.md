# POSREADY (Enterprise) — Dev Setup

## Prereqs
- Node.js (LTS)
- PostgreSQL running locally

## 1) Configure env
Copy `.env.example` and set `DATABASE_URL` (or set env var in PowerShell):
```powershell
$env:DATABASE_URL="postgres://postgres:YOUR_PASSWORD@localhost:5432/posdb"
```

## 2) Install
```bash
npm install
npm run install:all
```

## 3) Database migrations
Run the SQL files in `database/migrations/` in order (see `docs/DATABASE.md`).

## 4) Run (web + realtime)
```bash
npm run dev:all
```

- Desktop UI: http://localhost:5173
- Realtime backend: http://localhost:4000

## Docs
See `docs/ARCHITECTURE.md` and `docs/CHANGELOG.md`.

## Database migrations (auto)
Run once after setting DATABASE_URL:
```bash
npm run db:migrate
```
Check status:
```bash
npm run db:status
```

## Catalog (v16)
After running migrations, products come from DB.
Endpoint:
- GET http://localhost:4000/catalog

Run:
```bash
npm run db:migrate
```

## v17 (Favorites + Top)
- Right-click a product tile to toggle favorite (★)
- Use mode buttons: All / ★ / Top
- Run migrations again:
```bash
npm run db:migrate
```

## v18 (Ticket line controls)
- Click a line to select
- Use buttons: − / + / Note / ×
- Run migrations:
```bash
npm run db:migrate
```

## v19 (Payments)
- Click **Betaal Nu** → payment modal
- Cash/Kaart/Bancontact pay remaining
- Deelbetaling supported
- Run migrations:
```bash
npm run db:migrate
```

## v20 (Full cycle)
- Paying closes ticket (when paid >= total)
- Closing ticket sets table back to idle and updates tableplan realtime
- Run migrations:
```bash
npm run db:migrate
```

## v22 (API validation)
See `docs/API_ERRORS.md` for error codes and response shape.

## v23 (Tests)
Run backend unit tests:
```bash
npm run test:backend
```

## v23.1
- Test harness fix (client query call logging)

## v24 (KDS)
Switch to **Keuken** view to see the KDS queue.
Run migrations:
```bash
npm run db:migrate
```
