/** Result download helpers. */
import { setStatus } from "./dom.js";

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toCsv(kind, payload) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  if (kind === "buy-cases" || kind === "scenarios") {
    const rows = [
      ["label", "buyDate", "chain", "costUsd", "endHex", "stakedUsd", "pnlPct", "green"],
    ];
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
  if (kind === "sweep" || kind === "loss-chart") {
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
    const rows = [
      ["amount", "stakeDays", "costUsd", "endHex", "stakedUsd", "pnlPct", "breakEven", "green"],
    ];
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

export function exportJson(lastKind, lastPayload) {
  if (!lastPayload) return;
  download(
    `hex-sim-${lastKind || "out"}-${Date.now()}.json`,
    JSON.stringify(lastPayload, null, 2),
    "application/json",
  );
}

export function exportCsv(lastKind, lastPayload) {
  if (!lastPayload) return;
  const csv = toCsv(lastKind, lastPayload);
  if (!csv) {
    setStatus("CSV export not available for this result shape — use JSON.", true);
    return;
  }
  download(`hex-sim-${lastKind || "out"}-${Date.now()}.csv`, csv, "text/csv");
}
