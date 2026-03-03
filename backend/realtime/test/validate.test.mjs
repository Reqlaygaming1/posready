import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { parseWith } from "../src/validate.mjs";

test("validate.parseWith throws VALIDATION_ERROR with issues", async () => {
  const schema = z.object({ n: z.number().int().positive() });
  try {
    parseWith(schema, { n: -1 });
    assert.fail("expected throw");
  } catch (e) {
    assert.equal(e.code, "VALIDATION_ERROR");
    assert.ok(e.details?.issues?.length);
  }
});
