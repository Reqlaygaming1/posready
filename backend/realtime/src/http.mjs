export function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  });
  res.end(body);
}

export function ok(res, obj = { ok: true }) {
  return sendJson(res, 200, obj);
}

export function badRequest(res, message = "bad request") {
  return sendJson(res, 400, { ok: false, error: message });
}

export function notFound(res) {
  return sendJson(res, 404, { ok: false, error: "Not found" });
}

export async function readBodyJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf-8") || "{}";
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function allowOptions(req, res) {
  if (req.method !== "OPTIONS") return false;
  res.writeHead(204, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  });
  res.end();
  return true;
}

export function sendError(res, err) {
  const code = err?.code ?? "INTERNAL_ERROR";
  const message = err?.message ?? "Internal error";
  const details = err?.details;

  const status =
    code === "VALIDATION_ERROR" ? 400 :
    code === "NOT_FOUND" ? 404 :
    code === "CONFLICT" ? 409 :
    500;

  return sendJson(res, status, { ok: false, code, message, details });
}
