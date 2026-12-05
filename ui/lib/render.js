/** Result panels + inflation strip. */
import { $, escapeHtml } from "./dom.js";
import { money, pct, hexAmt, badge, sizeLabel } from "./format.js";
import { apiUrl } from "./api.js";
import { lossFrontier, buildPnlChartSvg } from "./chart.js";

export function showVerdict(text, kind) {
  const el = $("verdict");
  el.hidden = false;
  el.textContent = text;
  el.className = `verdict ${kind || ""}`;
}

export function showSummary(stats) {
  const el = $("summary");
  el.hidden = false;
  el.innerHTML = stats
    .map(
      ([k, v]) =>
        `<div class="stat"><div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(v)}</div></div>`,
    )
    .join("");
}

function fmtInflationCell(w) {
  if (!w) return "n/a";
  const pay =
    w.payoutPerTMedian != null ? `${w.payoutPerTMedian.toFixed(2)} HEX/T` : "n/a";
  const apy =
    w.apyMedianSane != null ? ` · ~${w.apyMedianSane.toFixed(1)}% APY` : "";
  return pay + apy;
}

export async function loadInflation(chain) {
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
          `<div class="stat"><div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(v)}</div></div>`,
      )
      .join("");
    spark.innerHTML = data.sparkline.points
      .map((p) => {
        const h = Math.max(4, Math.round(p.bar * 100));
        const title = `${p.date}: ${p.payoutPerT.toFixed(2)} HEX/T-share/day`;
        return `<span class="spark-bar" style="height:${h}%" title="${escapeHtml(title)}"></span>`;
      })
      .join("");
    if (both?.ehex && both?.phex) {
      cmp.hidden = false;
      const ePay = both.ehex.windows.now90d.payoutPerTMedian?.toFixed(2);
      const eApy = both.ehex.windows.now90d.apyMedianSane?.toFixed(1);
      const pPay = both.phex.windows.now90d.payoutPerTMedian?.toFixed(2);
      const pApy = both.phex.windows.now90d.apyMedianSane?.toFixed(1);
      cmp.innerHTML = `
        <div class="cmp-chip"><b>eHEX now</b> ${escapeHtml(ePay)} HEX/T · ~${escapeHtml(eApy)}%</div>
        <div class="cmp-chip"><b>pHEX now</b> ${escapeHtml(pPay)} HEX/T · ~${escapeHtml(pApy)}%</div>`;
    }
  } catch (e) {
    head.textContent = String(e.message || e);
    stats.innerHTML = "";
    spark.innerHTML = "";
  }
}

export function renderOnce(r) {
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

  const warnHtml = r.meta.warnings?.length
    ? "<br>" + r.meta.warnings.map((w) => escapeHtml(w)).join("<br>")
    : "";
  const btcHtml = btc
    ? "<br>BTC P&L " + escapeHtml(btc.stakedPnlBtc?.toFixed(4) ?? "n/a")
    : "";

  $("results").innerHTML = `
    <div class="results-head">
      <h2>Single buy</h2>
      <div class="meta">${escapeHtml(r.input.chain)} · ${escapeHtml(r.input.buyDate)} · ${escapeHtml(endNote)} · mark ${escapeHtml(r.mark.date)}</div>
    </div>
    <div class="card-grid">
      <div class="card">
        <div class="title">Liquid bag ${badge(r.mark.profitableLiquidUsd)}</div>
        <div class="line">${escapeHtml(hexAmt(r.mark.liquidHex))} HEX @ spot</div>
        <div class="pnl">${escapeHtml(money(r.mark.liquidMarkUsd))} · ${escapeHtml(money(r.mark.liquidPnlUsd))} (${escapeHtml(pct(r.mark.liquidPnlPct))})</div>
      </div>
      <div class="card">
        <div class="title">Staked bag ${badge(green)}</div>
        <div class="line">Penalty: ${escapeHtml(pen.kind)}${pen.penaltyHex ? " · −" + escapeHtml(hexAmt(pen.penaltyHex)) + " HEX" : ""} · served ${escapeHtml(r.accrued.servedDays)}d</div>
        <div class="pnl">${escapeHtml(money(r.mark.stakedMarkUsd))} · ${escapeHtml(money(r.mark.stakedPnlUsd))} (${escapeHtml(pct(r.mark.stakedPnlPct))})</div>
        <details class="fine">
          <summary>Details</summary>
          Gross ${escapeHtml(hexAmt(r.accrued.endHexGross ?? r.accrued.endHex))} · net ${escapeHtml(hexAmt(r.accrued.endHex))}
          · interest ${escapeHtml(hexAmt(r.accrued.interestHex))}
          · BE spot ${escapeHtml(money(r.mark.breakEvenMarkUsd, 6))}
          ${btcHtml}
          ${warnHtml}
        </details>
      </div>
    </div>`;
}

export function renderBuyCases(pack) {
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
        return `<div class="card"><div class="title">${escapeHtml(s.label)}</div><div class="line">${escapeHtml(s.error)}</div></div>`;
      }
      const r = s.result;
      const g = r.mark.profitableStakedUsd;
      return `<div class="card ${g ? "card-green" : "card-down"}">
        <div class="title"><span>${escapeHtml(s.label)}</span>${badge(g)}</div>
        <div class="line">${escapeHtml(r.input.buyDate)} · ${escapeHtml(r.input.stakeDays)}d · entry ${escapeHtml(money(r.entry.entryUsd, 6))}</div>
        <div class="pnl big">${escapeHtml(money(r.mark.stakedMarkUsd))} <span class="soft">${escapeHtml(pct(r.mark.stakedPnlPct))}</span></div>
        <div class="line">${escapeHtml(hexAmt(r.accrued.endHex))} HEX · cost ${escapeHtml(money(r.entry.costUsd))} · BE ${escapeHtml(money(r.mark.breakEvenMarkUsd, 6))}</div>
      </div>`;
    })
    .join("");

  $("results").innerHTML = `
    <div class="results-head">
      <h2>Chart buy cases</h2>
      <div class="meta">end-on-mark · ${escapeHtml(pack.claimGrade)}</div>
    </div>
    <div class="card-grid">${cards}</div>`;
}

export function renderScenarios(pack) {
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
        return `<div class="card"><div class="title">${escapeHtml(s.label)}</div><div class="line">${escapeHtml(s.error)}</div></div>`;
      }
      const r = s.result;
      const g = r.mark.profitableStakedUsd;
      return `<div class="card">
        <div class="title"><span>${escapeHtml(s.label)}</span>${badge(g)}</div>
        <div class="line">${escapeHtml(r.input.chain)} · cost ${escapeHtml(money(r.entry.costUsd))} · BE ${escapeHtml(money(r.mark.breakEvenMarkUsd, 6))}</div>
        <div class="pnl">${escapeHtml(hexAmt(r.accrued.endHex))} HEX → ${escapeHtml(money(r.mark.stakedMarkUsd))} · ${escapeHtml(pct(r.mark.stakedPnlPct))}</div>
      </div>`;
    })
    .join("");
  $("results").innerHTML = `
    <div class="results-head"><h2>Long-stake scenarios</h2><div class="meta">green first</div></div>
    <div class="card-grid">${cards}</div>`;
}

export function renderSweep(sw, { asLossChart = false } = {}) {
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
        <div class="title"><span>${escapeHtml(r.buyDate)}</span>${badge(r.green)}</div>
        <div class="line">cost ${escapeHtml(money(r.costUsd))} · end ${escapeHtml(hexAmt(r.endHex))} HEX</div>
        <div class="pnl">${escapeHtml(money(r.stakedMarkUsd))} · ${escapeHtml(pct(r.stakedPnlPct))}</div>
      </div>`,
    )
    .join("");

  $("results").innerHTML = `
    <div class="results-head">
      <h2>${asLossChart ? "Loss chart · entry → end stake today" : "Buy-date sweep"}</h2>
      <div class="meta">${escapeHtml(sw.chain)} · ${escapeHtml(sw.from)} → ${escapeHtml(sw.to)} · Y = staked USD P&amp;L %</div>
    </div>
    <div class="chart-wrap">${chart}</div>
    <p class="plain">Each point: buy that day, stake until the mark (today), mark bag to current spot vs what you paid. Below the gold line = loss.</p>
    <div class="card-grid">${cards}</div>`;
}

export function renderMatrix(pack) {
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
        <div class="title"><span>${escapeHtml(hexAmt(c.amount))} · ${escapeHtml(c.stakeDays)}d</span>${badge(c.green)}</div>
        <div class="line">T-Shares ${escapeHtml(c.tShares.toFixed(2))} · end ${escapeHtml(hexAmt(c.endHex))}</div>
        <div class="pnl">${escapeHtml(money(c.stakedMarkUsd))} · ${escapeHtml(pct(c.stakedPnlPct))}</div>
        <div class="line">cost ${escapeHtml(money(c.costUsd))} · BE ${escapeHtml(money(c.breakEvenMarkUsd, 6))}</div>
      </div>`,
    )
    .join("");
  $("results").innerHTML = `
    <div class="results-head"><h2>Amount matrix</h2><div class="meta">BPB size sensitivity</div></div>
    <div class="card-grid">${cards}</div>`;
}

export function renderReply(pack) {
  showVerdict("Asker reply copied to clipboard", "green");
  showSummary([
    ["First green", pack.firstGreen || "n/a"],
    ["Jul cost", money(pack.onceJul.entry.costUsd)],
    ["Jul staked $", money(pack.onceJul.mark.stakedMarkUsd)],
  ]);
  $("results").innerHTML = `<pre class="reply-box">${escapeHtml(pack.text)}</pre>`;
}
