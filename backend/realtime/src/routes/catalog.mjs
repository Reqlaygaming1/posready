import { sendJson, sendError } from "../http.mjs";
import { z } from "zod";
import { parseWith } from "../validate.mjs";
import { categories, catalogProducts } from "../domain/catalog.mjs";

export async function handleCatalog(req, res, ctx) {
  try {
    if (req.method !== "GET" || !req.url.startsWith("/catalog")) return false;

    const url = new URL(req.url, "http://localhost");
    const q = parseWith(
      z.object({
        category: z.string().min(1).max(64).optional().nullable(),
        mode: z.enum(["all","favorites","top"]).optional().default("all"),
        limit: z.coerce.number().int().min(1).max(200).optional().default(200),
      }),
      {
        category: url.searchParams.get("category"),
        // URLSearchParams.get() returns null when missing; allow Zod defaults to apply
        mode: url.searchParams.get("mode") ?? undefined,
        limit: url.searchParams.get("limit") ?? undefined,
      }
    );

    const cats = await categories(ctx.pool);
    const prods = await catalogProducts(ctx.pool, {
      category: q.category,
      mode: q.mode,
      limit: q.limit,
    });

    return sendJson(res, 200, { ok: true, categories: cats, products: prods, mode: q.mode });
  } catch (e) {
    return sendError(res, e);
  }
}
