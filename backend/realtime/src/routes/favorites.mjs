import { sendJson, sendError } from "../http.mjs";
import { z } from "zod";
import { parseWith } from "../validate.mjs";
import { readBodyJson } from "../http.mjs";
import { listFavorites, toggleFavorite } from "../domain/favorites.mjs";

export async function handleFavorites(req, res, ctx) {
  try {
    if (req.method === "GET" && req.url === "/favorites") {
      const favorites = await listFavorites(ctx.pool);
      return sendJson(res, 200, { ok: true, favorites });
    }

    if (req.method === "POST" && req.url === "/favorites/toggle") {
      const bodyRaw = await readBodyJson(req);
      const body = parseWith(z.object({ product_id: z.coerce.number().int().positive() }), bodyRaw);
      const is_favorite = await toggleFavorite(ctx.pool, body.product_id);
      return sendJson(res, 200, { ok: true, is_favorite });
    }

    return false;
  } catch (e) {
    return sendError(res, e);
  }
}
