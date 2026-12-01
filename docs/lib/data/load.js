/** Browser data loader — fetch vendored JSON (GitHub Pages). */

/** docs/lib/data/load.js → docs/data/<name> */
function dataUrl(name) {
  return new URL(`../../data/${name}`, import.meta.url).href;
}

const FILES = {
  ehexFulldata: () => dataUrl("fulldataethereum.json"),
  phexFulldata: () => dataUrl("fulldatapulsechain.json"),
  ehexUsd: () => dataUrl("HEX-USD-1D.json"),
  ehexBtc: () => dataUrl("HEX-BTC-1D.json"),
};

const cache = new Map();

async function fetchJson(url) {
  if (cache.has(url)) return cache.get(url);
  const res = await fetch(url, { cache: "force-cache" });
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  const j = await res.json();
  cache.set(url, j);
  return j;
}

export const HEX_DAY1_UTC = Date.UTC(2019, 11, 4);

export function hexDayFromDateUTC(dateIsoOrMs) {
  const ms = typeof dateIsoOrMs === "number" ? dateIsoOrMs : Date.parse(dateIsoOrMs);
  if (Number.isNaN(ms)) throw new Error(`Bad date: ${dateIsoOrMs}`);
  return Math.floor((ms - HEX_DAY1_UTC) / 86400000) + 1;
}

export function dateUTCFromHexDay(day) {
  const ms = HEX_DAY1_UTC + (day - 1) * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

function fieldCount(r) {
  return Object.keys(r).filter((k) => r[k] != null).length;
}

function indexFulldata(rows, chain, file) {
  if (!Array.isArray(rows)) throw new Error(`Fulldata not array: ${file}`);
  const byDay = new Map();
  for (const r of rows) {
    if (r.currentDay == null) continue;
    const prev = byDay.get(r.currentDay);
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

const fullCache = new Map();

export async function loadFulldataAsync(chain = "ehex") {
  const key = chain === "phex" ? "phex" : "ehex";
  if (fullCache.has(key)) return fullCache.get(key);
  const url = key === "phex" ? FILES.phexFulldata() : FILES.ehexFulldata();
  const rows = await fetchJson(url);
  const full = indexFulldata(rows, key, url);
  fullCache.set(key, full);
  return full;
}

/** Sync-shaped API after warm(); throws if not warmed. */
export function loadFulldata(chain = "ehex") {
  const key = chain === "phex" ? "phex" : "ehex";
  const hit = fullCache.get(key);
  if (!hit) {
    throw new Error("Data not ready — wait for warm() / first paint");
  }
  return hit;
}

function mapOhlc(j) {
  const bars = j.bars || j.data || j;
  return bars
    .map((b) => ({
      t: b.t ?? b.time,
      c: Number(b.c ?? b.close),
      date: new Date((b.t ?? b.time) * 1000).toISOString().slice(0, 10),
    }))
    .filter((b) => b.t && Number.isFinite(b.c));
}

let usdBars = null;
let btcBars = null;

export async function warmBrowserData() {
  await Promise.all([
    loadFulldataAsync("ehex"),
    loadFulldataAsync("phex"),
    fetchJson(FILES.ehexUsd()).then((j) => {
      usdBars = mapOhlc(j);
    }),
    fetchJson(FILES.ehexBtc()).then((j) => {
      btcBars = mapOhlc(j);
    }),
  ]);
}

export function loadEhexUsdBars() {
  if (!usdBars) throw new Error("USD bars not warmed");
  return usdBars;
}

export function loadEhexBtcBars() {
  if (!btcBars) throw new Error("BTC bars not warmed");
  return btcBars;
}

export function priceOnOrBefore(bars, dateIso) {
  const target = Date.parse(dateIso + "T00:00:00Z") / 1000;
  let best = null;
  for (const b of bars) {
    if (b.t <= target) best = b;
    else break;
  }
  if (!best && bars.length) best = bars[0];
  return best;
}

export function latestPrice(bars) {
  return bars[bars.length - 1] || null;
}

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
