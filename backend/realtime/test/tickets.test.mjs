import test from "node:test";
import assert from "node:assert/strict";
import { makeFakePool } from "./fakes.mjs";
import { decLine, incLine, removeLine, setLineNote } from "../src/domain/tickets.mjs";

test("tickets.decLine deletes line when qty<=1", async () => {
  const pool = makeFakePool({
    queries: {
      "select qty from ticket_lines where id=$1": async () => ({ rows: [{ qty: 1 }] }),
      "delete from ticket_lines where id=$1": async () => ({ rowCount: 1 }),
      "update ticket_lines set qty=qty-1 where id=$1": async () => ({ rowCount: 1 }),
      "begin": async () => ({}),
      "commit": async () => ({}),
      "rollback": async () => ({}),
    },
    connectClient: (calls) => ({
      calls,
      async query(sql, params) {
        const key = String(sql).replace(/\s+/g," ").trim().toLowerCase();
        if (key === "begin" || key === "commit" || key === "rollback") return {};
        if (key === "select qty from ticket_lines where id=$1") return { rows: [{ qty: 1 }] };
        if (key === "delete from ticket_lines where id=$1") return { rowCount: 1 };
        return { rows: [], rowCount: 0 };
      },
      async release() {}
    })
  });

  const ok = await decLine(pool, 123);
  assert.equal(ok, true);
  const del = pool.calls.find(c => c.sql.toLowerCase().includes("delete from ticket_lines"));
  assert.ok(del, "expected delete query");
});

test("tickets.decLine decrements when qty>1", async () => {
  const pool = makeFakePool({
    connectClient: (calls) => ({
      calls,
      async query(sql, params) {
        const key = String(sql).replace(/\s+/g," ").trim().toLowerCase();
        if (key === "begin" || key === "commit" || key === "rollback") return {};
        if (key === "select qty from ticket_lines where id=$1") return { rows: [{ qty: 3 }] };
        if (key === "update ticket_lines set qty=qty-1 where id=$1") return { rowCount: 1 };
        return { rows: [], rowCount: 0 };
      },
      async release() {}
    })
  });

  const ok = await decLine(pool, 123);
  assert.equal(ok, true);
  const upd = pool.calls.find(c => c.sql.toLowerCase().includes("set qty=qty-1"));
  assert.ok(upd, "expected decrement query");
});

test("tickets.incLine returns false if line missing", async () => {
  const pool = makeFakePool({
    queries: {
      "update ticket_lines set qty=qty+1 where id=$1": async () => ({ rowCount: 0 }),
    }
  });
  const ok = await incLine(pool, 999);
  assert.equal(ok, false);
});

test("tickets.removeLine returns true when deleted", async () => {
  const pool = makeFakePool({
    queries: {
      "delete from ticket_lines where id=$1": async () => ({ rowCount: 1 }),
    }
  });
  const ok = await removeLine(pool, 5);
  assert.equal(ok, true);
});

test("tickets.setLineNote trims note to 400 chars", async () => {
  let gotNote = null;
  const pool = makeFakePool({
    queries: {
      "update ticket_lines set note=$2 where id=$1": async (params) => {
        gotNote = params[1];
        return { rowCount: 1 };
      }
    }
  });
  const long = "x".repeat(450);
  const ok = await setLineNote(pool, 1, long);
  assert.equal(ok, true);
  assert.equal(gotNote.length, 400);
});
