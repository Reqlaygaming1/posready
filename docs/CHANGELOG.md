# Changelog

## v24.15 (Grid spacing + table 0 support)
- Orderscreen: fixed product tile spacing (fixed-size grid columns to avoid large gaps)
- Orderscreen: restored tile color classes (tile-mint/pink/lavender/steel)
- Backend: allow table_id = 0 for /ticket/by-table and /ticket/add-line (demo mode)
- Orderscreen: implemented right-click favorite toggle (/favorites/toggle)

## v24.14 (Auto-scale + resolution presets)
- Added automatic UI scaling based on window resolution (CSS var --ui-scale)
- Automatically selects a layout preset (1024x768 / 1366x768 / 1920x1080) via :root[data-preset]

## v24.13 (OrderScreen navigation hotfix)
- OrderScreen: fixed runtime crash by wiring sidebar "Tafelplan" button to onBack instead of undefined props

## v24.12 (Catalog + OrderScreen hotfix)
- Fixed /catalog validation when query params are missing (null → undefined so Zod defaults apply)
- OrderScreen: request /catalog with explicit mode+limit and removed leftover props.tableId references

## v24.11 (UI hotfix)
- Fixed Tafelplan SideItem: destructure props (icon/label/active/onClick) to stop runtime crashes

## v24.10 (UI hotfix)
- Added module-scope `active=false` fallback to prevent SideItem ReferenceError

## v24.9 (UI hotfix)
- Fixed Tafelplan SideItem crash: undefined `active` (added active prop default)

## v24.8 (UI hotfix)
- Fixed Tafelplan crash: undefined onGoOrders reference (alias to onOpenTable)

## v24.7 (UI hotfix)
- Fixed Tafelplan crash: removed undefined `props` reference and wired `onOpenTable` callback

## v24.6 (Payments route hotfix)
- Fixed payments route imports (use domain.pay) and restored original endpoints (/ticket/*)

## v24.5 (Route syntax hotfix)
- Fixed payments route try/catch syntax error

## v24.4 (Route syntax hotfix)
- Fixed tickets route try/catch syntax error

## v24.3 (Route syntax hotfix)
- Fixed favorites route duplicate variable declaration

## v24.2 (Route syntax hotfix)
- Fixed catalog route try/catch syntax error

## v24.1 (KDS build hotfix)
- Fixed snapshot route try/catch syntax
- Fixed App.tsx view switch build error
- Added clean navigation props between Tafelplan and OrderScreen

## v24 (KDS minimal)
- Added KDS queue (ticket_lines.kds_status/station/sent)
- Added backend endpoints: /kds/queue, /kds/line/status, /kds/ticket/serve
- Added Kitchen screen in desktop app

## v23.1 (Test harness hotfix)
- Fixed fake DB pool to always record client query calls (decLine tests)

## v23 (Unit tests)
- Added backend unit tests using node:test (domain + validation)
- Added docs/TESTING.md
- Added root scripts: test:backend

## v22 (Validation + error codes)
- Added Zod validation for API inputs
- Consistent error shape: {ok:false, code, message, details}
- Central sendError handler
- Added docs/API_ERRORS.md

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
