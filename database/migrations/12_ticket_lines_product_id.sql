-- Add product_id to ticket_lines to support stats / favorites links
alter table ticket_lines
  add column if not exists product_id bigint references products(id) on delete set null;

create index if not exists idx_ticket_lines_product_id on ticket_lines(product_id);

-- Best-effort backfill by name match (demo-safe)
update ticket_lines tl
set product_id = p.id
from products p
where tl.product_id is null
  and tl.product_name = p.name;
