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

        // ensure open ticket exists
        const { rows: trows } = await client.query(
          "select id from tickets where table_id=$1 and status='open' order by opened_at desc limit 1",
          [tableId]
        );
        if (!trows[0]?.id) {
          await client.query("insert into tickets (table_id, status, opened_at) values ($1,'open', now())", [tableId]);
        }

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
      const product = String(body.product_name ?? "Product");
      const qty = Math.max(1, Number(body.qty ?? 1));
      const unit = Number(body.unit_price ?? 0);

      if (!Number.isFinite(tableId)) return sendJson(res, 400, { ok:false, error:"table_id required" });

      const client = await pool.connect();
      try {
        await client.query("begin");

        await client.query("insert into tables (id, area, status) values ($1,'Restaurant','active') on conflict (id) do nothing", [tableId]);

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
          "insert into ticket_lines (ticket_id, product_name, qty, unit_price) values ($1,$2,$3,$4)",
          [ticketId, product, qty, unit]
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
      const product = String(body.product_name ?? "Demo product");
      const qty = Math.max(1, Number(body.qty ?? 1));
      const unit = Number(body.unit_price ?? 1.0);

      if (!Number.isFinite(tableId)) return sendJson(res, 400, { ok:false, error:"table_id required" });

      const client = await pool.connect();
      try {
        await client.query("begin");

        await client.query("insert into tables (id, area, status) values ($1,'Restaurant','active') on conflict (id) do nothing", [tableId]);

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
          "insert into ticket_lines (ticket_id, product_name, qty, unit_price) values ($1,$2,$3,$4)",
          [ticketId, product, qty, unit]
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
