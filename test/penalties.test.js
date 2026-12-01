import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateEarlyPenaltyHex,
  applyEndPenalties,
} from "../src/math/penalties.js";
import { simulateOnce } from "../src/sim/once.js";

test("early penalty scales with served days", () => {
  const p = estimateEarlyPenaltyHex(1_000_000, 500_000, 5555, 100);
  assert.ok(p > 0);
  assert.ok(p <= 1_500_000);
});

test("on maturity day → mature, zero penalty", () => {
  const maturityDay = 100 + 365 - 1;
  const r = applyEndPenalties({
    principalHex: 1e6,
    interestHex: 1e6,
    startDay: 100,
    stakedDays: 365,
    markDay: maturityDay,
    maturityDay,
  });
  assert.equal(r.kind, "mature");
  assert.equal(r.penaltyHex, 0);
});

test("eHEX once includes derived BTC block", () => {
  const r = simulateOnce({
    amount: 1_000_000,
    buyDate: "2020-07-15",
    stakeDays: 5555,
    chain: "ehex",
  });
  assert.ok(r.mark.btc);
  assert.ok(r.mark.btc.costBtc > 0);
  assert.equal(r.accrued.penalty.kind, "none");
});

test("applyPenalties on still-locked max stake is early", () => {
  const r = simulateOnce({
    amount: 1_000_000,
    buyDate: "2020-07-15",
    stakeDays: 5555,
    chain: "ehex",
    applyPenalties: true,
  });
  assert.equal(r.accrued.penalty.kind, "early");
  assert.ok(r.accrued.endHex < r.accrued.endHexGross);
});
