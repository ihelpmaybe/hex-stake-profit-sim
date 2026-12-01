import { simulateOnce } from "../src/sim/once.js";
import { runBuyCases } from "../src/sim/buyCases.js";
import { inflationPulse } from "../src/sim/inflation.js";
import { runAmountMatrix } from "../src/sim/matrix.js";
import { sweepBuyDates } from "../src/sim/sweep.js";

const checks = [];
function ok(name, cond, detail = "") {
  checks.push({ name, pass: Boolean(cond), detail });
  const mark = cond ? "OK " : "FAIL";
  console.log(`${mark} ${name}${detail ? " — " + detail : ""}`);
}

const jul = simulateOnce({
  amount: 1_000_000,
  buyDate: "2020-07-15",
  stakeDays: 5555,
  chain: "ehex",
});
ok("jul2020 runs", jul.mark.stakedMarkUsd != null);
ok("jul2020 underwater", jul.mark.profitableStakedUsd === false);

const bc = runBuyCases({ amount: 1_000_000 });
ok("buy-cases", bc.summary.ok >= 6, `ok=${bc.summary.ok}`);

const inf = inflationPulse({ chain: "ehex" });
ok("inflation thinner", inf.drop.payoutVsEra > 0.4, inf.headline.slice(0, 80));

const mx = runAmountMatrix({ buyDate: "2020-07-15", endToday: true, chain: "ehex" });
ok("matrix cells", mx.cells.filter((c) => c.ok).length >= 4);

const sw = sweepBuyDates({
  amount: 1_000_000,
  endToday: true,
  stepDays: 90,
  from: "2020-01-01",
  to: "2020-06-01",
});
ok("sweep rows", sw.rows.some((r) => !r.error));

const failed = checks.filter((c) => !c.pass);
if (failed.length) {
  console.error(`smoke failed: ${failed.length}`);
  process.exit(1);
}
console.log(`smoke passed: ${checks.length}`);
