/** DOM helpers for the stake sim face. */

export const ACTION_BTNS = [
  "btnLossChart",
  "btnBuyCases",
  "btnOnce",
  "btnMatrix",
  "btnScenarios",
  "btnSweep",
  "btnReply",
];

export const $ = (id) => document.getElementById(id);

export function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function setStatus(msg, err = false) {
  const el = $("status");
  el.textContent = msg || "";
  el.classList.toggle("err", Boolean(err));
}

export function setBusy(on) {
  for (const id of ACTION_BTNS) {
    const b = $(id);
    if (b) b.disabled = on;
  }
}
