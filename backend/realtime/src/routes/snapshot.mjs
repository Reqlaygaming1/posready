import { sendJson, sendError } from "../http.mjs";
import { z } from "zod";
import { parseWith } from "../validate.mjs";

export async function handleSnapshot(req, res, ctx) {
  try {
    if (req.method !== "GET" || !req.url.startsWith("/snapshot")) return false;

    const url = new URL(req.url, "http://localhost");
    const q = parseWith(
      z.object({ area: z.string().min(1).max(64).optional().default("Restaurant") }),
      { area: url.searchParams.get("area") }
    );
    const area = q.area;

    const { rows: tables } = await ctx.pool.query(
      "select id, area, status, total_amount, updated_at from tables where area=$1 order by id asc",
      [area]
    );

    return sendJson(res, 200, { ok: true, area, tables });
  } catch (e) {
    return sendError(res, e);
  }
}
