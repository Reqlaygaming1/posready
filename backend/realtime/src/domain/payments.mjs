export async function paymentStatus(pool, ticketId) {
  const { rows: totalRows } = await pool.query(
    "select coalesce(sum(qty*unit_price),0)::numeric(10,2) as total from ticket_lines where ticket_id=$1",
    [ticketId]
  );
  const { rows: paidRows } = await pool.query(
    "select coalesce(sum(amount),0)::numeric(10,2) as paid from payments where ticket_id=$1",
    [ticketId]
  );
  const total = Number(totalRows[0]?.total ?? 0);
  const paid = Number(paidRows[0]?.paid ?? 0);
  const remaining = Math.max(0, Math.round((total - paid) * 100) / 100);
  return { total, paid, remaining };
}

export async function pay(pool, { ticket_id, method, amount }) {
  await pool.query(
    "insert into payments (ticket_id, method, amount) values ($1,$2,$3)",
    [ticket_id, String(method ?? "cash"), Number(amount ?? 0)]
  );
}

export async function closeTicket(pool, ticketId) {
  await pool.query("update tickets set status='closed' where id=$1", [ticketId]);
}
