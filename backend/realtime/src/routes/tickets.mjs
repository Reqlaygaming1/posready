import { sendJson, badRequest } from "../http.mjs";
import { readBodyJson } from "../http.mjs";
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
  // GET /ticket/by-table?table_id=12
  if (req.method === "GET" && req.url.startsWith("/ticket/by-table")) {
    const url = new URL(req.url, "http://localhost");
    const tableId = Number(url.searchParams.get("table_id"));
    if (!Number.isFinite(tableId)) return badRequest(res, "table_id required");

    const ticket = await getOrCreateOpenTicket(ctx.pool, tableId);
    const lines = ticket?.id ? await getTicketLines(ctx.pool, ticket.id) : [];
    return sendJson(res, 200, { ok: true, ticket, lines });
  }

  // POST /ticket/add-line
  if (req.method === "POST" && req.url === "/ticket/add-line") {
    const body = await readBodyJson(req);
    const tableId = Number(body.table_id);
    if (!Number.isFinite(tableId)) return badRequest(res, "table_id required");

    const result = await addLine(ctx.pool, tableId, body);
    return sendJson(res, 200, { ok: true, ...result });
  }

  // Line controls
  if (req.method === "POST" && req.url === "/ticket/line/inc") {
    const body = await readBodyJson(req);
    const lineId = Number(body.line_id);
    if (!Number.isFinite(lineId)) return badRequest(res, "line_id required");
    const ok = await incLine(ctx.pool, lineId);
    return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: "line not found" });
  }

  if (req.method === "POST" && req.url === "/ticket/line/dec") {
    const body = await readBodyJson(req);
    const lineId = Number(body.line_id);
    if (!Number.isFinite(lineId)) return badRequest(res, "line_id required");
    const ok = await decLine(ctx.pool, lineId);
    return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: "line not found" });
  }

  if (req.method === "POST" && req.url === "/ticket/line/remove") {
    const body = await readBodyJson(req);
    const lineId = Number(body.line_id);
    if (!Number.isFinite(lineId)) return badRequest(res, "line_id required");
    const ok = await removeLine(ctx.pool, lineId);
    return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: "line not found" });
  }

  if (req.method === "POST" && req.url === "/ticket/line/note") {
    const body = await readBodyJson(req);
    const lineId = Number(body.line_id);
    if (!Number.isFinite(lineId)) return badRequest(res, "line_id required");
    const ok = await setLineNote(ctx.pool, lineId, body.note);
    return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: "line not found" });
  }

  return false;
}
