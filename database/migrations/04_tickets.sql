-- Tickets (rekening) per tafel
create table if not exists tickets (
  id           bigserial primary key,
  table_id     int not null references tables(id) on delete restrict,
  status       text not null default 'open', -- open | closed | void
  guests       int,
  opened_at    timestamptz not null default now(),
  closed_at    timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists idx_tickets_open_by_table
on tickets(table_id)
where status = 'open';

-- keep updated_at fresh
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_tickets_updated_at on tickets;
create trigger trg_tickets_updated_at
before update on tickets
for each row execute function set_updated_at();
