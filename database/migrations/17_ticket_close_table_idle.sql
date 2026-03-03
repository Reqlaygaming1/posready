-- v20: when ticket status changes, update table status and emit NOTIFY

create or replace function notify_table_updated(p_table_id int)
returns void as $$
declare
  payload json;
begin
  payload := json_build_object(
    'type', 'table.updated',
    'table_id', p_table_id
  );
  perform pg_notify('pos_table_events', payload::text);
end;
$$ language plpgsql;

create or replace function notify_ticket_summary(p_table_id int)
returns void as $$
declare
  payload json;
begin
  payload := json_build_object(
    'type', 'ticket.summary',
    'table_id', p_table_id
  );
  perform pg_notify('pos_table_events', payload::text);
end;
$$ language plpgsql;

create or replace function trg_ticket_status_update()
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

drop trigger if exists trg_tickets_status_update on tickets;
create trigger trg_tickets_status_update
after update of status on tickets
for each row execute function trg_ticket_status_update();
