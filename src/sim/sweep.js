import { simulateOnce } from "./once.js";
import { loadFulldata, dateUTCFromHexDay } from "../data/load.js";

function addDaysIso(iso, days) {
  const ms = Date.parse(iso + "T00:00:00Z") + days * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Sweep buy dates; find first USD-green staked mark at current price.
 */
export function sweepBuyDates({
  amount = 1_000_000,
  stakeDays = 5555,
  chain = "ehex",
  from = "2019-12-04",
  to = null,
  stepDays = 30,
  bpdExtra = false,
} = {}) {
  const full = loadFulldata(chain);
  const end = to || dateUTCFromHexDay(full.maxDay);
  const rows = [];
  let firstGreen = null;
  let d = from;
  while (d <= end) {
    try {
      const r = simulateOnce({
        amount,
        buyDate: d,
        stakeDays,
        chain,
        bpdExtra,
      });
      const green = r.mark.profitableStakedUsd === true;
      const row = {
        buyDate: d,
        entryDay: r.entry.day,
        entryUsd: r.entry.entryUsd,
        costUsd: r.entry.costUsd,
        tShares: r.entry.tShares,
        endHex: r.accrued.endHex,
        markUsd: r.mark.markUsd,
        stakedMarkUsd: r.mark.stakedMarkUsd,
        stakedPnlUsd: r.mark.stakedPnlUsd,
        stakedPnlPct: r.mark.stakedPnlPct,
        breakEvenMarkUsd: r.mark.breakEvenMarkUsd,
        green,
      };
      rows.push(row);
      if (green && !firstGreen) firstGreen = row;
    } catch (e) {
      rows.push({ buyDate: d, error: String(e.message || e) });
    }
    d = addDaysIso(d, stepDays);
  }
  return {
    amount,
    stakeDays,
    chain,
    stepDays,
    bpdExtra,
    from,
    to: end,
    firstGreenBuyDate: firstGreen?.buyDate ?? null,
    firstGreen,
    rows,
  };
}
