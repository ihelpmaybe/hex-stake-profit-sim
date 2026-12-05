/**
 * Build static GitHub Pages site under docs/ (generated; not committed).
 * Client-side sim + hub footer / visit pixel.
 *
 * Fulldata JSON is gitignored locally — CI (and local builds without a
 * snapshot) fetch the public Worker mirrors used by pulse-hex-daily.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DOCS = path.join(ROOT, "docs");
const DATA = path.join(ROOT, "data");

/** Same lineage as pulse-hex-daily / hexstats.today Worker. */
const FULLDATA_MIRRORS = {
  "fulldataethereum.json":
    "https://hexstats.chingching.xyz/fulldataethereum",
  "fulldatapulsechain.json":
    "https://hexstats.chingching.xyz/fulldatapulsechain",
};

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

function mkdirp(p) {
  fs.mkdirSync(p, { recursive: true });
}

function cpDir(src, dest) {
  mkdirp(dest);
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name);
    const d = path.join(dest, name);
    if (fs.statSync(s).isDirectory()) cpDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

async function ensureFulldata() {
  mkdirp(DATA);
  for (const [name, url] of Object.entries(FULLDATA_MIRRORS)) {
    const dest = path.join(DATA, name);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) {
      console.log(`fulldata ok (local): ${name}`);
      continue;
    }
    console.log(`fulldata fetch: ${name}`);
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Fulldata fetch failed ${name}: HTTP ${res.status} (${url})`);
    }
    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(`Fulldata not JSON: ${name}`);
    }
    if (!Array.isArray(parsed) || parsed.length < 100) {
      throw new Error(`Fulldata looks empty/short: ${name} (len=${parsed?.length})`);
    }
    fs.writeFileSync(dest, text);
    console.log(`fulldata wrote ${name} (${parsed.length} rows)`);
  }
}

await ensureFulldata();

rmrf(DOCS);
mkdirp(DOCS);
mkdirp(path.join(DOCS, "lib"));
mkdirp(path.join(DOCS, "data"));

cpDir(DATA, path.join(DOCS, "data"));
cpDir(path.join(ROOT, "src", "math"), path.join(DOCS, "lib", "math"));
cpDir(path.join(ROOT, "src", "sim"), path.join(DOCS, "lib", "sim"));
mkdirp(path.join(DOCS, "lib", "data"));
fs.copyFileSync(
  path.join(ROOT, "src", "data", "load-browser.js"),
  path.join(DOCS, "lib", "data", "load.js"),
);

fs.copyFileSync(path.join(ROOT, "ui", "styles.css"), path.join(DOCS, "styles.css"));
fs.copyFileSync(path.join(ROOT, "ui", "app.js"), path.join(DOCS, "app.js"));
// Face modules (app.js imports ./lib/*.js) — sit beside math/sim under docs/lib/
cpDir(path.join(ROOT, "ui", "lib"), path.join(DOCS, "lib"));

const html = fs
  .readFileSync(path.join(ROOT, "ui", "index.html"), "utf8")
  .replace(
    '<script type="module" src="./app.js"></script>',
    `<script type="module" src="./api-shim.js"></script>
    <script type="module" src="./app.js"></script>`,
  )
  .replace(
    '<div class="brand-sub">',
    '<div class="brand-sub">GitHub Pages · ',
  );

fs.writeFileSync(path.join(DOCS, "index.html"), html);
fs.writeFileSync(path.join(DOCS, ".nojekyll"), "");

fs.writeFileSync(
  path.join(DOCS, "api-shim.js"),
  `import { warmBrowserData } from "./lib/data/load.js";
import { simulateOnce } from "./lib/sim/once.js";
import { runScenarios } from "./lib/sim/scenarios.js";
import { sweepBuyDates } from "./lib/sim/sweep.js";
import { runBuyCases } from "./lib/sim/buyCases.js";
import { inflationPulse } from "./lib/sim/inflation.js";
import { runAmountMatrix, buildAskerReply } from "./lib/sim/matrix.js";

const ready = warmBrowserData();

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

const _fetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : input.url;
  const u = new URL(url, location.href);
  const apiIdx = u.pathname.lastIndexOf("/api/");
  if (apiIdx < 0) return _fetch(input, init);
  const apiPath = u.pathname.slice(apiIdx);

  try {
    await ready;
    const method = (init.method || "GET").toUpperCase();
    let body = {};
    if (method === "POST" && init.body) {
      body = JSON.parse(typeof init.body === "string" ? init.body : await new Response(init.body).text());
    }

    if (method === "GET" && apiPath === "/api/health") {
      const { loadFulldata } = await import("./lib/data/load.js");
      let ehexMax = null, phexMax = null;
      try { ehexMax = loadFulldata("ehex").maxDay; phexMax = loadFulldata("phex").maxDay; } catch {}
      return jsonResponse({
        ok: true,
        service: "hex-stake-profit-sim",
        version: "0.3.0-pages",
        mode: "github-pages",
        port: "pages",
        data: { ehexMaxDay: ehexMax, phexMaxDay: phexMax },
      });
    }
    if (method === "GET" && apiPath === "/api/version") {
      return jsonResponse({ name: "hex-stake-profit-sim", version: "0.3.0-pages" });
    }
    if (method === "GET" && apiPath.startsWith("/api/inflation")) {
      const chain = u.searchParams.get("chain") === "phex" ? "phex" : "ehex";
      if (u.searchParams.get("both") === "1") {
        return jsonResponse({
          ehex: inflationPulse({ chain: "ehex" }),
          phex: inflationPulse({ chain: "phex" }),
        });
      }
      return jsonResponse(inflationPulse({ chain }));
    }
    if (method === "POST" && apiPath === "/api/once") {
      return jsonResponse(simulateOnce({
        amount: body.spendUsd != null ? undefined : body.amount,
        spendUsd: body.spendUsd != null ? body.spendUsd : undefined,
        buyDate: body.buyDate,
        stakeDays: body.endToday ? undefined : body.stakeDays,
        endToday: Boolean(body.endToday),
        endAt: body.endAt === "maturity" ? "maturity" : "mark",
        applyPenalties: Boolean(body.applyPenalties),
        chain: body.chain,
        markDate: body.markDate || undefined,
        bpdExtra: Boolean(body.bpdExtra),
        applyBonus: body.applyBonus !== false,
      }));
    }
    if (method === "POST" && apiPath === "/api/buy-cases") {
      return jsonResponse(runBuyCases({
        amount: body.spendUsd != null ? undefined : (body.amount ?? 1_000_000),
        spendUsd: body.spendUsd != null ? body.spendUsd : null,
        chain: body.chain || "ehex",
        bpdExtra: Boolean(body.bpdExtra),
        applyPenalties: Boolean(body.applyPenalties),
        markDate: body.markDate || undefined,
      }));
    }
    if (method === "POST" && apiPath === "/api/scenarios") {
      return jsonResponse(runScenarios({
        amount: body.spendUsd != null ? undefined : (body.amount ?? 1_000_000),
        spendUsd: body.spendUsd != null ? body.spendUsd : null,
        chain: body.chain || "ehex",
        bpdExtra: Boolean(body.bpdExtra),
        applyPenalties: Boolean(body.applyPenalties),
        includePhex: Boolean(body.includePhex ?? body.phex),
      }));
    }
    if (method === "POST" && apiPath === "/api/sweep") {
      return jsonResponse(sweepBuyDates({
        amount: body.spendUsd != null ? undefined : (body.amount ?? 1_000_000),
        spendUsd: body.spendUsd != null ? body.spendUsd : null,
        stakeDays: body.endToday ? undefined : (body.stakeDays ?? 5555),
        endToday: Boolean(body.endToday),
        applyPenalties: Boolean(body.applyPenalties),
        chain: body.chain || "ehex",
        from: body.from || undefined,
        to: body.to || undefined,
        stepDays: body.stepDays ?? 30,
        bpdExtra: Boolean(body.bpdExtra),
        markDate: body.markDate || undefined,
      }));
    }
    if (method === "POST" && apiPath === "/api/matrix") {
      return jsonResponse(runAmountMatrix({
        buyDate: body.buyDate,
        amounts: body.amounts,
        lengths: body.lengths,
        chain: body.chain || "ehex",
        endToday: Boolean(body.endToday),
        stakeDays: body.stakeDays ?? 5555,
        bpdExtra: Boolean(body.bpdExtra),
        applyPenalties: Boolean(body.applyPenalties),
        markDate: body.markDate || undefined,
      }));
    }
    if (method === "POST" && apiPath === "/api/reply") {
      const onceJul = simulateOnce({
        amount: body.amount ?? 1_000_000,
        buyDate: body.buyDate || "2020-07-15",
        stakeDays: body.stakeDays ?? 5555,
        chain: body.chain || "ehex",
        endToday: Boolean(body.endToday),
        bpdExtra: Boolean(body.bpdExtra),
        applyPenalties: Boolean(body.applyPenalties),
      });
      const inflation = inflationPulse({ chain: body.chain || "ehex" });
      let firstGreen = null;
      try {
        firstGreen = sweepBuyDates({
          amount: body.amount ?? 1_000_000,
          stakeDays: 5555,
          chain: "ehex",
          stepDays: 30,
        }).firstGreenBuyDate;
      } catch {}
      return jsonResponse({
        text: buildAskerReply({ onceJul, inflation, firstGreen }),
        onceJul,
        inflation,
        firstGreen,
      });
    }
    return jsonResponse({ error: "unknown api" }, 404);
  } catch (e) {
    return jsonResponse({ error: String(e.message || e) }, 400);
  }
};

document.documentElement.dataset.pagesBoot = "1";
window.__HEX_SIM_READY__ = ready;
`,
);

console.log("Built docs/ for GitHub Pages (artifact only — not committed)");
