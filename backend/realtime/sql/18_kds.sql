-- v24: KDS (Kitchen Display System) minimal queue
-- Adds kds_status + sent_to_kitchen_at + station to ticket_lines

alter table ticket_lines
  add column if not exists kds_status text not null default 'new'; -- new | in_progress | ready | served | void

alter table ticket_lines
  add column if not exists sent_to_kitchen_at timestamptz;

alter table ticket_lines
  add column if not exists kds_station text not null default 'kitchen';

create index if not exists idx_ticket_lines_kds_status on ticket_lines(kds_status);
create index if not exists idx_ticket_lines_kds_station on ticket_lines(kds_station);

-- When a line is created, mark sent_to_kitchen_at if not set (demo: auto-send)
create or replace function trg_ticket_lines_auto_send_kds()
returns trigger as $$
begin
  if new.sent_to_kitchen_at is null then
    new.sent_to_kitchen_at := now();
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_ticket_lines_auto_send_kds on ticket_lines;
create trigger trg_ticket_lines_auto_send_kds
before insert on ticket_lines
for each row execute function trg_ticket_lines_auto_send_kds();
