import { sendJson, badRequest } from "../http.mjs";
import { readBodyJson } from "../http.mjs";
import { paymentStatus, pay, closeTicket } from "../domain/payments.mjs";

export async function handlePayments(req, res, ctx) {
  // GET /ticket/payment-status?ticket_id=123
  if (req.method === "GET" && req.url.startsWith("/ticket/payment-status")) {
    const url = new URL(req.url, "http://localhost");
    const ticketId = Number(url.searchParams.get("ticket_id"));
    if (!Number.isFinite(ticketId)) return badRequest(res, "ticket_id required");
    const status = await paymentStatus(ctx.pool, ticketId);
    return sendJson(res, 200, { ok: true, ticket_id: ticketId, ...status });
  }

  // POST /ticket/pay
  if (req.method === "POST" && req.url === "/ticket/pay") {
    const body = await readBodyJson(req);
    const ticketId = Number(body.ticket_id);
    const amount = Number(body.amount ?? 0);
    if (!Number.isFinite(ticketId)) return badRequest(res, "ticket_id required");
    if (!Number.isFinite(amount) || amount <= 0) return badRequest(res, "amount must be > 0");

    await pay(ctx.pool, { ticket_id: ticketId, method: body.method, amount });
    return sendJson(res, 200, { ok: true });
  }

  // POST /ticket/close
  if (req.method === "POST" && req.url === "/ticket/close") {
    const body = await readBodyJson(req);
    const ticketId = Number(body.ticket_id);
    if (!Number.isFinite(ticketId)) return badRequest(res, "ticket_id required");
    await closeTicket(ctx.pool, ticketId);
    return sendJson(res, 200, { ok: true });
  }

  return false;
}
