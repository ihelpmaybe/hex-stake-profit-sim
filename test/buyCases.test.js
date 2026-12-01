import test from "node:test";
import assert from "node:assert/strict";
import { runBuyCases, CHART_BUY_CASES } from "../src/sim/buyCases.js";

test("chart buy-cases pack runs end-today for each mark", () => {
  const pack = runBuyCases({ amount: 1_000_000, chain: "ehex" });
  assert.equal(pack.mode, "end-today");
  assert.equal(pack.results.length, CHART_BUY_CASES.length);
  assert.ok(pack.summary.ok >= 5);
  for (const row of pack.results.filter((r) => r.ok)) {
    assert.equal(row.result.input.endToday, true);
    assert.equal(row.result.accrued.stillLocked, false);
  }
});
