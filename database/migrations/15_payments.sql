create table if not exists payments (
  id          bigserial primary key,
  ticket_id   bigint not null references tickets(id) on delete cascade,
  method      text not null, -- cash | card | bancontact | voucher | other
  amount      numeric(10,2) not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists idx_payments_ticket on payments(ticket_id);
