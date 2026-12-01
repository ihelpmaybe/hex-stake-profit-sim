import { loadFulldata } from "../data/load.js";

function listedOrImpliedApy(row) {
  if (row.actualAPYRate != null && Number(row.actualAPYRate) > 0) {
    return Number(row.actualAPYRate);
  }
  const payout = Number(row.payoutPerTshareHEX);
  const rate = Number(row.tshareRateHEX);
  if (payout > 0 && rate > 0) return (payout / rate) * 365 * 100;
  return null;
}

function median(nums) {
  if (!nums.length) return null;
  const a = nums.slice().sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/**
 * Where HEX stake “inflation” (daily T-share payout) has died to.
 * Primary signal: payoutPerTshareHEX. APY is supporting (can spike on weird days).
 */
export function inflationPulse({ chain = "ehex" } = {}) {
  const full = loadFulldata(chain);
  const days = [...full.byDay.keys()].sort((a, b) => a - b);
  const points = [];
  for (const d of days) {
    const row = full.byDay.get(d);
    const payoutPerT = Number(row.payoutPerTshareHEX);
    if (!(payoutPerT >= 0) || Number.isNaN(payoutPerT)) continue;
    points.push({
      day: d,
      date: String(row.date).slice(0, 10),
      payoutPerT,
      apy: listedOrImpliedApy(row),
      tshareRateHex: Number(row.tshareRateHEX) || null,
      dailyPayoutHex: Number(row.dailyPayoutHEX) || null,
    });
  }
  if (!points.length) throw new Error("No payout series in fulldata");

  // Monthly last-day samples for the sparkline
  const monthly = [];
  let lastYm = "";
  for (const p of points) {
    const ym = p.date.slice(0, 7);
    if (ym !== lastYm) {
      monthly.push(p);
      lastYm = ym;
    } else {
      monthly[monthly.length - 1] = p;
    }
  }

  const latest = points[points.length - 1];
  const last90 = points.slice(-90);
  const era2123 = points.filter((p) => p.date >= "2021-01-01" && p.date < "2024-01-01");
  const early = points.filter((p) => p.date < "2021-01-01");

  const nowPayout = median(last90.map((p) => p.payoutPerT));
  const peakEraPayout = median(era2123.map((p) => p.payoutPerT));
  const earlyPayout = median(early.map((p) => p.payoutPerT));

  const saneApy = (arr) =>
    median(arr.map((p) => p.apy).filter((a) => a != null && a > 0 && a < 120));

  const nowApy = saneApy(last90);
  const eraApy = saneApy(era2123);
  const earlyApy = saneApy(early);

  const payoutDropVsPeakEra =
    peakEraPayout && nowPayout != null ? 1 - nowPayout / peakEraPayout : null;

  const headline =
    nowPayout != null && peakEraPayout
      ? `T-share daily payout ≈ ${nowPayout.toFixed(2)} HEX now vs ~${peakEraPayout.toFixed(2)} in 2021–23` +
        (payoutDropVsPeakEra != null
          ? ` (−${Math.round(payoutDropVsPeakEra * 100)}%)`
          : "") +
        (nowApy != null && eraApy != null
          ? `. Typical listed APY ~${nowApy.toFixed(1)}% now vs ~${eraApy.toFixed(0)}% then.`
          : ".")
      : `Latest payout/T-share ${latest.payoutPerT.toFixed(2)} HEX/day.`;

  // Sparkline uses payoutPerT (stable). Cap display max at 95th pct so one spike day doesn't flatten the rest.
  const payVals = monthly.map((m) => m.payoutPerT);
  const sortedPay = payVals.slice().sort((a, b) => a - b);
  const p95 = sortedPay[Math.floor(sortedPay.length * 0.95)] || Math.max(...payVals, 1);

  return {
    chain,
    headline,
    latest: {
      date: latest.date,
      day: latest.day,
      payoutPerT: latest.payoutPerT,
      apy: latest.apy,
    },
    windows: {
      now90d: { payoutPerTMedian: nowPayout, apyMedianSane: nowApy, n: last90.length },
      era2021_2023: {
        payoutPerTMedian: peakEraPayout,
        apyMedianSane: eraApy,
        n: era2123.length,
      },
      early: { payoutPerTMedian: earlyPayout, apyMedianSane: earlyApy, n: early.length },
    },
    drop: {
      payoutVsEra: payoutDropVsPeakEra,
      note: "Median payout/T-share last 90d vs 2021–2023 median. APY caps exclude >120% spike days.",
    },
    sparkline: {
      unit: "payoutPerTshareHEX",
      displayMax: p95,
      points: monthly.map((m) => ({
        date: m.date,
        payoutPerT: m.payoutPerT,
        apy: m.apy,
        bar: Math.min(1, m.payoutPerT / p95),
      })),
    },
  };
}
