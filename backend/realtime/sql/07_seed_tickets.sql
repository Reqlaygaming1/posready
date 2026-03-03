-- Create/refresh demo open tickets and lines for existing tables
-- Requires: tables already seeded (03_seed_demo.sql) + tickets/lines tables

-- Ensure tables exist
insert into tables (id, area, status, guests, opened_at, total_amount)
values
  (12,'Restaurant','active',4, now() - interval '84 minutes', 0),
  (7,'Restaurant','info',4, now() - interval '326 minutes', 0),
  (3,'Restaurant','danger',2, now() - interval '534 minutes', 0),
  (10,'Restaurant','warning',6, now() - interval '75 minutes', 0),
  (16,'Restaurant','warning',4, now() - interval '118 minutes', 0)
on conflict (id) do nothing;

-- One open ticket per table (demo)
insert into tickets (table_id, status, guests, opened_at)
values
  (12,'open',4, now() - interval '84 minutes'),
  (7,'open',4, now() - interval '326 minutes'),
  (3,'open',2, now() - interval '534 minutes'),
  (10,'open',6, now() - interval '75 minutes'),
  (16,'open',4, now() - interval '118 minutes')
on conflict do nothing;

-- Clear lines for demo tickets (safe-ish)
delete from ticket_lines where ticket_id in (select id from tickets where status='open');

-- Add some lines
insert into ticket_lines (ticket_id, product_name, qty, unit_price)
select id, 'Jupiler', 4, 3.00 from tickets where table_id=12 and status='open'
union all
select id, 'Steak', 2, 26.00 from tickets where table_id=12 and status='open'
union all
select id, 'Merlot', 1, 5.50 from tickets where table_id=7 and status='open'
union all
select id, 'Vispannetje', 2, 21.00 from tickets where table_id=3 and status='open'
union all
select id, 'Dame Blanche', 3, 8.50 from tickets where table_id=10 and status='open'
union all
select id, 'Duvel', 4, 4.50 from tickets where table_id=16 and status='open';
