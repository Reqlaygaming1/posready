import { sendJson, sendError, readBodyJson } from "../http.mjs";
import { z } from "zod";
import { parseWith } from "../validate.mjs";
import {
  getOrCreateOpenTicket,
  getTicketLines,
  addLine,
  incLine,
  decLine,
  removeLine,
  setLineNote,
} from "../domain/tickets.mjs";

export async function handleTickets(req, res, ctx) {
  try {
    // GET /ticket/by-table?table_id=12
    if (req.method === "GET" && req.url.startsWith("/ticket/by-table")) {
      const url = new URL(req.url, "http://localhost");
      // Note: table numbers in the UI can start at 0 (e.g. demo mode / take-away).
      // Allow 0 as a valid table id.
      const q = parseWith(z.object({ table_id: z.coerce.number().int().min(0) }), {
        table_id: url.searchParams.get("table_id"),
      });

      const ticket = await getOrCreateOpenTicket(ctx.pool, q.table_id);
      const lines = ticket?.id ? await getTicketLines(ctx.pool, ticket.id) : [];
      return sendJson(res, 200, { ok: true, ticket, lines });
    }

    // POST /ticket/add-line { table_id, product_id?, product_name?, qty?, unit_price? }
    if (req.method === "POST" && req.url === "/ticket/add-line") {
      const bodyRaw = await readBodyJson(req);
      const body = parseWith(
        z.object({
          // Allow table_id = 0
          table_id: z.coerce.number().int().min(0),
          product_id: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
          product_name: z.string().min(1).max(120).optional(),
          qty: z.coerce.number().int().min(1).max(999).optional(),
          unit_price: z.coerce.number().min(0).max(9999).optional(),
        }),
        bodyRaw
      );

      const result = await addLine(ctx.pool, body.table_id, body);
      return sendJson(res, 200, { ok: true, ...result });
    }

    // POST /ticket/line/inc { line_id }
    if (req.method === "POST" && req.url === "/ticket/line/inc") {
      const bodyRaw = await readBodyJson(req);
      const body = parseWith(z.object({ line_id: z.coerce.number().int().positive() }), bodyRaw);

      const ok = await incLine(ctx.pool, body.line_id);
      return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, code: "NOT_FOUND", message: "line not found" });
    }

    // POST /ticket/line/dec { line_id }
    if (req.method === "POST" && req.url === "/ticket/line/dec") {
      const bodyRaw = await readBodyJson(req);
      const body = parseWith(z.object({ line_id: z.coerce.number().int().positive() }), bodyRaw);

      const ok = await decLine(ctx.pool, body.line_id);
      return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, code: "NOT_FOUND", message: "line not found" });
    }

    // POST /ticket/line/remove { line_id }
    if (req.method === "POST" && req.url === "/ticket/line/remove") {
      const bodyRaw = await readBodyJson(req);
      const body = parseWith(z.object({ line_id: z.coerce.number().int().positive() }), bodyRaw);

      const ok = await removeLine(ctx.pool, body.line_id);
      return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, code: "NOT_FOUND", message: "line not found" });
    }

    // POST /ticket/line/note { line_id, note }
    if (req.method === "POST" && req.url === "/ticket/line/note") {
      const bodyRaw = await readBodyJson(req);
      const body = parseWith(
        z.object({
          line_id: z.coerce.number().int().positive(),
          note: z.string().max(400).optional().default(""),
        }),
        bodyRaw
      );

      const ok = await setLineNote(ctx.pool, body.line_id, body.note);
      return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, code: "NOT_FOUND", message: "line not found" });
    }

    return false;
  } catch (e) {
    return sendError(res, e);
  }
}
