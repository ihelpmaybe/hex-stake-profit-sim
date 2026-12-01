import { warmBrowserData } from "./lib/data/load.js";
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
