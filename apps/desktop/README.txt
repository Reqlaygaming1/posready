POS Orderscherm Demo (localhost)

1) Installeer Node.js (LTS)
2) Open een terminal in deze map
3) Run:
     npm install
     npm run dev

4) Open in je browser:
     http://localhost:5173

Resolutie testen:
- Gebruik de dropdown bovenaan (Auto / 1024×768 / 1366×768 / 1920×1080)
- Voor echte 1:1 pixel test: zet je scherm/resolutie (of devtools device emulation) gelijk aan het preset.

Logo:
- Plaats je logo als: public/logo.png
- Vervang in src/components/OrderScreen.tsx de brandMark door:
    <img src="/logo.png" className="logo" alt="Logo" />

===============================
Realtime tafelstatus (PostgreSQL + Socket.IO)
===============================

1) Zorg dat PostgreSQL draait en maak een database (bv. posdb).
2) Run de SQL scripts (in volgorde):
   - realtime/sql/01_tables.sql
   - realtime/sql/02_notify_trigger.sql
   - realtime/sql/03_seed_demo.sql

3) Install & start alles (frontend + realtime server):
   npm install
   npm --prefix realtime install

   Windows PowerShell:
     $env:DATABASE_URL="postgres://USER:PASS@localhost:5432/posdb"
   macOS/Linux:
     export DATABASE_URL="postgres://USER:PASS@localhost:5432/posdb"

   npm run dev:all

4) Test realtime:
   In Postgres:
     update tables set status='warning', total_amount=199.99, updated_at=now() where id=12;

   Je ziet de update direct live in het tafelplan.

---
Initial snapshot (professioneel)
---
De UI laadt nu eerst de actuele tafelstatus via:
  http://localhost:4000/snapshot
Daarna schakelt hij over op realtime updates via Postgres LISTEN/NOTIFY + Socket.IO.

===============================
Tickets + orderlijnen (DB schema) + snapshot totals
===============================

Run deze extra SQL scripts (na 01/02/03):
   - realtime/sql/04_tickets.sql
   - realtime/sql/05_ticket_lines.sql
   - realtime/sql/06_notify_ticket_changes.sql
   - realtime/sql/07_seed_tickets.sql

Snapshot bevat nu totals per open ticket:
  http://localhost:4000/snapshot?area=Restaurant

Demo: voeg een lijn toe (triggert realtime update):
  POST http://localhost:4000/demo/add-line
  Body JSON:
    { "table_id": 12, "product_name": "Coca Cola", "qty": 1, "unit_price": 3.2 }

===============================
v12: Tafel -> Orderscherm (ticket + lijnen laden)
===============================

Nieuwe endpoints:
  GET  /ticket/by-table?table_id=12
  POST /ticket/add-line   { table_id, product_name, qty, unit_price }

Flow:
  - Klik tafel in tafelplan
  - Klik "Open order" rechts
  - Orderscherm laadt ticket + lijnen uit DB
  - Klik artikel -> schrijft lijn naar DB -> updates meteen in orderscherm én tafelplan (realtime)

===============================
v13: Orderscherm pixel-perfect terug (v11 layout)
===============================
Visueel is het orderscherm terug 1:1 zoals v11, maar met DB ticket + lijnen + realtime.

