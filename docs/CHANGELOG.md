# Changelog

## v21.1 (Migration hotfix)
- Fixed migration 17_ticket_close_table_idle.sql (drop/recreate functions to avoid parameter rename error)

## v21 (Backend architecture refactor)
- Refactored backend/realtime into src/{routes,domain,db}
- Centralized event names (contract-first)
- Added shared/types starter (not yet enforced)
- No behavior changes (same endpoints)

## v20.1 (Payment buttons hotfix)
- Fixed payment modal buttons (robust amount-to-pay + click handling)
- Refresh payment status when opening modal and after line updates

## v20 (Full cycle: close -> idle)
- Ticket close sets table status to idle
- Added tickets.status trigger emitting table.updated + ticket.summary
- Tableplan refetches snapshot on table.updated

## v19 (Payments + ticket close)
- Added payments table + close trigger when paid >= total
- Added endpoints: /ticket/pay, /ticket/payment-status, /ticket/close
- Added payment modal (Cash/Kaart/Bancontact + partial)

## v18 (Ticket line controls)
- Add +/-/remove controls for ticket lines
- Notes per line (stored in ticket_lines.note)
- New endpoints: /ticket/line/inc, /dec, /remove, /note

## v17.1 (Hotfix)
- Restored orderscreen rendering (keeps v17 backend + migrations)
- Temporarily disables Favorites/Top UI toggles (endpoints remain)

## v17 (Favorites + Top)
- Added favorites (DB): favorite_products + endpoints
- Added ticket_lines.product_id to enable sales stats
- /catalog supports mode=all|favorites|top
- Orderscreen: All / ★ / Top toggles + right-click tile to favorite

## v16 (Product catalog)
- Added DB product catalog: vat_rates, product_categories, products
- Added /catalog endpoint
- Orderscreen tiles are DB-driven (keeps pixel-perfect layout)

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
