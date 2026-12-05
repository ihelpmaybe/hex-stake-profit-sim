/** Display formatters — numbers only, no HTML. */

export function money(n, d = 2) {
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

export function pct(n) {
  if (n == null || Number.isNaN(n)) return "n/a";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

export function hexAmt(n) {
  if (n == null) return "n/a";
  return Math.round(n).toLocaleString("en-US");
}

export function badge(green) {
  if (green === true) return `<span class="badge green">GREEN</span>`;
  if (green === false) return `<span class="badge down">DOWN</span>`;
  return `<span class="badge">n/a</span>`;
}

export function sizeLabel(packOrBase) {
  if (packOrBase.spendUsd != null) return money(packOrBase.spendUsd) + " each";
  if (packOrBase.amount != null) return hexAmt(packOrBase.amount) + " HEX";
  return "n/a";
}
