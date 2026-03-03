-- Ticket lines (artikelen)
create table if not exists ticket_lines (
  id            bigserial primary key,
  ticket_id     bigint not null references tickets(id) on delete cascade,
  product_name  text not null,
  qty           int not null default 1 check (qty > 0),
  unit_price    numeric(10,2) not null default 0,
  note          text,
  created_at    timestamptz not null default now()
);

create index if not exists idx_ticket_lines_ticket on ticket_lines(ticket_id);
