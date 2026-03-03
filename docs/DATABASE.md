# POSREADY — Database

## Migrations location
All SQL migrations live in: `database/migrations/`

Run them in order (first time):
1. `01_tables.sql`
2. `02_notify_trigger.sql`
3. `03_seed_demo.sql`
4. `04_tickets.sql`
5. `05_ticket_lines.sql`
6. `06_notify_ticket_changes.sql`
7. `07_seed_tickets.sql`

## Core tables

### `tables`
Stores table master data + area.
> Status in UI is currently derived from *ticket open time* (see UI logic).

### `tickets`
One active/open ticket per table (in practice).

### `ticket_lines`
Order lines inside a ticket.

## Realtime notifications
Triggers emit JSON to `pg_notify('pos_table_events', payload)`.
The backend forwards that to Socket.IO.

## Product catalog (v16)

### `vat_rates`
VAT rates used for pricing/tax.

### `product_categories`
Tabs in the UI.

### `products`
Products shown as tiles in the orderscreen.

## Payments (v19)

### `payments`
Stores payments per ticket (method + amount). Trigger closes ticket when paid >= total.

## Table status updates (v20)
When tickets.status changes to open/closed, a DB trigger updates tables.status and emits NOTIFY events.
