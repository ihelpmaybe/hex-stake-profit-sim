const $ = (id) => document.getElementById(id);
const PULSE_LAUNCH = "2022-05-13";
const STORAGE_KEY = "hex-stake-sim-v1";
const ACTION_BTNS = [
  "btnLossChart",
  "btnBuyCases",
  "btnOnce",
  "btnMatrix",
  "btnScenarios",
  "btnSweep",
  "btnReply",
];

let lastPayload = null;
let lastKind = null;

function money(n, d = 2) {
  if (n == null || Number.isNaN(n)) return "n/a";
  const abs = Math.abs(n);
  const opts =
    abs >= 1000
      ? { maximumFractionDigits: 0 }
      : abs >= 1
        ? { maximumFractionDigits: d }
        : { maximumSignificantDigits: 4 };
  return (n < 0 ? "-" : "") + "$" + Math.abs(n).toLocaleString("en-US", opts);
}

function pct(n) {
  if (n == null || Number.isNaN(n)) return "n/a";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

function hexAmt(n) {
  if (n == null) return "n/a";
  return Math.round(n).toLocaleString("en-US");
}

function setStatus(msg, err = false) {
  const el = $("status");
  el.textContent = msg || "";
  el.classList.toggle("err", Boolean(err));
}

function setBusy(on) {
  for (const id of ACTION_BTNS) {
    const b = $(id);
    if (b) b.disabled = on;
  }
}

function sizeMode() {
  const checked = document.querySelector('input[name="sizeMode"]:checked');
  return checked?.value === "usd" ? "usd" : "hex";
}

function syncSizeMode() {
  const usd = sizeMode() === "usd";
  $("amountField").hidden = usd;
  $("spendField").hidden = !usd;
}

function syncEndToday() {
  const on = $("endToday").checked;
  $("stakeDays").disabled = on;
  $("daysField").classList.toggle("dim", on);
  $("endAtMaturityRow").hidden = on;
  if (on) {
    $("endAtMaturity").checked = false;
    $("applyPenalties").checked = true;
  }
}

function syncChain() {
  const chain = $("chain").value;
  const buy = $("buyDate");
  if (chain === "phex") {
    buy.min = PULSE_LAUNCH;
    if (buy.value && buy.value < PULSE_LAUNCH) {
      buy.value = PULSE_LAUNCH;
      setStatus(`pHEX buys start ${PULSE_LAUNCH} — date bumped.`, false);
    }
  } else {
    buy.min = "2019-12-04";
  }
  loadInflation(chain);
  saveSettings();
}

function sizeFields() {
  if (sizeMode() === "usd") {
    const spendUsd = Number($("spendUsd").value);
    if (!(spendUsd > 0)) throw new Error("Enter a USD spend > 0");
    return { spendUsd };
  }
  const amount = Number($("amount").value);
  if (!(amount > 0)) throw new Error("Enter a HEX amount > 0");
  return { amount };
}

function inputs() {
  const markDate = $("markDate").value || undefined;
  return {
    ...sizeFields(),
    buyDate: $("buyDate").value,
    markDate,
    stakeDays: Number($("stakeDays").value),
    endToday: $("endToday").checked,
    endAt: $("endAtMaturity").checked ? "maturity" : "mark",
    applyPenalties: $("applyPenalties").checked,
    chain: $("chain").value,
    bpdExtra: $("bpdExtra").checked,
    stepDays: Number($("sweepStep").value) || 30,
  };
}

function saveSettings() {
  try {
    const snap = {
      sizeMode: sizeMode(),
      amount: $("amount").value,
      spendUsd: $("spendUsd").value,
      buyDate: $("buyDate").value,
      markDate: $("markDate").value,
      endToday: $("endToday").checked,
      stakeDays: $("stakeDays").value,
      sweepStep: $("sweepStep").value,
      chain: $("chain").value,
      bpdExtra: $("bpdExtra").checked,
      endAtMaturity: $("endAtMaturity").checked,
      applyPenalties: $("applyPenalties").checked,
      lastKind,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
  } catch {
    /* ignore */
  }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (s.sizeMode === "usd") {
      document.querySelector('input[name="sizeMode"][value="usd"]').checked = true;
    }
    if (s.amount != null) $("amount").value = s.amount;
    if (s.spendUsd != null) $("spendUsd").value = s.spendUsd;
    if (s.buyDate) $("buyDate").value = s.buyDate;
    if (s.markDate) $("markDate").value = s.markDate;
    if (typeof s.endToday === "boolean") $("endToday").checked = s.endToday;
    if (s.stakeDays != null) $("stakeDays").value = s.stakeDays;
    if (s.sweepStep) $("sweepStep").value = s.sweepStep;
    if (s.chain) $("chain").value = s.chain;
    if (typeof s.bpdExtra === "boolean") $("bpdExtra").checked = s.bpdExtra;
    if (typeof s.endAtMaturity === "boolean") $("endAtMaturity").checked = s.endAtMaturity;
    if (typeof s.applyPenalties === "boolean") $("applyPenalties").checked = s.applyPenalties;
    lastKind = s.lastKind || null;
  } catch {
    /* ignore */
  }
}

function resetSettings() {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

/** Relative API so GitHub project Pages (/repo/) and local server both work. */
function apiUrl(path) {
  const clean = String(path).replace(/^\//, "");
  return new URL(clean, location.href).href;
}

async function post(path, body) {
  let res;
  try {
    res = await fetch(apiUrl(path), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the sim. On Pages wait for data warm; locally run npm start.");
  }
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(res.ok ? "Bad JSON from server" : `Server error ${res.status}`);
  }
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

function showVerdict(text, kind) {
  const el = $("verdict");
  el.hidden = false;
  el.textContent = text;
  el.className = `verdict ${kind || ""}`;
}

function showSummary(stats) {
  const el = $("summary");
  el.hidden = false;
  el.innerHTML = stats
    .map(
      ([k, v]) =>
        `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`,
    )
    .join("");
}

function badge(green) {
  if (green === true) return `<span class="badge green">GREEN</span>`;
  if (green === false) return `<span class="badge down">DOWN</span>`;
  return `<span class="badge">n/a</span>`;
}

function sizeLabel(packOrBase) {
  if (packOrBase.spendUsd != null) return money(packOrBase.spendUsd) + " each";
  if (packOrBase.amount != null) return hexAmt(packOrBase.amount) + " HEX";
  return "n/a";
}

function remember(kind, payload) {
  lastKind = kind;
  lastPayload = payload;
  $("btnExportJson").disabled = !payload;
  $("btnExportCsv").disabled = !payload;
  saveSettings();
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportJson() {
  if (!lastPayload) return;
  download(
    `hex-sim-${lastKind || "out"}-${Date.now()}.json`,
    JSON.stringify(lastPayload, null, 2),
    "application/json",
  );
}

function exportCsv() {
  if (!lastPayload) return;
  const csv = toCsv(lastKind, lastPayload);
  if (!csv) {
    setStatus("CSV export not available for this result shape — use JSON.", true);
    return;
  }
  download(`hex-sim-${lastKind || "out"}-${Date.now()}.csv`, csv, "text/csv");
}

function toCsv(kind, payload) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  if (kind === "buy-cases" || kind === "scenarios") {
    const rows = [["label", "buyDate", "chain", "costUsd", "endHex", "stakedUsd", "pnlPct", "green"]];
    for (const s of payload.results || []) {
      if (!s.ok) {
        rows.push([s.label, s.buyDate || "", "", "", "", "", "", s.error]);
        continue;
      }
      const r = s.result;
      rows.push([
        s.label,
        r.input.buyDate,
        r.input.chain,
        r.entry.costUsd,
        r.accrued.endHex,
        r.mark.stakedMarkUsd,
        r.mark.stakedPnlPct,
        r.mark.profitableStakedUsd,
      ]);
    }
    return rows.map((r) => r.map(esc).join(",")).join("\n");
  }
  if (kind === "sweep") {
    const rows = [["buyDate", "costUsd", "endHex", "stakedUsd", "pnlPct", "green", "error"]];
    for (const r of payload.rows || []) {
      rows.push([
        r.buyDate,
        r.costUsd,
        r.endHex,
        r.stakedMarkUsd,
        r.stakedPnlPct,
        r.green,
        r.error || "",
      ]);
    }
    return rows.map((r) => r.map(esc).join(",")).join("\n");
  }
  if (kind === "matrix") {
    const rows = [["amount", "stakeDays", "costUsd", "endHex", "stakedUsd", "pnlPct", "breakEven", "green"]];
    for (const c of payload.cells || []) {
      rows.push([
        c.amount,
        c.stakeDays,
        c.costUsd,
        c.endHex,
        c.stakedMarkUsd,
        c.stakedPnlPct,
        c.breakEvenMarkUsd,
        c.green,
      ]);
    }
    return rows.map((r) => r.map(esc).join(",")).join("\n");
  }
  if (kind === "once") {
    const r = payload;
    return [
      ["field", "value"],
      ["buyDate", r.input.buyDate],
      ["amount", r.input.amount],
      ["stakeDays", r.input.stakeDays],
      ["costUsd", r.entry.costUsd],
      ["endHex", r.accrued.endHex],
      ["stakedUsd", r.mark.stakedMarkUsd],
      ["pnlPct", r.mark.stakedPnlPct],
      ["breakEven", r.mark.breakEvenMarkUsd],
      ["green", r.mark.profitableStakedUsd],
    ]
      .map((row) => row.map(esc).join(","))
      .join("\n");
  }
  return null;
}

async function loadInflation(chain) {
  const head = $("inflationHeadline");
  const stats = $("inflationStats");
  const spark = $("inflationSpark");
  const cmp = $("inflationCompare");
  if (!head) return;
  try {
    const [data, both] = await Promise.all([
      fetch(apiUrl(`api/inflation?chain=${encodeURIComponent(chain || "ehex")}`)).then((r) =>
        r.json(),
      ),
      fetch(apiUrl("api/inflation?both=1")).then((r) => r.json()),
    ]);
    if (data.error) throw new Error(data.error);
    head.textContent = data.headline;
    const w = data.windows;
    stats.innerHTML = [
      ["Now (90d)", fmtInflationCell(w.now90d)],
      ["2021–23", fmtInflationCell(w.era2021_2023)],
      ["Pre-2021", fmtInflationCell(w.early)],
      [
        "Latest day",
        `${data.latest.payoutPerT.toFixed(2)} HEX/T` +
          (data.latest.apy != null ? ` · ~${Number(data.latest.apy).toFixed(1)}% APY` : ""),
      ],
    ]
      .map(
        ([k, v]) =>
          `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`,
      )
      .join("");
    spark.innerHTML = data.sparkline.points
      .map((p) => {
        const h = Math.max(4, Math.round(p.bar * 100));
        return `<span class="spark-bar" style="height:${h}%" title="${p.date}: ${p.payoutPerT.toFixed(2)} HEX/T-share/day"></span>`;
      })
      .join("");
    if (both?.ehex && both?.phex) {
      cmp.hidden = false;
      cmp.innerHTML = `
        <div class="cmp-chip"><b>eHEX now</b> ${both.ehex.windows.now90d.payoutPerTMedian?.toFixed(2)} HEX/T · ~${both.ehex.windows.now90d.apyMedianSane?.toFixed(1)}%</div>
        <div class="cmp-chip"><b>pHEX now</b> ${both.phex.windows.now90d.payoutPerTMedian?.toFixed(2)} HEX/T · ~${both.phex.windows.now90d.apyMedianSane?.toFixed(1)}%</div>`;
    }
  } catch (e) {
    head.textContent = String(e.message || e);
    stats.innerHTML = "";
    spark.innerHTML = "";
  }
}

function fmtInflationCell(w) {
  if (!w) return "n/a";
  const pay =
    w.payoutPerTMedian != null ? `${w.payoutPerTMedian.toFixed(2)} HEX/T` : "n/a";
  const apy =
    w.apyMedianSane != null ? ` · ~${w.apyMedianSane.toFixed(1)}% APY` : "";
  return pay + apy;
}

async function loadHealth() {
  try {
    const h = await fetch(apiUrl("api/health")).then((r) => r.json());
    const el = $("dataFresh");
    if (!el) return;
    el.textContent = `v${h.version || "?"} · data day eHEX ${h.data?.ehexMaxDay ?? "?"} / pHEX ${h.data?.phexMaxDay ?? "?"} · :${h.port}`;
  } catch {
    /* ignore */
  }
}

function renderOnce(r) {
  const green = r.mark.profitableStakedUsd;
  const endNote = r.input.endToday
    ? `end-on-mark · ${r.input.stakeDays}d`
    : `${r.input.stakeDays}d`;
  showVerdict(
    green
      ? `USD GREEN · break-even spot ${money(r.mark.breakEvenMarkUsd, 6)}`
      : `USD UNDERWATER · need spot ≥ ${money(r.mark.breakEvenMarkUsd, 6)} to flat`,
    green ? "green" : "down",
  );
  const pen = r.accrued.penalty || { kind: "none", penaltyHex: 0 };
  const btc = r.mark.btc;
  const summary = [
    ["Entry", money(r.entry.entryUsd, 6)],
    ["Cost", money(r.entry.costUsd)],
    ["Stake", endNote],
    ["T-Shares", r.entry.tShares.toFixed(2)],
    ["End HEX", hexAmt(r.accrued.endHex)],
    ["Spot", money(r.mark.markUsd, 6)],
    ["Staked $", money(r.mark.stakedMarkUsd)],
    ["Staked P&L", `${money(r.mark.stakedPnlUsd)} (${pct(r.mark.stakedPnlPct)})`],
    ["Break-even spot", money(r.mark.breakEvenMarkUsd, 6)],
  ];
  if (btc) {
    summary.push([
      "Staked BTC P&L",
      `${btc.stakedPnlBtc != null ? btc.stakedPnlBtc.toFixed(4) : "n/a"} BTC`,
    ]);
  }
  showSummary(summary);

  $("results").innerHTML = `
    <div class="results-head">
      <h2>Single buy</h2>
      <div class="meta">${r.input.chain} · ${r.input.buyDate} · ${endNote} · mark ${r.mark.date}</div>
    </div>
    <div class="card-grid">
      <div class="card">
        <div class="title">Liquid bag ${badge(r.mark.profitableLiquidUsd)}</div>
        <div class="line">${hexAmt(r.mark.liquidHex)} HEX @ spot</div>
        <div class="pnl">${money(r.mark.liquidMarkUsd)} · ${money(r.mark.liquidPnlUsd)} (${pct(r.mark.liquidPnlPct)})</div>
      </div>
      <div class="card">
        <div class="title">Staked bag ${badge(green)}</div>
        <div class="line">Penalty: ${pen.kind}${pen.penaltyHex ? " · −" + hexAmt(pen.penaltyHex) + " HEX" : ""} · served ${r.accrued.servedDays}d</div>
        <div class="pnl">${money(r.mark.stakedMarkUsd)} · ${money(r.mark.stakedPnlUsd)} (${pct(r.mark.stakedPnlPct)})</div>
        <details class="fine">
          <summary>Details</summary>
          Gross ${hexAmt(r.accrued.endHexGross ?? r.accrued.endHex)} · net ${hexAmt(r.accrued.endHex)}
          · interest ${hexAmt(r.accrued.interestHex)}
          · BE spot ${money(r.mark.breakEvenMarkUsd, 6)}
          ${btc ? "<br>BTC P&L " + (btc.stakedPnlBtc?.toFixed(4) ?? "n/a") : ""}
          ${r.meta.warnings?.length ? "<br>" + r.meta.warnings.join("<br>") : ""}
        </details>
      </div>
    </div>`;
}

function renderBuyCases(pack) {
  const greenN = pack.summary.green;
  const okN = pack.summary.ok;
  showVerdict(
    greenN
      ? `${greenN}/${okN} buy cases USD-green if mark is end-stake`
      : `0/${okN} buy cases USD-green if mark is end-stake`,
    greenN ? "green" : "down",
  );
  showSummary([
    ["Mark", pack.markDate || "n/a"],
    ["Chain", pack.chain],
    ["Size", sizeLabel(pack)],
    ["Best", pack.summary.bestLabel || "n/a"],
    ["Best P&L", pct(pack.summary.bestPnlPct)],
    ["Worst", pack.summary.worstLabel || "n/a"],
    ["Worst P&L", pct(pack.summary.worstPnlPct)],
    ["Penalties", pack.applyPenalties ? "ON" : "OFF"],
  ]);

  const cards = pack.results
    .slice()
    .sort((a, b) => {
      const ga = a.ok && a.result.mark.profitableStakedUsd ? 1 : 0;
      const gb = b.ok && b.result.mark.profitableStakedUsd ? 1 : 0;
      return gb - ga;
    })
    .map((s) => {
      if (!s.ok) {
        return `<div class="card"><div class="title">${s.label}</div><div class="line">${s.error}</div></div>`;
      }
      const r = s.result;
      const g = r.mark.profitableStakedUsd;
      return `<div class="card ${g ? "card-green" : "card-down"}">
        <div class="title"><span>${s.label}</span>${badge(g)}</div>
        <div class="line">${r.input.buyDate} · ${r.input.stakeDays}d · entry ${money(r.entry.entryUsd, 6)}</div>
        <div class="pnl big">${money(r.mark.stakedMarkUsd)} <span class="soft">${pct(r.mark.stakedPnlPct)}</span></div>
        <div class="line">${hexAmt(r.accrued.endHex)} HEX · cost ${money(r.entry.costUsd)} · BE ${money(r.mark.breakEvenMarkUsd, 6)}</div>
      </div>`;
    })
    .join("");

  $("results").innerHTML = `
    <div class="results-head">
      <h2>Chart buy cases</h2>
      <div class="meta">end-on-mark · ${pack.claimGrade}</div>
    </div>
    <div class="card-grid">${cards}</div>`;
}

function renderScenarios(pack) {
  const sorted = pack.results.slice().sort((a, b) => {
    const ga = a.ok && a.result.mark.profitableStakedUsd ? 1 : 0;
    const gb = b.ok && b.result.mark.profitableStakedUsd ? 1 : 0;
    return gb - ga;
  });
  const anyGreen = sorted.some((s) => s.ok && s.result.mark.profitableStakedUsd);
  showVerdict(
    anyGreen
      ? "Some scenarios USD-green at current spot"
      : "Headline pack: no USD-green at current spot",
    anyGreen ? "green" : "down",
  );
  showSummary([
    ["Size", sizeLabel(pack)],
    ["Chain", pack.chain || "mixed"],
    ["Runs", String(pack.results.length)],
    [
      "Green",
      String(pack.results.filter((s) => s.ok && s.result.mark.profitableStakedUsd).length),
    ],
  ]);
  const cards = sorted
    .map((s) => {
      if (!s.ok) {
        return `<div class="card"><div class="title">${s.label}</div><div class="line">${s.error}</div></div>`;
      }
      const r = s.result;
      const g = r.mark.profitableStakedUsd;
      return `<div class="card">
        <div class="title"><span>${s.label}</span>${badge(g)}</div>
        <div class="line">${r.input.chain} · cost ${money(r.entry.costUsd)} · BE ${money(r.mark.breakEvenMarkUsd, 6)}</div>
        <div class="pnl">${hexAmt(r.accrued.endHex)} HEX → ${money(r.mark.stakedMarkUsd)} · ${pct(r.mark.stakedPnlPct)}</div>
      </div>`;
    })
    .join("");
  $("results").innerHTML = `
    <div class="results-head"><h2>Long-stake scenarios</h2><div class="meta">green first</div></div>
    <div class="card-grid">${cards}</div>`;
}

function lossFrontier(rows) {
  const ok = rows.filter((r) => !r.error && r.stakedPnlPct != null);
  let lastGreen = null;
  let firstLoss = null;
  for (const r of ok) {
    if (r.green) lastGreen = r.buyDate;
    else if (!firstLoss && lastGreen) {
      firstLoss = r.buyDate;
      break;
    } else if (!r.green && !firstLoss && !lastGreen) {
      // all red from start
      firstLoss = r.buyDate;
      break;
    }
  }
  // If early greens then reds: firstLoss after last contiguous green from start
  lastGreen = null;
  firstLoss = null;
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
function buildPnlChartSvg(rows, { width = 920, height = 280 } = {}) {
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
  // pad range a bit
  const yPad = (yMax - yMin) * 0.08;
  yMin -= yPad;
  yMax += yPad;

  const xAt = (i) => pad.l + (i / (ok.length - 1)) * w;
  const yAt = (v) => pad.t + ((yMax - v) / (yMax - yMin)) * h;
  const zeroY = yAt(0);

  const linePts = ok
    .map((r, i) => `${xAt(i).toFixed(1)},${yAt(r.stakedPnlPct).toFixed(1)}`)
    .join(" ");

  // Area split green above zero / red below — simple polyline fill to zero
  const areaAbove = [];
  const areaBelow = [];
  ok.forEach((r, i) => {
    const x = xAt(i);
    const y = yAt(r.stakedPnlPct);
    if (r.stakedPnlPct >= 0) {
      areaAbove.push(`${x},${y}`);
    } else {
      areaBelow.push(`${x},${y}`);
    }
  });

  // Continuous area path: line then back along zero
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

function renderSweep(sw, { asLossChart = false } = {}) {
  const { lastGreen, firstLoss, ok } = lossFrontier(sw.rows);
  const green = Boolean(sw.firstGreenBuyDate);
  showVerdict(
    asLossChart
      ? firstLoss
        ? `Loss frontier: buys from ~${firstLoss} onward are USD-down (last green ~${lastGreen || "none"})`
        : green
          ? `All sampled buys still USD-green through ${lastGreen}`
          : "No USD-green buys in this window"
      : green
        ? `First USD-green buy date: ${sw.firstGreenBuyDate}`
        : "No USD-green buy date in this sweep",
    firstLoss || !green ? "down" : "green",
  );
  showSummary([
    ["Size", sizeLabel(sw)],
    ["End stake", sw.endToday ? "today / mark" : `${sw.stakeDays}d fixed`],
    ["Step", `${sw.stepDays}d`],
    ["Last green", lastGreen || "none"],
    ["First loss", firstLoss || "none"],
    ["Points", String(ok.length)],
  ]);

  const chart = buildPnlChartSvg(sw.rows);
  const cards = sw.rows
    .filter((r) => !r.error)
    .map(
      (r) => `<div class="card ${r.green ? "card-green" : "card-down"}">
        <div class="title"><span>${r.buyDate}</span>${badge(r.green)}</div>
        <div class="line">cost ${money(r.costUsd)} · end ${hexAmt(r.endHex)} HEX</div>
        <div class="pnl">${money(r.stakedMarkUsd)} · ${pct(r.stakedPnlPct)}</div>
      </div>`,
    )
    .join("");

  $("results").innerHTML = `
    <div class="results-head">
      <h2>${asLossChart ? "Loss chart · entry → end stake today" : "Buy-date sweep"}</h2>
      <div class="meta">${sw.chain} · ${sw.from} → ${sw.to} · Y = staked USD P&amp;L %</div>
    </div>
    <div class="chart-wrap">${chart}</div>
    <p class="plain">Each point: buy that day, stake until the mark (today), mark bag to current spot vs what you paid. Below the gold line = loss.</p>
    <div class="card-grid">${cards}</div>`;
}

function renderMatrix(pack) {
  const ok = pack.cells.filter((c) => c.ok);
  const greens = ok.filter((c) => c.green);
  showVerdict(
    greens.length
      ? `${greens.length}/${ok.length} size cells USD-green`
      : `0/${ok.length} size cells USD-green at this buy/mark`,
    greens.length ? "green" : "down",
  );
  showSummary([
    ["Buy", pack.buyDate],
    ["Chain", pack.chain],
    ["Mode", pack.endToday ? "end-on-mark" : "length grid"],
    ["Cells", String(ok.length)],
  ]);
  const cards = ok
    .map(
      (c) => `<div class="card ${c.green ? "card-green" : "card-down"}">
        <div class="title"><span>${hexAmt(c.amount)} · ${c.stakeDays}d</span>${badge(c.green)}</div>
        <div class="line">T-Shares ${c.tShares.toFixed(2)} · end ${hexAmt(c.endHex)}</div>
        <div class="pnl">${money(c.stakedMarkUsd)} · ${pct(c.stakedPnlPct)}</div>
        <div class="line">cost ${money(c.costUsd)} · BE ${money(c.breakEvenMarkUsd, 6)}</div>
      </div>`,
    )
    .join("");
  $("results").innerHTML = `
    <div class="results-head"><h2>Amount matrix</h2><div class="meta">BPB size sensitivity</div></div>
    <div class="card-grid">${cards}</div>`;
}

async function run(kind) {
  try {
    setBusy(true);
    setStatus("Running…");
    const base = inputs();
    saveSettings();
    if (kind === "buy-cases") {
      const pack = await post("api/buy-cases", {
        amount: base.amount,
        spendUsd: base.spendUsd,
        chain: base.chain,
        bpdExtra: base.bpdExtra,
        applyPenalties: base.applyPenalties,
        markDate: base.markDate,
      });
      renderBuyCases(pack);
      remember("buy-cases", pack);
    } else if (kind === "once") {
      if (!base.buyDate) throw new Error("Pick a buy date");
      const r = await post("api/once", base);
      renderOnce(r);
      remember("once", r);
    } else if (kind === "matrix") {
      if (!base.buyDate) throw new Error("Pick a buy date");
      if (base.spendUsd != null) {
        throw new Error("Amount matrix needs HEX amount mode (not USD spend).");
      }
      const pack = await post("api/matrix", {
        buyDate: base.buyDate,
        chain: base.chain,
        endToday: base.endToday,
        stakeDays: base.stakeDays,
        bpdExtra: base.bpdExtra,
        applyPenalties: base.applyPenalties,
        markDate: base.markDate,
      });
      renderMatrix(pack);
      remember("matrix", pack);
    } else if (kind === "scenarios") {
      const pack = await post("api/scenarios", {
        amount: base.amount,
        spendUsd: base.spendUsd,
        chain: base.chain,
        bpdExtra: base.bpdExtra,
        applyPenalties: base.applyPenalties,
        includePhex: base.chain === "ehex",
      });
      renderScenarios(pack);
      remember("scenarios", pack);
    } else if (kind === "loss-chart") {
      const sw = await post("api/sweep", {
        amount: base.amount,
        spendUsd: base.spendUsd,
        endToday: true,
        applyPenalties: base.applyPenalties,
        chain: base.chain,
        bpdExtra: base.bpdExtra,
        markDate: base.markDate,
        stepDays: base.stepDays || 30,
      });
      // Force end-today checkbox visual sync
      $("endToday").checked = true;
      syncEndToday();
      renderSweep(sw, { asLossChart: true });
      remember("loss-chart", sw);
    } else if (kind === "sweep") {
      const sw = await post("api/sweep", {
        amount: base.amount,
        spendUsd: base.spendUsd,
        stakeDays: base.stakeDays,
        endToday: base.endToday,
        applyPenalties: base.applyPenalties,
        chain: base.chain,
        bpdExtra: base.bpdExtra,
        stepDays: base.stepDays,
      });
      renderSweep(sw, { asLossChart: Boolean(base.endToday) });
      remember("sweep", sw);
    } else if (kind === "reply") {
      const pack = await post("api/reply", {
        amount: base.amount ?? 1_000_000,
        buyDate: "2020-07-15",
        stakeDays: 5555,
        chain: "ehex",
        endToday: false,
        bpdExtra: base.bpdExtra,
        applyPenalties: false,
      });
      await navigator.clipboard.writeText(pack.text);
      showVerdict("Asker reply copied to clipboard", "green");
      showSummary([
        ["First green", pack.firstGreen || "n/a"],
        ["Jul cost", money(pack.onceJul.entry.costUsd)],
        ["Jul staked $", money(pack.onceJul.mark.stakedMarkUsd)],
      ]);
      $("results").innerHTML = `<pre class="reply-box">${pack.text.replace(/</g, "&lt;")}</pre>`;
      remember("reply", pack);
    }
    setStatus("Done");
  } catch (e) {
    setStatus(String(e.message || e), true);
  } finally {
    setBusy(false);
  }
}

$("btnLossChart").addEventListener("click", () => run("loss-chart"));
$("btnBuyCases").addEventListener("click", () => run("buy-cases"));
$("btnOnce").addEventListener("click", () => run("once"));
$("btnMatrix").addEventListener("click", () => run("matrix"));
$("btnScenarios").addEventListener("click", () => run("scenarios"));
$("btnSweep").addEventListener("click", () => run("sweep"));
$("btnReply").addEventListener("click", () => run("reply"));
$("btnExportJson").addEventListener("click", exportJson);
$("btnExportCsv").addEventListener("click", exportCsv);
$("btnReset").addEventListener("click", resetSettings);

$("dayPresets").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-days]");
  if (!btn) return;
  $("endToday").checked = false;
  syncEndToday();
  $("stakeDays").value = btn.dataset.days;
  saveSettings();
});

$("endToday").addEventListener("change", () => {
  syncEndToday();
  saveSettings();
});
$("chain").addEventListener("change", syncChain);
document.querySelectorAll('input[name="sizeMode"]').forEach((el) => {
  el.addEventListener("change", () => {
    syncSizeMode();
    saveSettings();
  });
});
["amount", "spendUsd", "buyDate", "markDate", "stakeDays", "sweepStep", "bpdExtra", "endAtMaturity", "applyPenalties"].forEach(
  (id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("change", saveSettings);
  },
);

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && ev.target.tagName !== "TEXTAREA" && ev.target.tagName !== "BUTTON") {
    ev.preventDefault();
    run("once");
  }
});

async function boot() {
  loadSettings();
  syncSizeMode();
  syncEndToday();
  if (window.__HEX_SIM_READY__) {
    setStatus("Loading chain data…");
    try {
      await window.__HEX_SIM_READY__;
    } catch (e) {
      setStatus(String(e.message || e), true);
      return;
    }
  }
  syncChain();
  loadHealth();
  $("results").innerHTML = '<div class="empty">Building loss chart…</div>';
  const kind =
    lastKind &&
    ["loss-chart", "buy-cases", "once", "matrix", "scenarios", "sweep"].includes(lastKind)
      ? lastKind
      : "loss-chart";
  run(kind);
}

boot();
