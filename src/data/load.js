import fs from "node:fs";
import { FILES } from "./paths.js";

function loadOhlcBars(file) {
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  const bars = j.bars || j.data || j;
  return bars
    .map((b) => ({
      t: b.t ?? b.time,
      c: Number(b.c ?? b.close),
      date: new Date((b.t ?? b.time) * 1000).toISOString().slice(0, 10),
    }))
    .filter((b) => b.t && Number.isFinite(b.c));
}

/** HEX day ≈ calendar: day 1 ~ 2019-12-04 UTC (matches fulldata). */
export const HEX_DAY1_UTC = Date.UTC(2019, 11, 4);

export function hexDayFromDateUTC(dateIsoOrMs) {
  const ms = typeof dateIsoOrMs === "number" ? dateIsoOrMs : Date.parse(dateIsoOrMs);
  if (Number.isNaN(ms)) throw new Error(`Bad date: ${dateIsoOrMs}`);
  const day = Math.floor((ms - HEX_DAY1_UTC) / 86400000) + 1;
  return day;
}

export function dateUTCFromHexDay(day) {
  const ms = HEX_DAY1_UTC + (day - 1) * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function loadFulldata(chain = "ehex") {
  const file = chain === "phex" ? FILES.phexFulldata : FILES.ehexFulldata;
  const rows = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(rows)) throw new Error(`Fulldata not array: ${file}`);
  const byDay = new Map();
  for (const r of rows) {
    if (r.currentDay == null) continue;
    const prev = byDay.get(r.currentDay);
    // Prefer richer row when duplicates (mirrored thin vs full).
    if (!prev || fieldCount(r) >= fieldCount(prev)) byDay.set(r.currentDay, r);
  }
  const days = [...byDay.keys()].sort((a, b) => a - b);
  return {
    chain,
    file,
    byDay,
    minDay: days[0],
    maxDay: days[days.length - 1],
    rowCount: byDay.size,
  };
}

function fieldCount(r) {
  return Object.keys(r).filter((k) => r[k] != null).length;
}

export function loadEhexUsdBars() {
  return loadOhlcBars(FILES.ehexUsd);
}

export function loadEhexBtcBars() {
  return loadOhlcBars(FILES.ehexBtc);
}

/** BTC-USD ≈ HEX-USD / HEX-BTC on matching dates. */
export function btcUsdOnOrBefore(dateIso) {
  const usd = priceOnOrBefore(loadEhexUsdBars(), dateIso);
  const btc = priceOnOrBefore(loadEhexBtcBars(), dateIso);
  if (!usd || !btc || !(btc.c > 0)) return null;
  return {
    date: usd.date,
    c: usd.c / btc.c,
    hexUsd: usd.c,
    hexBtc: btc.c,
  };
}

/** Closest bar on or before date (UTC YYYY-MM-DD). */
export function priceOnOrBefore(bars, dateIso) {
  const target = Date.parse(dateIso + "T00:00:00Z") / 1000;
  let best = null;
  for (const b of bars) {
    if (b.t <= target) best = b;
    else break;
  }
  if (!best && bars.length) {
    // before series start — use first
    best = bars[0];
  }
  return best;
}

export function latestPrice(bars) {
  return bars[bars.length - 1] || null;
}

/** pHEX mark from fulldata row — prefer PulseX print. */
export function priceFromFulldataRow(row, chain) {
  if (!row) return null;
  if (chain === "phex") {
    const p =
      row.pricePulseX ||
      row.priceUV2UV3 ||
      row.priceUV2 ||
      row.priceUV3 ||
      null;
    return p != null && p > 0 ? Number(p) : null;
  }
  const p = row.priceUV2UV3 || row.priceUV2 || row.priceUV3 || null;
  return p != null && p > 0 ? Number(p) : null;
}

export function rowNearDate(byDay, dateIso) {
  const want = hexDayFromDateUTC(dateIso + "T00:00:00Z");
  if (byDay.has(want)) return byDay.get(want);
  let best = null;
  let bd = Infinity;
  for (const [d, r] of byDay) {
    const dd = Math.abs(d - want);
    if (dd < bd) {
      bd = dd;
      best = r;
    }
  }
  return best;
}
