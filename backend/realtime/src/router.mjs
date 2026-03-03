import { notFound } from "./http.mjs";
import { handleSnapshot } from "./routes/snapshot.mjs";
import { handleCatalog } from "./routes/catalog.mjs";
import { handleFavorites } from "./routes/favorites.mjs";
import { handleTickets } from "./routes/tickets.mjs";
import { handlePayments } from "./routes/payments.mjs";
import { handleKds } from "./routes/kds.mjs";

const handlers = [
  handleSnapshot,
  handleCatalog,
  handleFavorites,
  handleTickets,
  handlePayments,
  handleKds,
];

export async function route(req, res, ctx) {
  for (const h of handlers) {
    // eslint-disable-next-line no-await-in-loop
    const handled = await h(req, res, ctx);
    if (handled !== false) return handled;
  }
  return notFound(res);
}
