function money(n, d = 2) {
  if (n == null || Number.isNaN(n)) return "n/a";
  const abs = Math.abs(n);
  const opts =
    abs >= 1000
      ? { maximumFractionDigits: 0 }
      : abs >= 1
        ? { maximumFractionDigits: d }
        : { maximumSignificantDigits: 4 };
  return (
    (n < 0 ? "-" : "") +
    "$" +
    Math.abs(n).toLocaleString("en-US", opts)
  );
}

function pct(n) {
  if (n == null || Number.isNaN(n)) return "n/a";
  return `${n.toFixed(1)}%`;
}

function hexAmt(n) {
  if (n == null) return "n/a";
  return Math.round(n).toLocaleString("en-US");
}

export function formatOnceMarkdown(r) {
  const { input, entry, accrued, mark, meta } = r;
  const verdict = mark.profitableStakedUsd
    ? "USD GREEN vs cost (staked mark)"
    : mark.profitableStakedUsd === false
      ? "USD UNDERWATER vs cost (staked mark)"
      : "USD n/a";

  const lines = [
    `# Stake sim · ${input.chain} · ${input.amount.toLocaleString()} HEX`,
    "",
    `**Verdict:** ${verdict}`,
    "",
    "## Inputs",
    "",
    `- Buy: ${input.buyDate} (matched day ${entry.day} / ${entry.date})`,
    `- Stake length: ${input.stakeDays} days`,
    `- Mark: ${mark.date} (day ${mark.day})`,
    `- LPB/BPB: ${input.applyBonus ? "on" : "off"} · BPD extra credit: ${input.bpdExtra ? "on (lunagray est.)" : "off (fulldata only)"}`,
    "",
    "## Entry",
    "",
    `- Price: ${money(entry.entryUsd, 6)} · Cost: ${money(entry.costUsd)}`,
    `- Share rate: ${entry.tshareRateHex} HEX/T-Share`,
    `- Effective HEX (w/ bonuses): ${hexAmt(entry.effectiveHex)}`,
    `- T-Shares: ${entry.tShares.toFixed(4)}`,
    "",
    "## Accrual",
    "",
    `- Served days: ${accrued.servedDays} (payout rows ${accrued.payoutDaysCounted}, missing ${accrued.payoutDaysMissing})`,
    `- Still locked: ${accrued.stillLocked}`,
    `- Cum payout/T-Share: ${accrued.cumPayoutPerTShare.toFixed(2)}`,
    `- Interest (daily): ${hexAmt(accrued.interestFromDaily)} HEX`,
    `- BPD extra: ${accrued.bpd.applied ? hexAmt(accrued.bpd.hex) + " HEX" : "none"}`,
    `- End HEX: **${hexAmt(accrued.endHex)}**`,
    "",
    "## Mark-to-market USD",
    "",
    `- Spot: ${money(mark.markUsd, 6)} (${meta.priceSource})`,
    `- Liquid bag: ${money(mark.liquidMarkUsd)} · P&L ${money(mark.liquidPnlUsd)} (${pct(mark.liquidPnlPct)})`,
    `- Staked bag: ${money(mark.stakedMarkUsd)} · P&L ${money(mark.stakedPnlUsd)} (${pct(mark.stakedPnlPct)})`,
    `- Break-even spot for staked end: ${money(mark.breakEvenMarkUsd, 6)}`,
    "",
  ];

  if (meta.warnings?.length) {
    lines.push("## Warnings", "", ...meta.warnings.map((w) => `- ${w}`), "");
  }

  lines.push(
    "## Caveats",
    "",
    "- Profitable = USD mark vs purchase cost, not “more HEX than principal.”",
    "- No early/late-end penalties in this run.",
    "- BPD: fulldata day-352 series has no ~3643 spike; optional extra is an estimate.",
    "",
  );
  return lines.join("\n");
}

export function formatScenariosMarkdown(pack) {
  const lines = [
    `# Scenario pack · ${pack.spendUsd != null ? "$" + pack.spendUsd + " spend" : (pack.amount?.toLocaleString() || "?") + " HEX"}`,
    "",
    `BPD extra credit: ${pack.bpdExtra ? "ON" : "OFF"}`,
    "",
    "| Scenario | Chain | Entry $ | Cost | T-Shares | End HEX | Spot | Staked $ | Staked P&L | BE spot | USD? |",
    "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|:---:|",
  ];

  for (const s of pack.results) {
    if (!s.ok) {
      lines.push(`| ${s.label} | err | | | | | | | | | ${s.error} |`);
      continue;
    }
    const r = s.result;
    const flag = r.mark.profitableStakedUsd ? "GREEN" : "DOWN";
    lines.push(
      `| ${s.label} | ${r.input.chain} | ${money(r.entry.entryUsd, 6)} | ${money(r.entry.costUsd)} | ${r.entry.tShares.toFixed(2)} | ${hexAmt(r.accrued.endHex)} | ${money(r.mark.markUsd, 6)} | ${money(r.mark.stakedMarkUsd)} | ${money(r.mark.stakedPnlUsd)} (${pct(r.mark.stakedPnlPct)}) | ${money(r.mark.breakEvenMarkUsd, 6)} | ${flag} |`,
    );
  }

  lines.push(
    "",
    "## Plain English",
    "",
    plainEnglishFromPack(pack),
    "",
    "_Not financial advice. Counterfactual math + vendored daily stats/prices._",
    "",
  );
  return lines.join("\n");
}

export function plainEnglishFromPack(pack) {
  const ok = pack.results.filter((s) => s.ok).map((s) => s.result);
  if (!ok.length) return "No successful scenarios.";

  const jul = pack.results.find((s) => s.id === "jul2020-5555" && s.ok)?.result;
  const end = pack.results.find((s) => s.id === "end2020-5555" && s.ok)?.result;
  const mid = pack.results.find((s) => s.id === "mid2021-5555" && s.ok)?.result;

  const bits = [];
  if (jul) {
    bits.push(
      `1M HEX bought ~Jul 2020 and max-staked: cost ~${money(jul.entry.costUsd)}, staked mark ~${money(jul.mark.stakedMarkUsd)} → ${jul.mark.profitableStakedUsd ? "USD green" : "still USD down"} at ~${money(jul.mark.markUsd, 6)} (end ~${hexAmt(jul.accrued.endHex)} HEX).`,
    );
  }
  if (end) {
    bits.push(
      `Same size end-2020: cost ~${money(end.entry.costUsd)}, staked mark ~${money(end.mark.stakedMarkUsd)} → ${end.mark.profitableStakedUsd ? "green" : "down"}.`,
    );
  }
  if (mid) {
    bits.push(
      `Mid-2021 buy is the wipeout lane: cost ~${money(mid.entry.costUsd)} vs staked mark ~${money(mid.mark.stakedMarkUsd)}.`,
    );
  }

  const greens = pack.results.filter((s) => s.ok && s.result.mark.profitableStakedUsd);
  if (greens.length) {
    bits.push(
      `USD-green in this pack: ${greens.map((g) => g.label).join(", ")}.`,
    );
  } else {
    bits.push(
      "None of the early headline eHEX buys in this pack are USD-green at today’s spot — even after LPB/BPB stake interest. Later cheap buys may be; run `sweep`.",
    );
  }

  return bits.join(" ");
}

export function formatSweepMarkdown(sw) {
  const lines = [
    `# Buy-date sweep · ${sw.spendUsd != null ? "$" + sw.spendUsd : (sw.amount?.toLocaleString() || "?") + " HEX"} · ${sw.endToday ? "end-today" : (sw.stakeDays + "d")} · ${sw.chain}`,
    "",
    `Step: ${sw.stepDays}d · BPD extra: ${sw.bpdExtra ? "ON" : "OFF"} · penalties: ${sw.applyPenalties ? "ON" : "OFF"}`,
    "",
    sw.firstGreenBuyDate
      ? `**First USD-green buy date in sweep:** ${sw.firstGreenBuyDate} (P&L ${money(sw.firstGreen.stakedPnlUsd)})`
      : "**No USD-green buy date** in this sweep window at current mark.",
    "",
    "| Buy | Entry $ | Cost | End HEX | Staked $ | P&L | GREEN? |",
    "|---|---:|---:|---:|---:|---:|:---:|",
  ];
  for (const row of sw.rows) {
    if (row.error) {
      lines.push(`| ${row.buyDate} | err | | | | | ${row.error} |`);
      continue;
    }
    lines.push(
      `| ${row.buyDate} | ${money(row.entryUsd, 6)} | ${money(row.costUsd)} | ${hexAmt(row.endHex)} | ${money(row.stakedMarkUsd)} | ${money(row.stakedPnlUsd)} | ${row.green ? "Y" : "N"} |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}
