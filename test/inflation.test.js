import test from "node:test";
import assert from "node:assert/strict";
import { inflationPulse } from "../src/sim/inflation.js";

test("eHEX inflation pulse: now thinner than 2021-23 era", () => {
  const p = inflationPulse({ chain: "ehex" });
  assert.ok(p.headline.length > 20);
  assert.ok(p.windows.now90d.payoutPerTMedian < p.windows.era2021_2023.payoutPerTMedian);
  assert.ok(p.drop.payoutVsEra > 0.4);
  assert.ok(p.sparkline.points.length > 24);
});
