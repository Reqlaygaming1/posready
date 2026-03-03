import { sendJson, badRequest } from "../http.mjs";
import { readBodyJson } from "../http.mjs";
import { listFavorites, toggleFavorite } from "../domain/favorites.mjs";

export async function handleFavorites(req, res, ctx) {
  if (req.method === "GET" && req.url === "/favorites") {
    const favorites = await listFavorites(ctx.pool);
    return sendJson(res, 200, { ok: true, favorites });
  }

  if (req.method === "POST" && req.url === "/favorites/toggle") {
    const body = await readBodyJson(req);
    const productId = Number(body.product_id);
    if (!Number.isFinite(productId)) return badRequest(res, "product_id required");
    const is_favorite = await toggleFavorite(ctx.pool, productId);
    return sendJson(res, 200, { ok: true, is_favorite });
  }

  return false;
}
