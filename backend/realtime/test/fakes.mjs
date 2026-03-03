export function makeFakePool({ queries = {}, connectClient = null } = {}) {
  const calls = [];

  function normalize(sql) {
    return String(sql).replace(/\s+/g, " ").trim().toLowerCase();
  }

  async function runQuery(sql, params) {
    const key = normalize(sql);
    if (queries[key]) return await queries[key](params);
    return { rows: [], rowCount: 0 };
  }

  const pool = {
    calls,
    async query(sql, params) {
      calls.push({ sql, params, via: "pool" });
      return runQuery(sql, params);
    },
    async connect() {
      const base = connectClient ? await connectClient(calls) : null;

      const client = base ?? {
        async query(sql, params) {
          return runQuery(sql, params);
        },
        async release() {},
      };

      // Decorate query so we always log calls, even for custom clients
      const origQuery = client.query.bind(client);
      client.query = async (sql, params) => {
        calls.push({ sql, params, via: "client" });
        return origQuery(sql, params);
      };

      // Ensure release exists
      if (!client.release) client.release = async () => {};
      return client;
    },
  };

  return pool;
}
