/** Loss-frontier math + SVG chart. */
import { money } from "./format.js";

export function lossFrontier(rows) {
  const ok = rows.filter((r) => !r.error && r.stakedPnlPct != null);
  let lastGreen = null;
  let firstLoss = null;
  for (const r of ok) {
    if (r.green) {
      lastGreen = r.buyDate;
      firstLoss = null;
    } else if (lastGreen && !firstLoss) {
      firstLoss = r.buyDate;
    } else if (!lastGreen && !firstLoss) {
      firstLoss = r.buyDate;
    }
  }
  return { lastGreen, firstLoss, ok };
}

/** SVG: buy date → staked USD P&L % with zero line (loss frontier). */
export function buildPnlChartSvg(rows, { width = 920, height = 280 } = {}) {
  const ok = rows.filter((r) => !r.error && Number.isFinite(r.stakedPnlPct));
  if (ok.length < 2) return '<div class="empty">Not enough points for a chart.</div>';

  const pad = { t: 16, r: 16, b: 36, l: 48 };
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  const ys = ok.map((r) => r.stakedPnlPct);
  let yMin = Math.min(...ys, 0);
  let yMax = Math.max(...ys, 0);
  if (yMin === yMax) {
    yMin -= 10;
    yMax += 10;
  }
  const yPad = (yMax - yMin) * 0.08;
  yMin -= yPad;
  yMax += yPad;

  const xAt = (i) => pad.l + (i / (ok.length - 1)) * w;
  const yAt = (v) => pad.t + ((yMax - v) / (yMax - yMin)) * h;
  const zeroY = yAt(0);

  const linePts = ok
    .map((r, i) => `${xAt(i).toFixed(1)},${yAt(r.stakedPnlPct).toFixed(1)}`)
    .join(" ");

  const areaPath =
    `M ${xAt(0)} ${zeroY} ` +
    ok.map((r, i) => `L ${xAt(i).toFixed(1)} ${yAt(r.stakedPnlPct).toFixed(1)}`).join(" ") +
    ` L ${xAt(ok.length - 1)} ${zeroY} Z`;

  const ticks = 4;
  const yTicks = [];
  for (let t = 0; t <= ticks; t++) {
    const v = yMax - ((yMax - yMin) * t) / ticks;
    yTicks.push({ v, y: yAt(v) });
  }

  const labelIdx = [0, Math.floor(ok.length / 2), ok.length - 1];
  const xLabels = labelIdx.map((i) => ({
    x: xAt(i),
    text: ok[i].buyDate.slice(0, 7),
  }));

  return `<svg class="loss-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Staked USD P&L percent by buy date">
    <rect x="0" y="0" width="${width}" height="${height}" fill="#0c0c0e"/>
    ${yTicks
      .map(
        (t) =>
          `<line x1="${pad.l}" y1="${t.y.toFixed(1)}" x2="${width - pad.r}" y2="${t.y.toFixed(1)}" stroke="#2a2a2a" stroke-width="1"/>
           <text x="${pad.l - 6}" y="${t.y + 3}" text-anchor="end" fill="#8b8680" font-size="10">${t.v.toFixed(0)}%</text>`,
      )
      .join("")}
    <line x1="${pad.l}" y1="${zeroY.toFixed(1)}" x2="${width - pad.r}" y2="${zeroY.toFixed(1)}" stroke="#c9a84a" stroke-width="1.5" stroke-dasharray="4 3"/>
    <text x="${width - pad.r}" y="${zeroY - 4}" text-anchor="end" fill="#c9a84a" font-size="10">0% (flat)</text>
    <path d="${areaPath}" fill="url(#pnlFill)" opacity="0.35"/>
    <polyline fill="none" stroke="#ff3d6e" stroke-width="2" points="${linePts}"/>
    ${ok
      .map((r, i) => {
        if (i % Math.ceil(ok.length / 24) !== 0 && i !== ok.length - 1) return "";
        const fill = r.green ? "#4aab8a" : "#e88a9a";
        return `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(r.stakedPnlPct).toFixed(1)}" r="2.5" fill="${fill}">
          <title>${r.buyDate}: ${r.stakedPnlPct.toFixed(1)}% · cost ${money(r.costUsd)} → ${money(r.stakedMarkUsd)}</title>
        </circle>`;
      })
      .join("")}
    ${xLabels
      .map(
        (l) =>
          `<text x="${l.x.toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="#8b8680" font-size="10">${l.text}</text>`,
      )
      .join("")}
    <defs>
      <linearGradient id="pnlFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#4aab8a"/>
        <stop offset="50%" stop-color="#4aab8a" stop-opacity="0.15"/>
        <stop offset="50%" stop-color="#e88a9a" stop-opacity="0.15"/>
        <stop offset="100%" stop-color="#e88a9a"/>
      </linearGradient>
    </defs>
  </svg>`;
}
