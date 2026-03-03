# POSREADY — Realtime

## Postgres → Socket.IO pipeline
- Postgres triggers send `NOTIFY pos_table_events, <json>`
- Backend listens with `LISTEN pos_table_events`
- Backend emits to clients:
  - `io.to("venue:default").emit("pos:event", payload)`

## Important endpoints
- `GET /snapshot?area=Restaurant` — initial state for tableplan
- `GET /ticket/by-table?table_id=12` — get or create open ticket + lines
- `POST /ticket/add-line` — add line to open ticket for a table

## Event types
- `ticket.summary`
  - `{ type, table_id, ticket: { id, guests, opened_at, total_amount } | null }`
