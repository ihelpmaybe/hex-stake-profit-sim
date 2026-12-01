/**
 * Build static GitHub Pages site under docs/.
 * Client-side sim + signed donate footer (no Node server).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DOCS = path.join(ROOT, "docs");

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

rmrf(DOCS);
mkdirp(DOCS);
mkdirp(path.join(DOCS, "lib"));
mkdirp(path.join(DOCS, "data"));

cpDir(path.join(ROOT, "data"), path.join(DOCS, "data"));
cpDir(path.join(ROOT, "src", "math"), path.join(DOCS, "lib", "math"));
cpDir(path.join(ROOT, "src", "sim"), path.join(DOCS, "lib", "sim"));
mkdirp(path.join(DOCS, "lib", "data"));
fs.copyFileSync(
  path.join(ROOT, "src", "data", "load-browser.js"),
  path.join(DOCS, "lib", "data", "load.js"),
);

fs.copyFileSync(path.join(ROOT, "ui", "styles.css"), path.join(DOCS, "styles.css"));
fs.copyFileSync(path.join(ROOT, "ui", "app.js"), path.join(DOCS, "app.js"));

const html = fs.readFileSync(path.join(ROOT, "ui", "index.html"), "utf8")
  .replace(
    "</main>",
    `        <footer id="donateFoot" class="donate-foot" aria-label="Donate">
          <div class="donate-title">Donate</div>
          <div class="donate-row">
            <span id="donateLabel" class="donate-label">Tip jar (PLS / PulseChain)</span>
            <code id="donateAddr" class="donate-addr">0x64fB…F64d</code>
            <button type="button" id="donateCopy" class="donate-copy">Copy</button>
          </div>
          <div id="donateMeta" class="donate-meta">Resolving signed tip jar…</div>
        </footer>
      </main>`,
  )
  .replace(
    '<script type="module" src="./app.js"></script>',
    `<script type="module" src="./api-shim.js"></script>
    <script type="module" src="./donate.js"></script>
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

async function handleApi(pathname, method, body) {
  await ready;
  if (method === "GET" && pathname === "/api/health") {
    return jsonResponse({
      ok: true,
      service: "hex-stake-profit-sim",
      version: "0.3.0-pages",
      mode: "github-pages",
    });
  }
  if (method === "GET" && pathname === "/api/version") {
    return jsonResponse({ name: "hex-stake-profit-sim", version: "0.3.0-pages" });
  }
  if (method === "GET" && pathname.startsWith("/api/inflation")) {
    const u = new URL(pathname + (pathname.includes("?") ? "" : ""), "http://local");
    // pathname alone — parse from full request in fetch patch
    return null;
  }
  return null;
}

const _fetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : input.url;
  const u = new URL(url, location.href);
  const apiIdx = u.pathname.lastIndexOf("/api/");
  if (apiIdx < 0) return _fetch(input, init);
  const apiPath = u.pathname.slice(apiIdx); // /api/...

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
console.info("hex-stake-profit-sim: Pages API shim ready (warming data…)");
ready.then(() => console.info("hex-stake-profit-sim: data warm")).catch((e) => console.error(e));
`,
);

fs.writeFileSync(
  path.join(DOCS, "donate.js"),
  `/** Hosted tip jar with Ed25519 backup signature — same seam as ihelpmaybe apps. */
const DONATE_JSON_URL = "https://ihelpmaybe.github.io/donate.json";
const DONATE_PUBKEY_SPKI_B64 =
  "MCowBQYDK2VwAyEAL0vlzfs/pP7qrgq3K61S1MisC0YCCSTJuiOrrVXlw2w=";
const FALLBACK = {
  label: "Tip jar (PLS / PulseChain)",
  address: "0x64fB4919D9336a059cbD5F4428E319d0F232F64d",
};
const ADDR_RE = /^0x[a-fA-F0-9]{40}$/;
const DATE_RE = /^\\d{4}-\\d{2}-\\d{2}$/;
const SEEN_KEY = "ihmb-donate-updated";

function b64ToU8(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function dateOk(updated) {
  if (!DATE_RE.test(updated)) return false;
  const t = Date.parse(updated + "T00:00:00Z");
  if (!Number.isFinite(t) || t > Date.now() + 2 * 86400000) return false;
  try {
    const prev = localStorage.getItem(SEEN_KEY);
    if (prev && updated < prev) return false;
  } catch {}
  return true;
}

async function verifyDonateSig(v, updated, address, label, sigB64) {
  if (!globalThis.crypto?.subtle) return false;
  try {
    const key = await crypto.subtle.importKey(
      "spki",
      b64ToU8(DONATE_PUBKEY_SPKI_B64),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const msg = new TextEncoder().encode(
      \`v\${v}\\n\${updated}\\n\${address.toLowerCase()}\\n\${label}\`,
    );
    return crypto.subtle.verify("Ed25519", key, b64ToU8(sigB64), msg);
  } catch {
    return false;
  }
}

async function resolveDonate(fallback = FALLBACK, timeoutMs = 2500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(DONATE_JSON_URL, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) return { ...fallback, source: "fallback" };
    const data = await res.json();
    const v = Number(data?.v ?? 0);
    const updated = String(data?.updated ?? "");
    const sig = String(data?.sig ?? "");
    const address = data?.pulse?.address || data?.address || "";
    const label = data?.pulse?.label || data?.label || fallback.label;
    if (v !== 1 || !sig || !ADDR_RE.test(address) || !dateOk(updated)) {
      return { ...fallback, source: "fallback" };
    }
    if (!(await verifyDonateSig(v, updated, address, label, sig))) {
      return { ...fallback, source: "fallback" };
    }
    try {
      const prev = localStorage.getItem(SEEN_KEY);
      if (!prev || updated > prev) localStorage.setItem(SEEN_KEY, updated);
    } catch {}
    return { label, address, source: "remote" };
  } catch {
    return { ...fallback, source: "fallback" };
  } finally {
    clearTimeout(timer);
  }
}

function shortAddr(a) {
  if (!a || a.length < 12) return a || "";
  return a.slice(0, 6) + "…" + a.slice(-4);
}

function paint(tip) {
  const label = document.getElementById("donateLabel");
  const addr = document.getElementById("donateAddr");
  const meta = document.getElementById("donateMeta");
  const btn = document.getElementById("donateCopy");
  if (!label || !addr) return;
  label.textContent = tip.label;
  addr.textContent = shortAddr(tip.address);
  addr.title = tip.address;
  if (meta) {
    meta.textContent =
      tip.source === "remote"
        ? "Live donate.json · Ed25519 signature verified"
        : "Bunker fallback · signature check failed or offline";
  }
  if (btn) {
    btn.onclick = async () => {
      await navigator.clipboard.writeText(tip.address);
      btn.textContent = "Copied";
      setTimeout(() => (btn.textContent = "Copy"), 1600);
    };
  }
}

paint({ ...FALLBACK, source: "fallback" });
resolveDonate(FALLBACK).then(paint);
`,
);

// Append donate CSS to styles
const cssExtra = `
.donate-foot {
  margin-top: 1.25rem;
  padding: 0.85rem 1rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--panel);
}
.donate-title {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}
.donate-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  margin-top: 0.4rem;
}
.donate-label { font-size: 0.85rem; color: var(--ink); }
.donate-addr {
  font-family: var(--mono);
  font-size: 0.82rem;
  color: var(--accent);
}
.donate-copy {
  background: var(--panel-2);
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 0.35rem 0.55rem;
  cursor: pointer;
  font: inherit;
  font-size: 0.78rem;
}
.donate-meta {
  margin-top: 0.35rem;
  font-size: 0.7rem;
  color: var(--faint);
}
`;
fs.appendFileSync(path.join(DOCS, "styles.css"), cssExtra);

console.log("Built docs/ for GitHub Pages");
console.log("  Open locally: npx serve docs");
console.log("  Or: https://ihelpmaybe.github.io/hex-stake-profit-sim/");
