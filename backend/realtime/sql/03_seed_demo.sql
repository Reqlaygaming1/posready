insert into tables (id, area, status, guests, opened_at, total_amount)
values
  (12,'Restaurant','active',4, now() - interval '84 minutes', 124.50),
  (7,'Restaurant','info',4, now() - interval '326 minutes', 86.50),
  (3,'Restaurant','danger',2, now() - interval '534 minutes', 42.00),
  (10,'Restaurant','warning',6, now() - interval '75 minutes', 208.75),
  (16,'Restaurant','warning',4, now() - interval '118 minutes', 87.00)
on conflict (id) do update set
  status=excluded.status,
  guests=excluded.guests,
  opened_at=excluded.opened_at,
  total_amount=excluded.total_amount,
  updated_at=now();
