-- When total paid >= ticket total, close ticket (simple first version)
-- Note: ticket total = sum(ticket_lines.qty * ticket_lines.unit_price)
create or replace function ticket_total_amount(p_ticket_id bigint)
returns numeric as $$
  select coalesce(sum(qty * unit_price),0)::numeric(10,2)
  from ticket_lines
  where ticket_id = p_ticket_id;
$$ language sql stable;

create or replace function ticket_paid_amount(p_ticket_id bigint)
returns numeric as $$
  select coalesce(sum(amount),0)::numeric(10,2)
  from payments
  where ticket_id = p_ticket_id;
$$ language sql stable;

create or replace function trg_close_ticket_on_payment()
returns trigger as $$
declare
  total numeric(10,2);
  paid  numeric(10,2);
begin
  total := ticket_total_amount(new.ticket_id);
  paid  := ticket_paid_amount(new.ticket_id);

  if paid >= total and total > 0 then
    update tickets set status='closed' where id=new.ticket_id;
  end if;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_payments_close_ticket on payments;
create trigger trg_payments_close_ticket
after insert on payments
for each row execute function trg_close_ticket_on_payment();
