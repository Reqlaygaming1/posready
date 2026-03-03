import { createServer } from "http";
import { Server } from "socket.io";
import pg from "pg";

const { Pool } = pg;

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "http://localhost:5173",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
}

function sendJson(res, statusCode, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    ...corsHeaders()
  });
  res.end(body);
}

function notFound(res) {
  res.writeHead(404, {
    "Content-Type": "text/plain; charset=utf-8",
    "Access-Control-Allow-Origin": "http://localhost:5173"
  });
  res.end("Not found");
}

async function readBodyJson(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function getOpenTicketSummary(client, tableId) {
  const { rows: trows } = await client.query(
    "select id, table_id, status, guests, opened_at from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
    [tableId]
  );
  const t = trows[0];
  if (!t) return { ticket: null, lines: [], total_amount: 0 };

  const { rows: lrows } = await client.query(
    "select id, product_name, qty, unit_price, created_at from ticket_lines where ticket_id=$1 order by id desc",
    [t.id]
  );

  const total = lrows.reduce((s, r) => s + Number(r.qty) * Number(r.unit_price), 0);
  return { ticket: t, lines: lrows, total_amount: Math.round(total * 100) / 100 };
}

const httpServer = createServer(async (req, res) => {
  try {
    if (!req.url) return notFound(res);

    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders());
      return res.end();
    }

    // ✅ Snapshot endpoint: tables + active ticket totals (one call)
    // GET /snapshot?area=Restaurant
    if (req.method === "GET" && req.url.startsWith("/snapshot")) {
      const url = new URL(req.url, "http://localhost");
      const area = url.searchParams.get("area"); // optional

      const q = area
        ? `
          with open_tickets as (
            select distinct on (t.table_id)
              t.table_id, t.id as ticket_id, t.guests as ticket_guests, t.opened_at
            from tickets t
            where t.status='open'
            order by t.table_id, t.opened_at desc
          ),
          totals as (
            select tl.ticket_id, coalesce(sum(tl.qty * tl.unit_price),0)::numeric(10,2) as total_amount
            from ticket_lines tl
            group by tl.ticket_id
          )
          select
            tb.id as table_id,
            tb.area,
            tb.status as table_status,
            ot.ticket_id,
            ot.ticket_guests,
            ot.opened_at,
            coalesce(to_char(tot.total_amount, 'FM999999990.00'),'0.00') as total_amount
          from tables tb
          left join open_tickets ot on ot.table_id = tb.id
          left join totals tot on tot.ticket_id = ot.ticket_id
          where tb.area = $1
          order by tb.id;
        `
        : `
          with open_tickets as (
            select distinct on (t.table_id)
              t.table_id, t.id as ticket_id, t.guests as ticket_guests, t.opened_at
            from tickets t
            where t.status='open'
            order by t.table_id, t.opened_at desc
          ),
          totals as (
            select tl.ticket_id, coalesce(sum(tl.qty * tl.unit_price),0)::numeric(10,2) as total_amount
            from ticket_lines tl
            group by tl.ticket_id
          )
          select
            tb.id as table_id,
            tb.area,
            tb.status as table_status,
            ot.ticket_id,
            ot.ticket_guests,
            ot.opened_at,
            coalesce(to_char(tot.total_amount, 'FM999999990.00'),'0.00') as total_amount
          from tables tb
          left join open_tickets ot on ot.table_id = tb.id
          left join totals tot on tot.ticket_id = ot.ticket_id
          order by tb.id;
        `;

      const params = area ? [area] : [];
      const { rows } = await pool.query(q, params);
      return sendJson(res, 200, { ok: true, tables: rows });
    }

    // ✅ Get (or create) open ticket by table + lines
    // GET /ticket/by-table?table_id=12
    if (req.method === "GET" && req.url.startsWith("/ticket/by-table")) {
      const url = new URL(req.url, "http://localhost");
      const tableId = Number(url.searchParams.get("table_id"));
      if (!Number.isFinite(tableId)) return sendJson(res, 400, { ok: false, error: "table_id required" });

      const client = await pool.connect();
      try {
        // ensure table exists
        await client.query("insert into tables (id, area, status) values ($1,'Restaurant','active') on conflict (id) do nothing", [tableId]);
        await client.query("update tables set status='active', updated_at=now() where id=$1", [tableId]);

        // ensure open ticket exists
        const { rows: trows } = await client.query(
          "select id from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
          [tableId]
        );
        if (!trows[0]?.id) {
          await client.query("insert into tickets (table_id, status, opened_at) values ($1,'open', now())", [tableId]);
        }
        await client.query("update tables set status='active', updated_at=now() where id=$1", [tableId]);

        const { ticket, lines, total_amount } = await getOpenTicketSummary(client, tableId);
        return sendJson(res, 200, { ok: true, ticket: { ...ticket, total_amount }, lines });
      } finally {
        client.release();
      }
    }

    // ✅ Add line to a table's open ticket (creates ticket if none)
    // POST /ticket/add-line  { table_id, product_name, qty, unit_price }
    if (req.method === "POST" && req.url === "/ticket/add-line") {
      const body = await readBodyJson(req);
      const tableId = Number(body.table_id);
      const productId = body.product_id != null ? Number(body.product_id) : null;
      const product = String(body.product_name ?? "Product");
      const qty = Math.max(1, Number(body.qty ?? 1));
      const unit = Number(body.unit_price ?? 0);

      if (!Number.isFinite(tableId)) return sendJson(res, 400, { ok:false, error:"table_id required" });

      const client = await pool.connect();
      try {
        await client.query("begin");

        await client.query("insert into tables (id, area, status) values ($1,'Restaurant','active') on conflict (id) do nothing", [tableId]);
        await client.query("update tables set status='active', updated_at=now() where id=$1", [tableId]);

        const { rows: trows } = await client.query(
          "select id from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
          [tableId]
        );
        let ticketId = trows[0]?.id;
        if (!ticketId) {
          const { rows: crows } = await client.query(
            "insert into tickets (table_id, status, opened_at) values ($1,'open', now()) returning id",
            [tableId]
          );
          ticketId = crows[0].id;
        }

        await client.query(
          "insert into ticket_lines (ticket_id, product_id, product_name, qty, unit_price) values ($1,$2,$3,$4,$5)",
          [ticketId, Number.isFinite(productId) ? productId : null, product, qty, unit]
        );

        await client.query("commit");
        return sendJson(res, 200, { ok:true, ticket_id: ticketId });
      } catch (e) {
        await client.query("rollback");
        return sendJson(res, 500, { ok:false, error:String(e?.message ?? e) });
      } finally {
        client.release();
      }
    }

    // Demo helper remains for quick testing
    if (req.method === "POST" && req.url === "/demo/add-line") {
      const body = await readBodyJson(req);
      const tableId = Number(body.table_id);
      const productId = body.product_id != null ? Number(body.product_id) : null;
      const product = String(body.product_name ?? "Demo product");
      const qty = Math.max(1, Number(body.qty ?? 1));
      const unit = Number(body.unit_price ?? 1.0);

      if (!Number.isFinite(tableId)) return sendJson(res, 400, { ok:false, error:"table_id required" });

      const client = await pool.connect();
      try {
        await client.query("begin");

        await client.query("insert into tables (id, area, status) values ($1,'Restaurant','active') on conflict (id) do nothing", [tableId]);
        await client.query("update tables set status='active', updated_at=now() where id=$1", [tableId]);

        const { rows: trows } = await client.query(
          "select id from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
          [tableId]
        );
        let ticketId = trows[0]?.id;
        if (!ticketId) {
          const { rows: crows } = await client.query(
            "insert into tickets (table_id, status, opened_at) values ($1,'open', now()) returning id",
            [tableId]
          );
          ticketId = crows[0].id;
        }

        await client.query(
          "insert into ticket_lines (ticket_id, product_id, product_name, qty, unit_price) values ($1,$2,$3,$4,$5)",
          [ticketId, Number.isFinite(productId) ? productId : null, product, qty, unit]
        );

        await client.query("commit");
        return sendJson(res, 200, { ok:true, ticket_id: ticketId });
      } catch (e) {
        await client.query("rollback");
        return sendJson(res, 500, { ok:false, error:String(e?.message ?? e) });
      } finally {
        client.release();
      }
    }
// ✅ Catalog endpoint (categories + products)
// GET /catalog
// Query:
//   ?category=Dranken
//   ?mode=all|favorites|top
//   ?limit=48
if (req.method === "GET" && req.url.startsWith("/catalog")) {
  const url = new URL(req.url, "http://localhost");
  const category = url.searchParams.get("category"); // optional
  const mode = (url.searchParams.get("mode") ?? "all").toLowerCase();
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") ?? 200)));

  const { rows: cats } = await pool.query(
    "select id, name, sort from product_categories where is_active=true order by sort, name"
  );

  let prods;

  if (mode === "favorites") {
    const q = category
      ? `
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category
        from favorite_products f
        join products p on p.id = f.product_id
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true and c.name = $1
        order by f.sort, p.sort, p.name
        limit $2
      `
      : `
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category
        from favorite_products f
        join products p on p.id = f.product_id
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true
        order by f.sort, c.sort, p.sort, p.name
        limit $1
      `;
    const params = category ? [category, limit] : [limit];
    ({ rows: prods } = await pool.query(q, params));
  } else if (mode === "top") {
    // Most sold by qty from ticket_lines (requires ticket_lines.product_id)
    const q = category
      ? `
        with sold as (
          select tl.product_id, coalesce(sum(tl.qty),0) as qty
          from ticket_lines tl
          where tl.product_id is not null
          group by tl.product_id
        )
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category,
               s.qty
        from sold s
        join products p on p.id = s.product_id
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true and c.name = $1
        order by s.qty desc, p.sort, p.name
        limit $2
      `
      : `
        with sold as (
          select tl.product_id, coalesce(sum(tl.qty),0) as qty
          from ticket_lines tl
          where tl.product_id is not null
          group by tl.product_id
        )
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category,
               s.qty
        from sold s
        join products p on p.id = s.product_id
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true
        order by s.qty desc, c.sort, p.sort, p.name
        limit $1
      `;
    const params = category ? [category, limit] : [limit];
    ({ rows: prods } = await pool.query(q, params));
  } else {
    const q = category
      ? `
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category
        from products p
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true and c.name = $1
        order by c.sort, p.sort, p.name
        limit $2
      `
      : `
        select p.id, p.name, p.price, p.color, p.has_options, p.sort,
               c.name as category
        from products p
        join product_categories c on c.id = p.category_id
        where p.is_active=true and c.is_active=true
        order by c.sort, p.sort, p.name
        limit $1
      `;
    const params = category ? [category, limit] : [limit];
    ({ rows: prods } = await pool.query(q, params));
  }

  return sendJson(res, 200, { ok: true, categories: cats, products: prods, mode });
}

// ✅ Favorites
// GET /favorites
if (req.method === "GET" && req.url === "/favorites") {
  const { rows } = await pool.query(`
    select p.id, p.name, p.price, p.color, p.has_options, p.sort,
           c.name as category
    from favorite_products f
    join products p on p.id = f.product_id
    join product_categories c on c.id = p.category_id
    order by f.sort, c.sort, p.sort, p.name
  `);
  return sendJson(res, 200, { ok: true, favorites: rows });
}

// POST /favorites/toggle { product_id }
if (req.method === "POST" && req.url === "/favorites/toggle") {
  const body = await readBodyJson(req);
  const productId = Number(body.product_id);
  if (!Number.isFinite(productId)) return sendJson(res, 400, { ok:false, error:"product_id required" });

  // toggle
  const { rowCount } = await pool.query("delete from favorite_products where product_id=$1", [productId]);
  if (rowCount === 0) {
    await pool.query("insert into favorite_products (product_id, sort) values ($1, 0) on conflict do nothing", [productId]);
    return sendJson(res, 200, { ok:true, is_favorite:true });
  }
  return sendJson(res, 200, { ok:true, is_favorite:false });
}

// ✅ Ticket line controls (hardcore POS)
// POST /ticket/line/inc { line_id }
if (req.method === "POST" && req.url === "/ticket/line/inc") {
  const body = await readBodyJson(req);
  const lineId = Number(body.line_id);
  if (!Number.isFinite(lineId)) return sendJson(res, 400, { ok:false, error:"line_id required" });

  const client = await pool.connect();
  try {
    await client.query("begin");
    const { rows } = await client.query(
      "update ticket_lines set qty = qty + 1 where id = $1 returning id",
      [lineId]
    );
    await client.query("commit");
    if (!rows[0]) return sendJson(res, 404, { ok:false, error:"line not found" });
    return sendJson(res, 200, { ok:true });
  } catch (e) {
    await client.query("rollback");
    return sendJson(res, 500, { ok:false, error:String(e?.message ?? e) });
  } finally {
    client.release();
  }
}

// POST /ticket/line/dec { line_id }
// If qty becomes 0 => delete line
if (req.method === "POST" && req.url === "/ticket/line/dec") {
  const body = await readBodyJson(req);
  const lineId = Number(body.line_id);
  if (!Number.isFinite(lineId)) return sendJson(res, 400, { ok:false, error:"line_id required" });

  const client = await pool.connect();
  try {
    await client.query("begin");
    const { rows: before } = await client.query("select id, qty from ticket_lines where id=$1", [lineId]);
    if (!before[0]) {
      await client.query("rollback");
      return sendJson(res, 404, { ok:false, error:"line not found" });
    }
    const qty = Number(before[0].qty);
    if (qty <= 1) {
      await client.query("delete from ticket_lines where id=$1", [lineId]);
    } else {
      await client.query("update ticket_lines set qty = qty - 1 where id=$1", [lineId]);
    }
    await client.query("commit");
    return sendJson(res, 200, { ok:true });
  } catch (e) {
    await client.query("rollback");
    return sendJson(res, 500, { ok:false, error:String(e?.message ?? e) });
  } finally {
    client.release();
  }
}

// POST /ticket/line/remove { line_id }
if (req.method === "POST" && req.url === "/ticket/line/remove") {
  const body = await readBodyJson(req);
  const lineId = Number(body.line_id);
  if (!Number.isFinite(lineId)) return sendJson(res, 400, { ok:false, error:"line_id required" });

  const { rowCount } = await pool.query("delete from ticket_lines where id=$1", [lineId]);
  if (!rowCount) return sendJson(res, 404, { ok:false, error:"line not found" });
  return sendJson(res, 200, { ok:true });
}

// Notes (simple): store note text in ticket_lines.note
// POST /ticket/line/note { line_id, note }
if (req.method === "POST" && req.url === "/ticket/line/note") {
  const body = await readBodyJson(req);
  const lineId = Number(body.line_id);
  const note = String(body.note ?? "").slice(0, 400);
  if (!Number.isFinite(lineId)) return sendJson(res, 400, { ok:false, error:"line_id required" });

  const { rowCount } = await pool.query("update ticket_lines set note=$2 where id=$1", [lineId, note]);
  if (!rowCount) return sendJson(res, 404, { ok:false, error:"line not found" });
  return sendJson(res, 200, { ok:true });
}

// ✅ Payments
// GET /ticket/payment-status?ticket_id=123
if (req.method === "GET" && req.url.startsWith("/ticket/payment-status")) {
  const url = new URL(req.url, "http://localhost");
  const ticketId = Number(url.searchParams.get("ticket_id"));
  if (!Number.isFinite(ticketId)) return sendJson(res, 400, { ok:false, error:"ticket_id required" });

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

  return sendJson(res, 200, { ok:true, ticket_id: ticketId, total, paid, remaining });
}

// POST /ticket/pay { ticket_id, method, amount }
if (req.method === "POST" && req.url === "/ticket/pay") {
  const body = await readBodyJson(req);
  const ticketId = Number(body.ticket_id);
  const method = String(body.method ?? "cash");
  const amount = Number(body.amount ?? 0);

  if (!Number.isFinite(ticketId)) return sendJson(res, 400, { ok:false, error:"ticket_id required" });
  if (!Number.isFinite(amount) || amount <= 0) return sendJson(res, 400, { ok:false, error:"amount must be > 0" });

  await pool.query(
    "insert into payments (ticket_id, method, amount) values ($1,$2,$3)",
    [ticketId, method, amount]
  );

  return sendJson(res, 200, { ok:true });
}

// POST /ticket/close { ticket_id }
if (req.method === "POST" && req.url === "/ticket/close") {
  const body = await readBodyJson(req);
  const ticketId = Number(body.ticket_id);
  if (!Number.isFinite(ticketId)) return sendJson(res, 400, { ok:false, error:"ticket_id required" });

  await pool.query("update tickets set status='closed' where id=$1", [ticketId]);
  return sendJson(res, 200, { ok:true });
}

    return notFound(res);
  } catch (e) {
    return sendJson(res, 500, { ok: false, error: String(e?.message ?? e) });
  }
});

const io = new Server(httpServer, {
  cors: { origin: "http://localhost:5173", methods: ["GET", "POST"] }
});

io.on("connection", (socket) => {
  socket.on("join", ({ venueId = "default" } = {}) => {
    socket.join(`venue:${venueId}`);
  });
});

async function startPgListener() {
  const client = await pool.connect();
  await client.query("LISTEN pos_table_events");

  client.on("notification", (msg) => {
    if (!msg.payload) return;
    let payload;
    try { payload = JSON.parse(msg.payload); } catch { return; }
    io.to("venue:default").emit("pos:event", payload);
  });

  client.on("error", () => {
    try { client.release(); } catch {}
    setTimeout(startPgListener, 1000);
  });
}

startPgListener();

const PORT = process.env.REALTIME_PORT || 4000;
httpServer.listen(PORT, () => {
  console.log(`Realtime server listening on http://localhost:${PORT}`);
  console.log(`Snapshot: http://localhost:${PORT}/snapshot`);
});
