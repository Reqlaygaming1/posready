import { sendJson, sendError, readBodyJson } from "../http.mjs";
import { z } from "zod";
import { parseWith } from "../validate.mjs";
import { paymentStatus, pay, closeTicket } from "../domain/payments.mjs";

export async function handlePayments(req, res, ctx) {
  try {
    // GET /ticket/payment-status?ticket_id=123
    if (req.method === "GET" && req.url.startsWith("/ticket/payment-status")) {
      const url = new URL(req.url, "http://localhost");
      const q = parseWith(z.object({ ticket_id: z.coerce.number().int().positive() }), {
        ticket_id: url.searchParams.get("ticket_id"),
      });

      const status = await paymentStatus(ctx.pool, q.ticket_id);
      return sendJson(res, 200, { ok: true, ticket_id: q.ticket_id, ...status });
    }

    // POST /ticket/pay { ticket_id, method, amount }
    if (req.method === "POST" && req.url === "/ticket/pay") {
      const bodyRaw = await readBodyJson(req);
      const body = parseWith(
        z.object({
          ticket_id: z.coerce.number().int().positive(),
          method: z.enum(["cash","card","bancontact","voucher","other"]).optional().default("cash"),
          amount: z.coerce.number().positive(),
        }),
        bodyRaw
      );

      await pay(ctx.pool, { ticket_id: body.ticket_id, method: body.method, amount: body.amount });
      return sendJson(res, 200, { ok: true });
    }

    // POST /ticket/close { ticket_id }
    if (req.method === "POST" && req.url === "/ticket/close") {
      const bodyRaw = await readBodyJson(req);
      const body = parseWith(z.object({ ticket_id: z.coerce.number().int().positive() }), bodyRaw);

      await closeTicket(ctx.pool, body.ticket_id);
      return sendJson(res, 200, { ok: true });
    }

    return false;
  } catch (e) {
    return sendError(res, e);
  }
}
