import {
  loadFulldata,
  loadEhexUsdBars,
  priceOnOrBefore,
  latestPrice,
  priceFromFulldataRow,
  rowNearDate,
  hexDayFromDateUTC,
  dateUTCFromHexDay,
  btcUsdOnOrBefore,
} from "../data/load.js";
import { tSharesFromHex, effectiveHexWithBonus } from "../math/shares.js";
import { accrueStake } from "../math/accrual.js";
import { applyEndPenalties } from "../math/penalties.js";

const PULSE_LAUNCH = "2022-05-13";

/** Days so maturity lands on markDay (HEX: maturity = start + days - 1). */
export function stakeDaysToEndOn(startDay, markDay) {
  const raw = Math.floor(markDay) - Math.floor(startDay) + 1;
  return Math.max(1, Math.min(5555, raw));
}

/**
 * @param {object} input
 * @param {number} [input.amount] HEX amount (ignored when spendUsd set)
 * @param {number} [input.spendUsd] USD budget → HEX at entry print
 * @param {string} input.buyDate YYYY-MM-DD
 * @param {number} [input.stakeDays] required unless endToday
 * @param {boolean} [input.endToday] stake length = buy → mark (mature end on mark day)
 * @param {"mark"|"maturity"} [input.endAt] accrue to mark, or through full term (data-capped)
 * @param {boolean} [input.applyPenalties] apply early/late if ending vs mark day
 * @param {"ehex"|"phex"} [input.chain]
 * @param {string} [input.markDate] YYYY-MM-DD (default: latest data)
 * @param {boolean} [input.bpdExtra] add lunagray-style BPD credit
 * @param {boolean} [input.applyBonus] LPB/BPB (default true)
 */
export function simulateOnce(input) {
  const buyDate = String(input.buyDate);
  const chain = input.chain === "phex" ? "phex" : "ehex";
  const bpdExtra = Boolean(input.bpdExtra);
  const applyBonus = input.applyBonus !== false;
  const endToday = Boolean(input.endToday);
  const endAt = input.endAt === "maturity" ? "maturity" : "mark";
  const applyPenalties = Boolean(input.applyPenalties);
  const spendUsd =
    input.spendUsd != null && input.spendUsd !== ""
      ? Number(input.spendUsd)
      : null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(buyDate)) throw new Error("buyDate YYYY-MM-DD");
  if (spendUsd != null && !(spendUsd > 0)) throw new Error("spendUsd must be > 0");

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

  let markDate = input.markDate || null;
  let markDay;
  if (markDate) {
    markDay = hexDayFromDateUTC(markDate + "T00:00:00Z");
  } else {
    markDay = full.maxDay;
    markDate = dateUTCFromHexDay(markDay);
  }

  let stakeDays;
  if (endToday) {
    stakeDays = stakeDaysToEndOn(startDay, Math.min(markDay, full.maxDay));
    if (stakeDays >= 5555) {
      warnings.push(
        "Buy→mark span capped at 5555d (protocol max). Mark may be past a max-length maturity.",
      );
    }
  } else {
    stakeDays = Math.floor(Number(input.stakeDays));
    if (!(stakeDays >= 1 && stakeDays <= 5555)) {
      throw new Error("stakeDays 1..5555 (or pass endToday)");
    }
  }

  // Entry/mark prices (entry needed early for spendUsd → HEX)
  let entryUsd;
  let markUsd;
  let priceSource;
  const maturityDay = startDay + stakeDays - 1;
  const accrueThrough =
    endAt === "maturity" || endToday
      ? Math.min(maturityDay, full.maxDay, markDay)
      : Math.min(markDay, full.maxDay);
  let priceDate = markDate;
  if (endAt === "maturity" && !endToday) {
    priceDate = dateUTCFromHexDay(Math.min(maturityDay, full.maxDay));
  }

  if (chain === "ehex") {
    const bars = loadEhexUsdBars();
    const entryBar = priceOnOrBefore(bars, buyDate);
    const markBar = priceOnOrBefore(bars, priceDate);
    entryUsd = entryBar?.c ?? null;
    markUsd = markBar?.c ?? latestPrice(bars)?.c ?? null;
    priceSource = "HEX-USD-1D.json";
    if (entryUsd == null) warnings.push("Missing entry USD from OHLC; tried fulldata UV");
    if (entryUsd == null) entryUsd = priceFromFulldataRow(entryRow, chain);
    if (markUsd == null) {
      const markRow = full.byDay.get(Math.min(accrueThrough, full.maxDay));
      markUsd = priceFromFulldataRow(markRow, chain);
    }
  } else {
    priceSource = "fulldatapulsechain pricePulseX/UV";
    entryUsd = priceFromFulldataRow(entryRow, chain);
    const markRow =
      full.byDay.get(Math.min(accrueThrough, full.maxDay)) || entryRow;
    markUsd = priceFromFulldataRow(markRow, chain);
    priceDate = String(markRow.date).slice(0, 10);
  }

  let amount;
  if (spendUsd != null) {
    if (!(entryUsd > 0)) throw new Error("Need entry USD to convert spendUsd → HEX");
    amount = spendUsd / entryUsd;
  } else {
    amount = Number(input.amount);
    if (!(amount > 0)) throw new Error("amount must be > 0");
  }

  const daysForShares = applyBonus ? stakeDays : 1;
  const tShares = tSharesFromHex(amount, daysForShares, rate);
  const effectiveHex = effectiveHexWithBonus(amount, daysForShares);

  if (endAt === "maturity" && maturityDay > full.maxDay) {
    warnings.push(
      `Maturity day ${maturityDay} is beyond data (max ${full.maxDay}); accrued only through available days.`,
    );
  }

  const accrued = accrueStake({
    principalHex: amount,
    tShares,
    byDay: full.byDay,
    startDay,
    stakeDays,
    todayDay: accrueThrough,
    bpdExtra,
  });

  let penalty = { kind: "none", penaltyHex: 0, netHex: accrued.endHex };
  if (applyPenalties) {
    if (endAt === "maturity" && maturityDay > full.maxDay && !endToday) {
      warnings.push("Penalties skipped: stake not mature in available data.");
    } else {
      penalty = applyEndPenalties({
        principalHex: amount,
        interestHex: accrued.interestHex,
        startDay,
        stakedDays: stakeDays,
        markDay: Math.min(markDay, full.maxDay),
        maturityDay,
      });
    }
  }

  const endHexNet = applyPenalties ? penalty.netHex : accrued.endHex;

  const costUsd = entryUsd != null ? amount * entryUsd : null;
  const liquidMarkUsd = markUsd != null ? amount * markUsd : null;
  const stakedMarkUsd = markUsd != null ? endHexNet * markUsd : null;
  const liquidPnl = costUsd != null && liquidMarkUsd != null ? liquidMarkUsd - costUsd : null;
  const stakedPnl = costUsd != null && stakedMarkUsd != null ? stakedMarkUsd - costUsd : null;
  const breakEvenMarkUsd = costUsd != null && endHexNet > 0 ? costUsd / endHexNet : null;

  let btc = null;
  if (chain === "ehex") {
    const entryBtc = btcUsdOnOrBefore(buyDate);
    const markBtc = btcUsdOnOrBefore(priceDate);
    if (entryBtc && markBtc && costUsd != null) {
      const costBtc = costUsd / entryBtc.c;
      const stakedBtc = stakedMarkUsd != null ? stakedMarkUsd / markBtc.c : null;
      const liquidBtc = liquidMarkUsd != null ? liquidMarkUsd / markBtc.c : null;
      btc = {
        entryBtcUsd: entryBtc.c,
        markBtcUsd: markBtc.c,
        costBtc,
        stakedBtc,
        liquidBtc,
        stakedPnlBtc: stakedBtc != null ? stakedBtc - costBtc : null,
        liquidPnlBtc: liquidBtc != null ? liquidBtc - costBtc : null,
        source: "HEX-USD / HEX-BTC",
      };
    }
  }

  if (buyDate >= "2020-04-15" && buyDate <= "2020-05-15") {
    warnings.push(
      "Apr→May 2020 HEX-USD jumped ~10× in OHLC (real print spike in vendored series, not a join bug).",
    );
  }

  return {
    input: {
      amount,
      spendUsd: spendUsd != null ? spendUsd : null,
      buyDate,
      stakeDays,
      endToday,
      endAt: endToday ? "mark" : endAt,
      applyPenalties,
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
    accrued: {
      ...accrued,
      penalty,
      endHexGross: accrued.endHex,
      endHex: endHexNet,
    },
    mark: {
      date: priceDate,
      day: Math.min(accrueThrough, full.maxDay),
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
      btc,
    },
    meta: {
      priceSource,
      dataMaxDay: full.maxDay,
      warnings,
      claimGrade: {
        shares: "protocol-math",
        dailyAccrual: "fulldata",
        penalties: applyPenalties ? "hex-watch-shaped" : "none",
        bpdExtra: bpdExtra ? "lunagray-estimated" : "omitted-use-fulldata-only",
        prices: chain === "ehex" ? "ohlc-vendored" : "fulldata-pulsex-or-uv",
        btc: btc ? "derived-hex-usd-over-hex-btc" : "n/a",
        buyMarks: "chart-approx",
      },
    },
  };
}
