# backend/realtime (v21 layout)

- `server.mjs` = composition root (HTTP + Socket.IO + PG LISTEN/NOTIFY)
- `src/routes/*` = route handlers (no business rules)
- `src/domain/*` = POS business logic (tickets, payments, catalog)
- `src/db/*` = db helpers

Goal: stable contracts + scalable codebase.
