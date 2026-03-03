import http from "http";
import { Server as SocketIOServer } from "socket.io";
import { createPool } from "./src/db/pool.mjs";
import { allowOptions, sendJson } from "./src/http.mjs";
import { route } from "./src/router.mjs";
import { Events } from "./src/events.mjs";

/**
 * v21: enterprise backend layout
 * - server.mjs is a thin composition root
 * - HTTP routes live in src/routes
 * - business logic in src/domain
 */

const PORT = Number(process.env.REALTIME_PORT ?? 4000);

let pool;
try {
  pool = createPool();
} catch (e) {
  console.error(String(e?.message ?? e));
  process.exit(1);
}

const server = http.createServer(async (req, res) => {
  if (allowOptions(req, res)) return;

  try {
    await route(req, res, { pool, io });
  } catch (e) {
    console.error("HTTP error:", e);
    return sendJson(res, 500, { ok: false, error: String(e?.message ?? e) });
  }
});

const io = new SocketIOServer(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

io.on("connection", (socket) => {
  socket.on("join", ({ venueId }) => {
    const v = venueId ?? "default";
    socket.join(`venue:${v}`);
  });
});

// Postgres LISTEN/NOTIFY -> Socket.IO bridge
(async function listenPg() {
  const client = await pool.connect();
  try {
    await client.query("listen pos_table_events");
    client.on("notification", (msg) => {
      try {
        const payload = msg?.payload ? JSON.parse(msg.payload) : null;
        if (!payload) return;
        io.to("venue:default").emit(Events.PosEvent, payload);
      } catch (e) {
        console.error("notify parse error:", e);
      }
    });
  } catch (e) {
    console.error("LISTEN failed:", e);
  }
})();

server.listen(PORT, () => {
  console.log(`Realtime server listening on http://localhost:${PORT}`);
});
