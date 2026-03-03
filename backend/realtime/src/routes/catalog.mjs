import { sendJson, notFound } from "../http.mjs";
import { categories, catalogProducts } from "../domain/catalog.mjs";

export async function handleCatalog(req, res, ctx) {
  if (req.method !== "GET" || !req.url.startsWith("/catalog")) return false;
  const url = new URL(req.url, "http://localhost");
  const category = url.searchParams.get("category");
  const mode = (url.searchParams.get("mode") ?? "all").toLowerCase();
  const limit = url.searchParams.get("limit") ?? "200";

  const cats = await categories(ctx.pool);
  const prods = await catalogProducts(ctx.pool, { category, mode, limit });

  return sendJson(res, 200, { ok: true, categories: cats, products: prods, mode });
}
