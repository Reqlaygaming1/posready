import test from "node:test";
import assert from "node:assert/strict";
import { makeFakePool } from "./fakes.mjs";
import { paymentStatus } from "../src/domain/payments.mjs";

test("payments.paymentStatus calculates remaining", async () => {
  const pool = makeFakePool({
    queries: {
      "select coalesce(sum(qty*unit_price),0)::numeric(10,2) as total from ticket_lines where ticket_id=$1": async () => ({ rows: [{ total: "30.00" }] }),
      "select coalesce(sum(amount),0)::numeric(10,2) as paid from payments where ticket_id=$1": async () => ({ rows: [{ paid: "12.50" }] }),
    }
  });

  const s = await paymentStatus(pool, 10);
  assert.equal(s.total, 30);
  assert.equal(s.paid, 12.5);
  assert.equal(s.remaining, 17.5);
});

test("payments.paymentStatus never negative remaining", async () => {
  const pool = makeFakePool({
    queries: {
      "select coalesce(sum(qty*unit_price),0)::numeric(10,2) as total from ticket_lines where ticket_id=$1": async () => ({ rows: [{ total: "10.00" }] }),
      "select coalesce(sum(amount),0)::numeric(10,2) as paid from payments where ticket_id=$1": async () => ({ rows: [{ paid: "15.00" }] }),
    }
  });

  const s = await paymentStatus(pool, 10);
  assert.equal(s.remaining, 0);
});
