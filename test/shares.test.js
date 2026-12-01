import test from "node:test";
import assert from "node:assert/strict";
import { tSharesFromHex, effectiveHexWithBonus } from "../src/math/shares.js";

test("1d stake ≈ principal / rate (tiny size bonus only)", () => {
  const rate = 10502.5;
  const t = tSharesFromHex(1_000_000, 1, rate);
  assert.ok(t > 95 && t < 96);
});

test("5555d LPB roughly triples effective HEX vs 1d", () => {
  const e1 = effectiveHexWithBonus(1_000_000, 1);
  const eMax = effectiveHexWithBonus(1_000_000, 5555);
  assert.ok(eMax / e1 > 2.5 && eMax / e1 < 3.2);
});

test("longer stake → more T-shares", () => {
  const rate = 10502.5;
  const short = tSharesFromHex(1_000_000, 365, rate);
  const long = tSharesFromHex(1_000_000, 5555, rate);
  assert.ok(long > short);
});
