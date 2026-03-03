import { withTx } from "../db/pool.mjs";

export async function ensureTable(pool, tableId, area = "Restaurant") {
  await pool.query(
    "insert into tables (id, area, status) values ($1,$2,'active') on conflict (id) do nothing",
    [tableId, area]
  );
  await pool.query("update tables set status='active', updated_at=now() where id=$1", [tableId]);
}

export async function getOrCreateOpenTicket(pool, tableId) {
  return withTx(pool, async (client) => {
    await client.query(
      "insert into tables (id, area, status) values ($1,'Restaurant','active') on conflict (id) do nothing",
      [tableId]
    );

    const { rows: trows } = await client.query(
      "select id, table_id, guests, opened_at, status from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
      [tableId]
    );

    if (!trows[0]?.id) {
      await client.query("insert into tickets (table_id, status, opened_at) values ($1,'open', now())", [tableId]);
    }

    await client.query("update tables set status='active', updated_at=now() where id=$1", [tableId]);

    const { rows: ticket } = await client.query(
      "select id, table_id, guests, opened_at, status from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
      [tableId]
    );

    return ticket[0];
  });
}

export async function getTicketLines(pool, ticketId) {
  const { rows } = await pool.query(
    "select id, product_id, product_name, qty, unit_price, note from ticket_lines where ticket_id=$1 order by id asc",
    [ticketId]
  );
  return rows;
}

export async function addLine(pool, tableId, { product_id, product_name, qty, unit_price }) {
  return withTx(pool, async (client) => {
    // ensure open ticket
    const { rows: trows } = await client.query(
      "select id from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
      [tableId]
    );
    if (!trows[0]?.id) {
      await client.query("insert into tickets (table_id, status, opened_at) values ($1,'open', now())", [tableId]);
    }
    const { rows: ticketRows } = await client.query(
      "select id from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
      [tableId]
    );
    const ticketId = ticketRows[0].id;

    await client.query(
      "insert into ticket_lines (ticket_id, product_id, product_name, qty, unit_price) values ($1,$2,$3,$4,$5)",
      [ticketId, Number.isFinite(Number(product_id)) ? Number(product_id) : null, String(product_name ?? "Product"), Number(qty ?? 1), Number(unit_price ?? 0)]
    );

    await client.query("update tables set status='active', updated_at=now() where id=$1", [tableId]);

    return { ticket_id: ticketId };
  });
}

export async function incLine(pool, lineId) {
  const { rowCount } = await pool.query("update ticket_lines set qty=qty+1 where id=$1", [lineId]);
  return rowCount > 0;
}

export async function decLine(pool, lineId) {
  return withTx(pool, async (client) => {
    const { rows } = await client.query("select qty from ticket_lines where id=$1", [lineId]);
    if (!rows[0]) return false;
    const qty = Number(rows[0].qty);
    if (qty <= 1) {
      await client.query("delete from ticket_lines where id=$1", [lineId]);
    } else {
      await client.query("update ticket_lines set qty=qty-1 where id=$1", [lineId]);
    }
    return true;
  });
}

export async function removeLine(pool, lineId) {
  const { rowCount } = await pool.query("delete from ticket_lines where id=$1", [lineId]);
  return rowCount > 0;
}

export async function setLineNote(pool, lineId, note) {
  const { rowCount } = await pool.query("update ticket_lines set note=$2 where id=$1", [lineId, String(note ?? '').slice(0, 400)]);
  return rowCount > 0;
}

export async function ticketTotals(pool, ticketId) {
  const { rows } = await pool.query(
    "select coalesce(sum(qty*unit_price),0)::numeric(10,2) as total from ticket_lines where ticket_id=$1",
    [ticketId]
  );
  return Number(rows[0]?.total ?? 0);
}
