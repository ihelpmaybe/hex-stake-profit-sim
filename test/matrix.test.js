import test from "node:test";
import assert from "node:assert/strict";
import { runAmountMatrix, buildAskerReply } from "../src/sim/matrix.js";
import { simulateOnce } from "../src/sim/once.js";
import { inflationPulse } from "../src/sim/inflation.js";

test("amount matrix end-today produces size cells", () => {
  const pack = runAmountMatrix({
    buyDate: "2020-07-15",
    endToday: true,
    chain: "ehex",
  });
  assert.ok(pack.cells.filter((c) => c.ok).length >= 4);
  const tiny = pack.cells.find((c) => c.ok && c.amount === 10_000);
  const fat = pack.cells.find((c) => c.ok && c.amount === 10_000_000);
  assert.ok(tiny && fat);
  assert.ok(fat.tShares / fat.amount > tiny.tShares / tiny.amount); // BPB helps big bags
});

test("asker reply is non-empty", () => {
  const onceJul = simulateOnce({
    amount: 1_000_000,
    buyDate: "2020-07-15",
    stakeDays: 5555,
  });
  const text = buildAskerReply({
    onceJul,
    inflation: inflationPulse({ chain: "ehex" }),
    firstGreen: "2020-01-03",
  });
  assert.ok(text.includes("1M HEX"));
  assert.ok(text.includes("Inflation"));
});
