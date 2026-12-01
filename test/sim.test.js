import test from "node:test";
import assert from "node:assert/strict";
import { simulateOnce } from "../src/sim/once.js";

test("liquid Jul 2020 bag is USD underwater at current spot", () => {
  const r = simulateOnce({
    amount: 1_000_000,
    buyDate: "2020-07-15",
    stakeDays: 5555,
    chain: "ehex",
  });
  assert.equal(r.mark.profitableLiquidUsd, false);
  assert.ok(r.entry.costUsd > 2000);
  assert.ok(r.mark.liquidMarkUsd < 1000);
});

test("staked jul 2020 ends with more HEX than principal", () => {
  const r = simulateOnce({
    amount: 1_000_000,
    buyDate: "2020-07-15",
    stakeDays: 5555,
    chain: "ehex",
  });
  assert.ok(r.accrued.endHex > 1_000_000);
  assert.ok(r.entry.tShares > 200); // LPB on long stake
});

test("break-even mark is cost / endHex", () => {
  const r = simulateOnce({
    amount: 1_000_000,
    buyDate: "2020-07-15",
    stakeDays: 5555,
  });
  const expected = r.entry.costUsd / r.accrued.endHex;
  assert.ok(Math.abs(r.mark.breakEvenMarkUsd - expected) < 1e-12);
});
