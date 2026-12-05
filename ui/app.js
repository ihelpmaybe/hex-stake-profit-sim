/** HEX / pHEX stake P&L face — wire controls to API + render modules. */
import { $, setStatus, setBusy } from "./lib/dom.js";
import { post } from "./lib/api.js";
import {
  syncSizeMode,
  syncEndToday,
  syncChain,
  inputs,
  saveSettings,
  loadSettings,
  resetSettings,
  loadHealth,
} from "./lib/settings.js";
import { exportJson, exportCsv } from "./lib/export.js";
import {
  loadInflation,
  renderOnce,
  renderBuyCases,
  renderScenarios,
  renderSweep,
  renderMatrix,
  renderReply,
} from "./lib/render.js";

let lastPayload = null;
let lastKind = null;

function remember(kind, payload) {
  lastKind = kind;
  lastPayload = payload;
  $("btnExportJson").disabled = !payload;
  $("btnExportCsv").disabled = !payload;
  saveSettings(lastKind);
}

async function run(kind) {
  try {
    setBusy(true);
    setStatus("Running…");
    const base = inputs();
    saveSettings(lastKind);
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
      renderReply(pack);
      remember("reply", pack);
    }
    setStatus("Done");
  } catch (e) {
    setStatus(String(e.message || e), true);
  } finally {
    setBusy(false);
  }
}

function onChainChange(chain) {
  loadInflation(chain);
  saveSettings(lastKind);
}

$("btnLossChart").addEventListener("click", () => run("loss-chart"));
$("btnBuyCases").addEventListener("click", () => run("buy-cases"));
$("btnOnce").addEventListener("click", () => run("once"));
$("btnMatrix").addEventListener("click", () => run("matrix"));
$("btnScenarios").addEventListener("click", () => run("scenarios"));
$("btnSweep").addEventListener("click", () => run("sweep"));
$("btnReply").addEventListener("click", () => run("reply"));
$("btnExportJson").addEventListener("click", () => exportJson(lastKind, lastPayload));
$("btnExportCsv").addEventListener("click", () => exportCsv(lastKind, lastPayload));
$("btnReset").addEventListener("click", resetSettings);

$("dayPresets").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-days]");
  if (!btn) return;
  $("endToday").checked = false;
  syncEndToday();
  $("stakeDays").value = btn.dataset.days;
  saveSettings(lastKind);
});

$("endToday").addEventListener("change", () => {
  syncEndToday();
  saveSettings(lastKind);
});
$("chain").addEventListener("change", () => syncChain(onChainChange));
document.querySelectorAll('input[name="sizeMode"]').forEach((el) => {
  el.addEventListener("change", () => {
    syncSizeMode();
    saveSettings(lastKind);
  });
});
[
  "amount",
  "spendUsd",
  "buyDate",
  "markDate",
  "stakeDays",
  "sweepStep",
  "bpdExtra",
  "endAtMaturity",
  "applyPenalties",
].forEach((id) => {
  const el = $(id);
  if (!el) return;
  el.addEventListener("change", () => saveSettings(lastKind));
});

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && ev.target.tagName !== "TEXTAREA" && ev.target.tagName !== "BUTTON") {
    ev.preventDefault();
    run("loss-chart");
  }
});

async function boot() {
  lastKind = loadSettings();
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
  syncChain(onChainChange);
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
