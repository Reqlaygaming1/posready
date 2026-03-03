import { sendJson, sendError } from "../http.mjs";
import { z } from "zod";
import { parseWith } from "../validate.mjs";

export async function handleKds(req, res, ctx) {
  try {
    // GET /kds/queue?station=kitchen
    if (req.method === "GET" && req.url.startsWith("/kds/queue")) {
      const url = new URL(req.url, "http://localhost");
      const q = parseWith(z.object({
        station: z.string().min(1).max(32).optional().default("kitchen"),
        limit: z.coerce.number().int().min(1).max(500).optional().default(200),
      }), {
        station: url.searchParams.get("station"),
        limit: url.searchParams.get("limit"),
      });

      const { rows } = await ctx.pool.query(`
        select
          tl.id,
          tl.ticket_id,
          t.table_id,
          tl.product_name,
          tl.qty,
          tl.note,
          tl.kds_status,
          tl.kds_station,
          tl.sent_to_kitchen_at
        from ticket_lines tl
        join tickets t on t.id = tl.ticket_id
        where tl.kds_station = $1
          and tl.kds_status in ('new','in_progress','ready')
        order by
          case tl.kds_status when 'new' then 1 when 'in_progress' then 2 when 'ready' then 3 else 9 end,
          tl.sent_to_kitchen_at asc nulls last,
          tl.id asc
        limit $2
      `, [q.station, q.limit]);

      return sendJson(res, 200, { ok: true, station: q.station, items: rows });
    }

    // POST /kds/line/status { line_id, status }
    if (req.method === "POST" && req.url === "/kds/line/status") {
      const bodyRaw = await (await import("../http.mjs")).readBodyJson(req);
      const body = parseWith(z.object({
        line_id: z.coerce.number().int().positive(),
        status: z.enum(["new","in_progress","ready","served","void"]),
      }), bodyRaw);

      const { rowCount } = await ctx.pool.query(
        "update ticket_lines set kds_status=$2 where id=$1",
        [body.line_id, body.status]
      );
      return sendJson(res, rowCount ? 200 : 404, rowCount ? { ok: true } : { ok: false, code:"NOT_FOUND", message:"line not found" });
    }

    // POST /kds/ticket/serve { ticket_id } -> mark all ready/in_progress/new as served
    if (req.method === "POST" && req.url === "/kds/ticket/serve") {
      const bodyRaw = await (await import("../http.mjs")).readBodyJson(req);
      const body = parseWith(z.object({ ticket_id: z.coerce.number().int().positive() }), bodyRaw);

      await ctx.pool.query(
        "update ticket_lines set kds_status='served' where ticket_id=$1 and kds_status in ('new','in_progress','ready')",
        [body.ticket_id]
      );
      return sendJson(res, 200, { ok: true });
    }

    return false;
  } catch (e) {
    return sendError(res, e);
  }
}
