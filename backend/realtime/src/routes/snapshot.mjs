import { sendJson, badRequest } from "../http.mjs";

export async function handleSnapshot(req, res, ctx) {
  if (req.method !== "GET" || !req.url.startsWith("/snapshot")) return false;
  const url = new URL(req.url, "http://localhost");
  const area = url.searchParams.get("area") ?? "Restaurant";

  const { rows: tables } = await ctx.pool.query(
    "select id, area, status, total_amount, updated_at from tables where area=$1 order by id asc",
    [area]
  );

  return sendJson(res, 200, { ok: true, area, tables });
}
