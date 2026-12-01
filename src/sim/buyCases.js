import { simulateOnce } from "./once.js";

/**
 * Approximate “BUY case” marks from CoinTrader HEX/USD chart snapshot Sug9B
 * (2026-12-01). Dates are visual estimates — claim grade: guessed.
 */
export const CHART_BUY_CASES = [
  {
    id: "jul2020",
    label: "Jul 2020",
    buyDate: "2020-07-15",
    note: "Asker headline: 1M HEX summer 2020",
  },
  {
    id: "late2020-bpd",
    label: "Late 2020 · BPD area",
    buyDate: "2020-11-19",
    note: "Black vertical / early buy arc on chart",
  },
  {
    id: "early2021",
    label: "Early 2021 climb",
    buyDate: "2021-03-01",
    note: "First climb buy mark",
  },
  {
    id: "mid2021",
    label: "Mid 2021 uptrend",
    buyDate: "2021-07-01",
    note: "Mid-rally buy mark",
  },
  {
    id: "late2021",
    label: "Late 2021 peak zone",
    buyDate: "2021-10-15",
    note: "Near-ATH zone buy mark",
  },
  {
    id: "early2023",
    label: "Early 2023 relief",
    buyDate: "2023-02-01",
    note: "Relief-rally buy mark",
  },
  {
    id: "early2025",
    label: "Early 2025 spike",
    buyDate: "2025-02-15",
    note: "Late spike buy mark",
  },
];

/**
 * Chart question: buy at each mark → stake until mark day = end-stake day.
 * @param {object} opts
 * @param {number} [opts.amount]
 * @param {number} [opts.spendUsd]
 * @param {"ehex"|"phex"} [opts.chain]
 * @param {boolean} [opts.bpdExtra]
 * @param {boolean} [opts.applyPenalties]
 * @param {string} [opts.markDate]
 * @param {Array<{id:string,label:string,buyDate:string,note?:string}>} [opts.cases]
 */
export function runBuyCases({
  amount = 1_000_000,
  spendUsd = null,
  chain = "ehex",
  bpdExtra = false,
  applyPenalties = false,
  markDate = undefined,
  cases = CHART_BUY_CASES,
} = {}) {
  const results = [];
  for (const c of cases) {
    try {
      const result = simulateOnce({
        amount: spendUsd != null ? undefined : amount,
        spendUsd: spendUsd != null ? spendUsd : undefined,
        buyDate: c.buyDate,
        endToday: true,
        applyPenalties,
        chain,
        bpdExtra,
        markDate,
      });
      results.push({ ...c, ok: true, result });
    } catch (e) {
      results.push({ ...c, ok: false, error: String(e.message || e) });
    }
  }

  const ok = results.filter((r) => r.ok);
  const green = ok.filter((r) => r.result.mark.profitableStakedUsd);
  const best = ok
    .slice()
    .sort(
      (a, b) =>
        (b.result.mark.stakedPnlPct ?? -Infinity) -
        (a.result.mark.stakedPnlPct ?? -Infinity),
    )[0];
  const worst = ok
    .slice()
    .sort(
      (a, b) =>
        (a.result.mark.stakedPnlPct ?? Infinity) -
        (b.result.mark.stakedPnlPct ?? Infinity),
    )[0];

  return {
    mode: "end-today",
    question:
      "What is the real USD value of each buy-case bag if today is the end-stake date?",
    amount: spendUsd != null ? null : amount,
    spendUsd,
    chain,
    bpdExtra,
    applyPenalties,
    markDate: ok[0]?.result.mark.date || markDate || null,
    claimGrade: "buy-dates-guessed-from-chart",
    summary: {
      runs: results.length,
      ok: ok.length,
      green: green.length,
      bestId: best?.id || null,
      bestLabel: best?.label || null,
      bestPnlPct: best?.result.mark.stakedPnlPct ?? null,
      worstId: worst?.id || null,
      worstLabel: worst?.label || null,
      worstPnlPct: worst?.result.mark.stakedPnlPct ?? null,
    },
    results,
  };
}
