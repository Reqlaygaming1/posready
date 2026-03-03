-- Notify on ticket/line changes (reuse same channel as before: pos_table_events)

create or replace function notify_ticket_summary(_table_id int)
returns void as $$
declare
  t tickets%rowtype;
  total numeric(10,2);
  payload json;
begin
  select * into t
  from tickets
  where table_id = _table_id and status = 'open'
  order by opened_at desc
  limit 1;

  if not found then
    payload = json_build_object(
      'type','ticket.summary',
      'table_id', _table_id,
      'ticket', null
    );
    perform pg_notify('pos_table_events', payload::text);
    return;
  end if;

  select coalesce(sum(qty * unit_price), 0) into total
  from ticket_lines
  where ticket_id = t.id;

  payload = json_build_object(
    'type','ticket.summary',
    'table_id', _table_id,
    'ticket', json_build_object(
      'id', t.id,
      'status', t.status,
      'guests', t.guests,
      'opened_at', t.opened_at,
      'total_amount', total
    )
  );

  perform pg_notify('pos_table_events', payload::text);
end;
$$ language plpgsql;

create or replace function trg_notify_ticket_change()
returns trigger as $$
begin
  perform notify_ticket_summary(new.table_id);
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_notify_ticket_change on tickets;
create trigger trg_notify_ticket_change
after insert or update on tickets
for each row execute function trg_notify_ticket_change();

create or replace function trg_notify_ticket_line_change()
returns trigger as $$
declare
  _table_id int;
begin
  select table_id into _table_id from tickets where id = coalesce(new.ticket_id, old.ticket_id);
  if _table_id is not null then
    perform notify_ticket_summary(_table_id);
  end if;
  return coalesce(new, old);
end;
$$ language plpgsql;

drop trigger if exists trg_notify_ticket_line_change on ticket_lines;
create trigger trg_notify_ticket_line_change
after insert or update or delete on ticket_lines
for each row execute function trg_notify_ticket_line_change();
