# KDS (Kitchen Display System) – v24

## Purpose
A minimal kitchen screen showing open items per table with simple statuses.

## Data model
`ticket_lines` gains:
- `kds_status`: new | in_progress | ready | served | void
- `sent_to_kitchen_at`: timestamp
- `kds_station`: kitchen | bar (simple routing)

## Endpoints
- `GET /kds/queue?station=kitchen`
- `POST /kds/line/status` { line_id, status }
- `POST /kds/ticket/serve` { ticket_id }

## UI
In the desktop app you can switch **POS** ↔ **Keuken** from the top bar.
