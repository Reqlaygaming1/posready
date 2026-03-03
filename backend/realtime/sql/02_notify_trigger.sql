create or replace function notify_table_update()
returns trigger as $$
declare
  payload json;
begin
  payload = json_build_object(
    'type', 'table.updated',
    'table', json_build_object(
      'id', new.id,
      'area', new.area,
      'status', new.status,
      'guests', new.guests,
      'opened_at', new.opened_at,
      'total_amount', new.total_amount,
      'updated_at', new.updated_at
    )
  );

  perform pg_notify('pos_table_events', payload::text);
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_notify_table_update on tables;

create trigger trg_notify_table_update
after insert or update on tables
for each row execute function notify_table_update();
