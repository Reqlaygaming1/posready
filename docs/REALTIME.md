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

## Catalog
- `GET /catalog` — categories + products (DB-driven tiles)

## Favorites
- `GET /favorites`
- `POST /favorites/toggle` { product_id }

## Catalog modes
- `GET /catalog?mode=favorites`
- `GET /catalog?mode=top`

## Ticket line controls (v18)
- `POST /ticket/line/inc` { line_id }
- `POST /ticket/line/dec` { line_id }
- `POST /ticket/line/remove` { line_id }
- `POST /ticket/line/note` { line_id, note }

## Payments (v19)
- `POST /ticket/pay` { ticket_id, method, amount }
- `GET /ticket/payment-status?ticket_id=...`

## Table events (v20)
- `table.updated` emitted when table status is changed by DB triggers.

## v21 event contracts
Event names are centralized in `backend/realtime/src/events.mjs`.
Keep payloads backward compatible; version major changes explicitly.
