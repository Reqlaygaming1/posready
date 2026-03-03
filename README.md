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
