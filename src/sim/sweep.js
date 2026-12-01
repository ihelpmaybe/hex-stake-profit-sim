import { simulateOnce } from "./once.js";
import { loadFulldata, dateUTCFromHexDay } from "../data/load.js";

function addDaysIso(iso, days) {
  const ms = Date.parse(iso + "T00:00:00Z") + days * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

const PULSE_LAUNCH = "2022-05-13";

/**
 * Sweep buy dates; find first USD-green staked mark at current price.
 */
export function sweepBuyDates({
  amount = 1_000_000,
  spendUsd = null,
  stakeDays = 5555,
  endToday = false,
  applyPenalties = false,
  chain = "ehex",
  from = null,
  to = null,
  stepDays = 30,
  bpdExtra = false,
  markDate = undefined,
} = {}) {
  const full = loadFulldata(chain);
  const startDefault = chain === "phex" ? PULSE_LAUNCH : "2019-12-04";
  const start = from || startDefault;
  if (chain === "phex" && start < PULSE_LAUNCH) {
    throw new Error(`pHEX sweep must start on/after ${PULSE_LAUNCH}`);
  }
  const end = to || dateUTCFromHexDay(full.maxDay);
  const rows = [];
  let firstGreen = null;
  let d = start;
  while (d <= end) {
    try {
      const r = simulateOnce({
        amount: spendUsd != null ? undefined : amount,
        spendUsd: spendUsd != null ? spendUsd : undefined,
        buyDate: d,
        stakeDays: endToday ? undefined : stakeDays,
        endToday,
        applyPenalties,
        chain,
        bpdExtra,
        markDate,
      });
      const green = r.mark.profitableStakedUsd === true;
      const row = {
        buyDate: d,
        entryDay: r.entry.day,
        entryUsd: r.entry.entryUsd,
        costUsd: r.entry.costUsd,
        tShares: r.entry.tShares,
        stakeDays: r.input.stakeDays,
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
    amount: spendUsd != null ? null : amount,
    spendUsd,
    stakeDays: endToday ? null : stakeDays,
    endToday,
    applyPenalties,
    chain,
    stepDays,
    bpdExtra,
    from: start,
    to: end,
    firstGreenBuyDate: firstGreen?.buyDate ?? null,
    firstGreen,
    rows,
  };
}
