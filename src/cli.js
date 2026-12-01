#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { simulateOnce } from "./sim/once.js";
import { runScenarios } from "./sim/scenarios.js";
import { sweepBuyDates } from "./sim/sweep.js";
import { runBuyCases } from "./sim/buyCases.js";
import { inflationPulse } from "./sim/inflation.js";
import { runAmountMatrix, buildAskerReply } from "./sim/matrix.js";
import {
  formatOnceMarkdown,
  formatScenariosMarkdown,
  formatSweepMarkdown,
} from "./report/markdown.js";
import { ROOT } from "./data/paths.js";

function usage() {
  console.log(`hex-stake-profit-sim

Usage:
  node src/cli.js once --amount 1000000 --buy 2020-07-15 --days 5555 [--chain ehex|phex] [--bpd-extra] [--json|--md]
  node src/cli.js once --spend-usd 1000 --buy 2020-11-19 --end-today [--chain ehex]
  node src/cli.js buy-cases [--amount 1000000 | --spend-usd 1000] [--chain ehex] [--bpd-extra] [--json]
  node src/cli.js scenarios [--amount 1000000] [--chain ehex] [--bpd-extra] [--phex] [--json|--md] [--out out/scenarios.md]
  node src/cli.js sweep --amount 1000000 --days 5555 [--from 2019-12-04] [--step 30] [--chain ehex] [--bpd-extra] [--json|--md] [--out out/sweep.md]
  node src/cli.js matrix --buy 2020-07-15 [--end-today] [--chain ehex]
  node src/cli.js inflation [--chain ehex]
  node src/cli.js reply
`);
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--amount") args.amount = Number(argv[++i]);
    else if (a === "--spend-usd") args.spendUsd = Number(argv[++i]);
    else if (a === "--buy") args.buy = argv[++i];
    else if (a === "--days") args.days = Number(argv[++i]);
    else if (a === "--end-today") args.endToday = true;
    else if (a === "--end-at") args.endAt = argv[++i];
    else if (a === "--penalties") args.penalties = true;
    else if (a === "--chain") args.chain = argv[++i];
    else if (a === "--mark") args.mark = argv[++i];
    else if (a === "--from") args.from = argv[++i];
    else if (a === "--to") args.to = argv[++i];
    else if (a === "--step") args.step = Number(argv[++i]);
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--bpd-extra") args.bpdExtra = true;
    else if (a === "--phex") args.phex = true;
    else if (a === "--json") args.json = true;
    else if (a === "--md") args.md = true;
    else if (a === "--help" || a === "-h") args.help = true;
    else if (!a.startsWith("-")) args._.push(a);
    else throw new Error(`Unknown flag: ${a}`);
  }
  return args;
}

function writeOut(file, text) {
  const abs = path.isAbsolute(file) ? file : path.join(ROOT, file);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text, "utf8");
  console.error(`Wrote ${abs}`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args._.length) {
    usage();
    process.exit(args.help ? 0 : 1);
  }

  const cmd = args._[0];

  if (cmd === "once") {
    if (!args.buy) throw new Error("--buy YYYY-MM-DD required");
    const r = simulateOnce({
      amount: args.spendUsd != null ? undefined : (args.amount ?? 1_000_000),
      spendUsd: args.spendUsd,
      buyDate: args.buy,
      stakeDays: args.endToday ? undefined : (args.days ?? 5555),
      endToday: Boolean(args.endToday),
      endAt: args.endAt === "maturity" ? "maturity" : "mark",
      applyPenalties: Boolean(args.penalties),
      chain: args.chain || "ehex",
      markDate: args.mark,
      bpdExtra: args.bpdExtra,
    });
    const text = args.json ? JSON.stringify(r, null, 2) : formatOnceMarkdown(r);
    if (args.out) writeOut(args.out, text);
    else console.log(text);
    return;
  }

  if (cmd === "buy-cases") {
    const pack = runBuyCases({
      amount: args.amount ?? 1_000_000,
      spendUsd: args.spendUsd ?? null,
      chain: args.chain || "ehex",
      bpdExtra: args.bpdExtra,
      markDate: args.mark,
    });
    const text = JSON.stringify(pack, null, 2);
    const out = args.out || "out/buy-cases.json";
    writeOut(out, text);
    if (!args.json) {
      console.log(
        `${pack.summary.green}/${pack.summary.ok} USD-green · best ${pack.summary.bestLabel || "n/a"} · mark ${pack.markDate}`,
      );
    } else console.log(text);
    return;
  }

  if (cmd === "scenarios") {
    const pack = runScenarios({
      amount: args.amount ?? 1_000_000,
      chain: args.chain || "ehex",
      bpdExtra: args.bpdExtra,
      includePhex: args.phex,
    });
    const text = args.json
      ? JSON.stringify(pack, null, 2)
      : formatScenariosMarkdown(pack);
    const out = args.out || (args.md || !args.json ? "out/scenarios.md" : null);
    if (args.json && args.out) writeOut(args.out, text);
    else if (!args.json) {
      writeOut(out || "out/scenarios.md", text);
      console.log(text);
    } else console.log(text);
    // also json sibling
    if (!args.json) {
      writeOut("out/scenarios.json", JSON.stringify(pack, null, 2));
    }
    return;
  }

  if (cmd === "sweep") {
    const sw = sweepBuyDates({
      amount: args.amount ?? 1_000_000,
      stakeDays: args.days ?? 5555,
      chain: args.chain || "ehex",
      from: args.from || "2019-12-04",
      to: args.to,
      stepDays: args.step || 30,
      bpdExtra: args.bpdExtra,
    });
    const text = args.json ? JSON.stringify(sw, null, 2) : formatSweepMarkdown(sw);
    const out = args.out || (args.json ? "out/sweep.json" : "out/sweep.md");
    writeOut(out, text);
    if (!args.json) {
      console.log(
        sw.firstGreenBuyDate
          ? `First green: ${sw.firstGreenBuyDate}`
          : "No green buy-date in sweep",
      );
      writeOut("out/sweep.json", JSON.stringify(sw, null, 2));
    }
    return;
  }

  if (cmd === "matrix") {
    if (!args.buy) throw new Error("--buy YYYY-MM-DD required");
    const pack = runAmountMatrix({
      buyDate: args.buy,
      chain: args.chain || "ehex",
      endToday: Boolean(args.endToday),
      stakeDays: args.days ?? 5555,
      bpdExtra: args.bpdExtra,
      applyPenalties: Boolean(args.penalties),
      markDate: args.mark,
    });
    const text = JSON.stringify(pack, null, 2);
    writeOut(args.out || "out/matrix.json", text);
    console.log(
      `matrix ${pack.cells.filter((c) => c.ok && c.green).length}/${pack.cells.filter((c) => c.ok).length} green`,
    );
    return;
  }

  if (cmd === "inflation") {
    const pulse = inflationPulse({ chain: args.chain || "ehex" });
    if (args.json) console.log(JSON.stringify(pulse, null, 2));
    else {
      console.log(pulse.headline);
      console.log(
        `now90d payout/T ${pulse.windows.now90d.payoutPerTMedian?.toFixed(2)} · era21-23 ${pulse.windows.era2021_2023.payoutPerTMedian?.toFixed(2)}`,
      );
    }
    return;
  }

  if (cmd === "reply") {
    const onceJul = simulateOnce({
      amount: args.amount ?? 1_000_000,
      buyDate: "2020-07-15",
      stakeDays: 5555,
      chain: "ehex",
    });
    const inflation = inflationPulse({ chain: "ehex" });
    const sw = sweepBuyDates({
      amount: 1_000_000,
      stakeDays: 5555,
      stepDays: 30,
      chain: "ehex",
    });
    console.log(
      buildAskerReply({
        onceJul,
        inflation,
        firstGreen: sw.firstGreenBuyDate,
      }),
    );
    return;
  }

  usage();
  throw new Error(`Unknown command: ${cmd}`);
}

try {
  main();
} catch (e) {
  console.error(String(e.message || e));
  process.exit(1);
}
