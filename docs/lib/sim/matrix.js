import { simulateOnce } from "./once.js";

export const DEFAULT_AMOUNTS = [10_000, 100_000, 1_000_000, 10_000_000];
export const DEFAULT_LENGTHS = [365, 1820, 3650, 5555];

/**
 * Amount × length grid for one buy date (BPB size sensitivity).
 */
export function runAmountMatrix({
  buyDate,
  amounts = DEFAULT_AMOUNTS,
  lengths = DEFAULT_LENGTHS,
  chain = "ehex",
  endToday = false,
  stakeDays = 5555,
  bpdExtra = false,
  applyPenalties = false,
  markDate = undefined,
} = {}) {
  if (!buyDate) throw new Error("buyDate required");
  const cells = [];
  for (const amount of amounts) {
    for (const days of endToday ? [null] : lengths) {
      try {
        const result = simulateOnce({
          amount,
          buyDate,
          stakeDays: endToday ? undefined : days || stakeDays,
          endToday,
          chain,
          bpdExtra,
          applyPenalties,
          markDate,
        });
        cells.push({
          ok: true,
          amount,
          stakeDays: result.input.stakeDays,
          tShares: result.entry.tShares,
          endHex: result.accrued.endHex,
          costUsd: result.entry.costUsd,
          stakedMarkUsd: result.mark.stakedMarkUsd,
          stakedPnlUsd: result.mark.stakedPnlUsd,
          stakedPnlPct: result.mark.stakedPnlPct,
          breakEvenMarkUsd: result.mark.breakEvenMarkUsd,
          green: result.mark.profitableStakedUsd,
        });
      } catch (e) {
        cells.push({
          ok: false,
          amount,
          stakeDays: endToday ? null : days,
          error: String(e.message || e),
        });
      }
    }
  }
  return {
    buyDate,
    chain,
    endToday,
    bpdExtra,
    applyPenalties,
    amounts,
    lengths: endToday ? ["end-today"] : lengths,
    cells,
  };
}

/** Short paste reply for the original asker question. */
export function buildAskerReply({ onceJul, inflation, firstGreen } = {}) {
  const lines = [];
  lines.push(
    "Quick take (counterfactual math, not advice): “profitable” = USD today vs what you paid — not “more HEX than you staked.”",
  );
  if (onceJul?.ok !== false && onceJul?.mark) {
    const r = onceJul;
    lines.push(
      `1M HEX bought ~${r.input.buyDate}, max-style stake mark: cost ~$${Math.round(r.entry.costUsd).toLocaleString()}, staked bag ~$${Math.round(r.mark.stakedMarkUsd).toLocaleString()} (${r.mark.stakedPnlPct?.toFixed(0)}%) → ${r.mark.profitableStakedUsd ? "USD green" : "still USD down"} at ~$${r.mark.markUsd}. Break-even spot ~$${r.mark.breakEvenMarkUsd?.toPrecision(4)}.`,
    );
  }
  if (firstGreen) {
    lines.push(
      `On a buy-date sweep, first USD-green max-stake buys show up around ${firstGreen} (early cheap prints). Later 2020 / 2021 buys are the pain.`,
    );
  }
  if (inflation?.headline) {
    lines.push(`Inflation: ${inflation.headline}`);
  }
  lines.push("pHEX is a separate price path after Pulse launch — same idea, different numbers.");
  return lines.join("\n\n");
}
