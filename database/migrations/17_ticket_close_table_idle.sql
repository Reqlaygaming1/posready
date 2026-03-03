-- v20/v21: when ticket status changes, update table status and emit NOTIFY
-- Hotfix: drop functions first to avoid "cannot change name of input parameter" on CREATE OR REPLACE

drop function if exists notify_table_updated(int);
drop function if exists notify_ticket_summary(int);
drop function if exists trg_ticket_status_update();
drop trigger if exists trg_tickets_status_update on tickets;

create function notify_table_updated(_table_id int)
returns void as $$
declare
  payload json;
begin
  payload := json_build_object(
    'type', 'table.updated',
    'table_id', _table_id
  );
  perform pg_notify('pos_table_events', payload::text);
end;
$$ language plpgsql;

create function notify_ticket_summary(_table_id int)
returns void as $$
declare
  payload json;
begin
  payload := json_build_object(
    'type', 'ticket.summary',
    'table_id', _table_id
  );
  perform pg_notify('pos_table_events', payload::text);
end;
$$ language plpgsql;

create function trg_ticket_status_update()
returns trigger as $$
begin
  if old.status is distinct from new.status then
    if new.status = 'closed' then
      update tables set status='idle', updated_at=now() where id=new.table_id;
    elsif new.status = 'open' then
      update tables set status='active', updated_at=now() where id=new.table_id;
    end if;

    perform notify_ticket_summary(new.table_id);
    perform notify_table_updated(new.table_id);
  end if;

  return new;
end;
$$ language plpgsql;

create trigger trg_tickets_status_update
after update of status on tickets
for each row execute function trg_ticket_status_update();
