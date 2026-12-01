import {
  loadFulldata,
  loadEhexUsdBars,
  priceOnOrBefore,
  latestPrice,
  priceFromFulldataRow,
  rowNearDate,
  hexDayFromDateUTC,
  dateUTCFromHexDay,
} from "../data/load.js";
import { tSharesFromHex, effectiveHexWithBonus } from "../math/shares.js";
import { accrueStake } from "../math/accrual.js";

const PULSE_LAUNCH = "2022-05-13";

/**
 * @param {object} input
 * @param {number} input.amount HEX amount
 * @param {string} input.buyDate YYYY-MM-DD
 * @param {number} input.stakeDays
 * @param {"ehex"|"phex"} [input.chain]
 * @param {string} [input.markDate] YYYY-MM-DD (default: latest data)
 * @param {boolean} [input.bpdExtra] add lunagray-style BPD credit
 * @param {boolean} [input.applyBonus] LPB/BPB (default true)
 */
export function simulateOnce(input) {
  const amount = Number(input.amount);
  const buyDate = String(input.buyDate);
  const stakeDays = Math.floor(Number(input.stakeDays));
  const chain = input.chain === "phex" ? "phex" : "ehex";
  const bpdExtra = Boolean(input.bpdExtra);
  const applyBonus = input.applyBonus !== false;

  if (!(amount > 0)) throw new Error("amount must be > 0");
  if (!(stakeDays >= 1 && stakeDays <= 5555)) throw new Error("stakeDays 1..5555");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(buyDate)) throw new Error("buyDate YYYY-MM-DD");

  const warnings = [];
  if (chain === "phex" && buyDate < PULSE_LAUNCH) {
    warnings.push(
      `pHEX did not trade before Pulse launch (~${PULSE_LAUNCH}); pre-launch buys are N/A for real pHEX cost basis — fulldata prices may be mirrored junk.`,
    );
  }

  const full = loadFulldata(chain);
  const entryRow = rowNearDate(full.byDay, buyDate);
  if (!entryRow) throw new Error("No fulldata row near buy date");

  const startDay = entryRow.currentDay;
  const entryDate = String(entryRow.date).slice(0, 10);
  const rate = Number(entryRow.tshareRateHEX);
  if (!(rate > 0)) throw new Error(`No tshareRateHEX on day ${startDay}`);

  const daysForShares = applyBonus ? stakeDays : 1;
  const tShares = tSharesFromHex(amount, daysForShares, rate);
  const effectiveHex = effectiveHexWithBonus(amount, daysForShares);

  // Mark day
  let markDate = input.markDate || null;
  let markDay;
  if (markDate) {
    markDay = hexDayFromDateUTC(markDate + "T00:00:00Z");
  } else {
    markDay = full.maxDay;
    markDate = dateUTCFromHexDay(markDay);
  }

  const accrued = accrueStake({
    principalHex: amount,
    tShares,
    byDay: full.byDay,
    startDay,
    stakeDays,
    todayDay: markDay,
    bpdExtra,
  });

  // Prices
  let entryUsd;
  let markUsd;
  let priceSource;

  if (chain === "ehex") {
    const bars = loadEhexUsdBars();
    const entryBar = priceOnOrBefore(bars, buyDate);
    const markBar = input.markDate
      ? priceOnOrBefore(bars, input.markDate)
      : latestPrice(bars);
    entryUsd = entryBar?.c ?? null;
    markUsd = markBar?.c ?? null;
    priceSource = "HEX-USD-1D.json";
    if (entryUsd == null) warnings.push("Missing entry USD from OHLC; tried fulldata UV");
    if (entryUsd == null) entryUsd = priceFromFulldataRow(entryRow, chain);
    if (markUsd == null) {
      const markRow = full.byDay.get(Math.min(markDay, full.maxDay));
      markUsd = priceFromFulldataRow(markRow, chain);
    }
  } else {
    priceSource = "fulldatapulsechain pricePulseX/UV";
    entryUsd = priceFromFulldataRow(entryRow, chain);
    const markRow = full.byDay.get(Math.min(markDay, full.maxDay)) || entryRow;
    markUsd = priceFromFulldataRow(markRow, chain);
    if (input.markDate) markDate = String(markRow.date).slice(0, 10);
  }

  const costUsd = entryUsd != null ? amount * entryUsd : null;
  const liquidMarkUsd = markUsd != null ? amount * markUsd : null;
  const stakedMarkUsd = markUsd != null ? accrued.endHex * markUsd : null;
  const liquidPnl = costUsd != null && liquidMarkUsd != null ? liquidMarkUsd - costUsd : null;
  const stakedPnl = costUsd != null && stakedMarkUsd != null ? stakedMarkUsd - costUsd : null;
  const breakEvenMarkUsd =
    costUsd != null && accrued.endHex > 0 ? costUsd / accrued.endHex : null;

  return {
    input: {
      amount,
      buyDate,
      stakeDays,
      chain,
      markDate,
      bpdExtra,
      applyBonus,
    },
    entry: {
      date: entryDate,
      day: startDay,
      tshareRateHex: rate,
      entryUsd,
      costUsd,
      effectiveHex,
      tShares,
    },
    accrued,
    mark: {
      date: markDate,
      day: Math.min(markDay, full.maxDay),
      markUsd,
      liquidHex: amount,
      liquidMarkUsd,
      stakedMarkUsd,
      liquidPnlUsd: liquidPnl,
      liquidPnlPct: costUsd ? (liquidPnl / costUsd) * 100 : null,
      stakedPnlUsd: stakedPnl,
      stakedPnlPct: costUsd ? (stakedPnl / costUsd) * 100 : null,
      breakEvenMarkUsd,
      profitableStakedUsd: stakedPnl != null ? stakedPnl >= 0 : null,
      profitableLiquidUsd: liquidPnl != null ? liquidPnl >= 0 : null,
    },
    meta: {
      priceSource,
      dataMaxDay: full.maxDay,
      warnings,
      claimGrade: {
        shares: "protocol-math",
        dailyAccrual: "fulldata",
        bpdExtra: bpdExtra ? "lunagray-estimated" : "omitted-use-fulldata-only",
        prices: chain === "ehex" ? "ohlc-vendored" : "fulldata-pulsex-or-uv",
      },
    },
  };
}
