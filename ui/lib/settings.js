/** Control persistence + size/chain sync. */
import { $, setStatus } from "./dom.js";
import { apiUrl } from "./api.js";

export const PULSE_LAUNCH = "2022-05-13";
export const STORAGE_KEY = "hex-stake-sim-v1";

export function sizeMode() {
  const checked = document.querySelector('input[name="sizeMode"]:checked');
  return checked?.value === "usd" ? "usd" : "hex";
}

export function syncSizeMode() {
  const usd = sizeMode() === "usd";
  $("amountField").hidden = usd;
  $("spendField").hidden = !usd;
}

export function syncEndToday() {
  const on = $("endToday").checked;
  $("stakeDays").disabled = on;
  $("daysField").classList.toggle("dim", on);
  $("endAtMaturityRow").hidden = on;
  if (on) {
    $("endAtMaturity").checked = false;
    $("applyPenalties").checked = true;
  }
}

export function sizeFields() {
  if (sizeMode() === "usd") {
    const spendUsd = Number($("spendUsd").value);
    if (!(spendUsd > 0)) throw new Error("Enter a USD spend > 0");
    return { spendUsd };
  }
  const amount = Number($("amount").value);
  if (!(amount > 0)) throw new Error("Enter a HEX amount > 0");
  return { amount };
}

export function inputs() {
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

export function saveSettings(lastKind) {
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

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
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
    return s.lastKind || null;
  } catch {
    return null;
  }
}

export function resetSettings() {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

export function syncChain(onChainChange) {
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
  onChainChange?.(chain);
}

/** Keep loadHealth here so settings stays free of inflation UI. */
export async function loadHealth() {
  try {
    const h = await fetch(apiUrl("api/health")).then((r) => r.json());
    const el = $("dataFresh");
    if (!el) return;
    el.textContent = `v${h.version || "?"} · data day eHEX ${h.data?.ehexMaxDay ?? "?"} / pHEX ${h.data?.phexMaxDay ?? "?"} · :${h.port}`;
  } catch {
    /* ignore */
  }
}
