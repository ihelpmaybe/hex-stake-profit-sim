const $ = (id) => document.getElementById(id);
const PULSE_LAUNCH = "2022-05-13";
const ACTION_BTNS = ["btnBuyCases", "btnOnce", "btnScenarios", "btnSweep"];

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
}

async function loadInflation(chain) {
  const head = $("inflationHeadline");
  const stats = $("inflationStats");
  const spark = $("inflationSpark");
  if (!head) return;
  try {
    const res = await fetch(`/api/inflation?chain=${encodeURIComponent(chain || "ehex")}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || res.statusText);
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
  return {
    ...sizeFields(),
    buyDate: $("buyDate").value,
    stakeDays: Number($("stakeDays").value),
    endToday: $("endToday").checked,
    endAt: $("endAtMaturity").checked ? "maturity" : "mark",
    applyPenalties: $("applyPenalties").checked,
    chain: $("chain").value,
    bpdExtra: $("bpdExtra").checked,
  };
}

async function post(path, body) {
  let res;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the sim server. Run npm start, then reload.");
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

function renderOnce(r) {
  const green = r.mark.profitableStakedUsd;
  const endNote = r.input.endToday
    ? `end-today · ${r.input.stakeDays}d`
    : `${r.input.stakeDays}d`;
  showVerdict(
    green
      ? "USD GREEN vs cost (staked mark)"
      : "USD UNDERWATER vs cost (staked mark)",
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
          · interest ${hexAmt(r.accrued.interestHex)} · cum payout/T ${r.accrued.cumPayoutPerTShare.toFixed(2)}
          · BPD extra ${r.accrued.bpd.applied ? hexAmt(r.accrued.bpd.hex) : "off"}
          · BE spot ${money(r.mark.breakEvenMarkUsd, 6)}
          ${btc ? "<br>BTC: cost " + btc.costBtc.toFixed(4) + " → staked " + (btc.stakedBtc?.toFixed(4) ?? "n/a") + " (" + btc.source + ")" : ""}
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
      ? `${greenN}/${okN} buy cases USD-green if today is end-stake`
      : `0/${okN} buy cases USD-green if today is end-stake`,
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
    .map((s) => {
      if (!s.ok) {
        return `<div class="card"><div class="title">${s.label}</div><div class="line">${s.error}</div></div>`;
      }
      const r = s.result;
      const g = r.mark.profitableStakedUsd;
      return `<div class="card ${g ? "card-green" : "card-down"}">
        <div class="title"><span>${s.label}</span>${badge(g)}</div>
        <div class="line">${r.input.buyDate} · ${r.input.stakeDays}d to mark · entry ${money(r.entry.entryUsd, 6)}</div>
        <div class="pnl big">${money(r.mark.stakedMarkUsd)} <span class="soft">${pct(r.mark.stakedPnlPct)}</span></div>
        <div class="line">${hexAmt(r.accrued.endHex)} HEX end · cost ${money(r.entry.costUsd)} · liquid ${money(r.mark.liquidMarkUsd)}</div>
        <details class="fine"><summary>Details</summary>
          ${s.note || ""} · T-Shares ${r.entry.tShares.toFixed(2)} · interest ${hexAmt(r.accrued.interestHex)}
          · BE spot ${money(r.mark.breakEvenMarkUsd, 6)} · mature ${r.accrued.stillLocked ? "no" : "yes"}
        </details>
      </div>`;
    })
    .join("");

  $("results").innerHTML = `
    <div class="results-head">
      <h2>Chart buy cases</h2>
      <div class="meta">end-today · dates guessed from chart · ${pack.claimGrade}</div>
    </div>
    <div class="card-grid">${cards}</div>
    <div class="plain">${pack.question} Staked interest helps HEX count; USD can still be underwater at today’s spot.</div>`;
}

function renderScenarios(pack) {
  const anyGreen = pack.results.some((s) => s.ok && s.result.mark.profitableStakedUsd);
  showVerdict(
    anyGreen
      ? "Some scenarios USD-green at current spot"
      : "Headline pack: no USD-green at current spot",
    anyGreen ? "green" : "down",
  );
  showSummary([
    ["Size", sizeLabel(pack)],
    ["Chain", pack.chain || "mixed"],
    ["BPD extra", pack.bpdExtra ? "ON" : "OFF"],
    ["Penalties", pack.applyPenalties ? "ON" : "OFF"],
    ["Runs", String(pack.results.length)],
    [
      "Green",
      String(pack.results.filter((s) => s.ok && s.result.mark.profitableStakedUsd).length),
    ],
  ]);

  const cards = pack.results
    .map((s) => {
      if (!s.ok) {
        return `<div class="card"><div class="title">${s.label}</div><div class="line">${s.error}</div></div>`;
      }
      const r = s.result;
      const g = r.mark.profitableStakedUsd;
      return `<div class="card">
        <div class="title"><span>${s.label}</span>${badge(g)}</div>
        <div class="line">${r.input.chain} · entry ${money(r.entry.entryUsd, 6)} · cost ${money(r.entry.costUsd)}</div>
        <div class="pnl">${hexAmt(r.accrued.endHex)} HEX → ${money(r.mark.stakedMarkUsd)} · ${money(r.mark.stakedPnlUsd)} (${pct(r.mark.stakedPnlPct)})</div>
        <details class="fine"><summary>Details</summary>T-Shares ${r.entry.tShares.toFixed(2)} · BE spot ${money(r.mark.breakEvenMarkUsd, 6)} · liquid ${money(r.mark.liquidPnlUsd)}</details>
      </div>`;
    })
    .join("");

  $("results").innerHTML = `
    <div class="results-head"><h2>Long-stake scenarios</h2><div class="meta">fixed lengths · still-locked mark-to-market</div></div>
    <div class="card-grid">${cards}</div>`;
}

function renderSweep(sw) {
  const green = Boolean(sw.firstGreenBuyDate);
  showVerdict(
    green
      ? `First USD-green buy date: ${sw.firstGreenBuyDate}`
      : "No USD-green buy date in this sweep",
    green ? "green" : "down",
  );
  showSummary([
    ["Size", sizeLabel(sw)],
    ["Mode", sw.endToday ? "end-today" : `${sw.stakeDays}d fixed`],
    ["Step", `${sw.stepDays}d`],
    ["First green", sw.firstGreenBuyDate || "none"],
  ]);

  const cards = sw.rows
    .filter((r) => !r.error)
    .map((r) => {
      return `<div class="card">
        <div class="title"><span>${r.buyDate}</span>${badge(r.green)}</div>
        <div class="line">cost ${money(r.costUsd)} · end ${hexAmt(r.endHex)} HEX${r.stakeDays ? " · " + r.stakeDays + "d" : ""}</div>
        <div class="pnl">${money(r.stakedMarkUsd)} · ${money(r.stakedPnlUsd)} (${pct(r.stakedPnlPct)})</div>
      </div>`;
    })
    .join("");

  const errs = sw.rows.filter((r) => r.error).length;
  $("results").innerHTML = `
    <div class="results-head"><h2>Buy-date sweep</h2><div class="meta">${sw.chain} · ${sw.from} → ${sw.to}${errs ? " · " + errs + " skipped" : ""}</div></div>
    <div class="card-grid">${cards}</div>`;
}

async function run(kind) {
  try {
    setBusy(true);
    setStatus("Running…");
    const base = inputs();
    if (kind === "buy-cases") {
      const pack = await post("/api/buy-cases", {
        amount: base.amount,
        spendUsd: base.spendUsd,
        chain: base.chain,
        bpdExtra: base.bpdExtra,
        applyPenalties: base.applyPenalties,
      });
      renderBuyCases(pack);
    } else if (kind === "once") {
      if (!base.buyDate) throw new Error("Pick a buy date");
      const r = await post("/api/once", base);
      renderOnce(r);
    } else if (kind === "scenarios") {
      const pack = await post("/api/scenarios", {
        amount: base.amount,
        spendUsd: base.spendUsd,
        chain: base.chain,
        bpdExtra: base.bpdExtra,
        applyPenalties: base.applyPenalties,
        includePhex: base.chain === "ehex",
      });
      renderScenarios(pack);
    } else if (kind === "sweep") {
      const sw = await post("/api/sweep", {
        amount: base.amount,
        spendUsd: base.spendUsd,
        stakeDays: base.stakeDays,
        endToday: base.endToday,
        applyPenalties: base.applyPenalties,
        chain: base.chain,
        bpdExtra: base.bpdExtra,
        stepDays: 30,
      });
      renderSweep(sw);
    }
    setStatus("Done");
  } catch (e) {
    setStatus(String(e.message || e), true);
  } finally {
    setBusy(false);
  }
}

$("btnBuyCases").addEventListener("click", () => run("buy-cases"));
$("btnOnce").addEventListener("click", () => run("once"));
$("btnScenarios").addEventListener("click", () => run("scenarios"));
$("btnSweep").addEventListener("click", () => run("sweep"));

$("dayPresets").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-days]");
  if (!btn) return;
  $("endToday").checked = false;
  syncEndToday();
  $("stakeDays").value = btn.dataset.days;
});

$("endToday").addEventListener("change", syncEndToday);
$("chain").addEventListener("change", syncChain);
document.querySelectorAll('input[name="sizeMode"]').forEach((el) => {
  el.addEventListener("change", syncSizeMode);
});

syncSizeMode();
syncEndToday();
// syncChain loads inflation for current chain
syncChain();

$("results").innerHTML =
  '<div class="empty">Loading chart buy cases…</div>';

run("buy-cases");
