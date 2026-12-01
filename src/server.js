#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { simulateOnce } from "./sim/once.js";
import { runScenarios } from "./sim/scenarios.js";
import { sweepBuyDates } from "./sim/sweep.js";
import { runBuyCases } from "./sim/buyCases.js";
import { inflationPulse } from "./sim/inflation.js";
import { runAmountMatrix, buildAskerReply } from "./sim/matrix.js";
import { loadFulldata } from "./data/load.js";

const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const UI = path.join(ROOT, "ui");
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  const buf = typeof body === "string" ? Buffer.from(body) : Buffer.from(JSON.stringify(body));
  res.writeHead(status, {
    "Content-Type": type,
    "Content-Length": buf.length,
    "Cache-Control": "no-store",
  });
  res.end(buf);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8") || "{}";
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(new URL(req.url, "http://local").pathname);
  if (urlPath === "/") urlPath = "/index.html";
  const file = path.normalize(path.join(UI, urlPath));
  if (!file.startsWith(UI)) {
    send(res, 403, { error: "forbidden" });
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    send(res, 404, { error: "not found" });
    return;
  }
  const ext = path.extname(file);
  send(res, 200, fs.readFileSync(file, "utf8"), MIME[ext] || "application/octet-stream");
}

async function handleApi(req, res, pathname) {
  try {
    if (req.method === "GET" && pathname === "/api/health") {
      let ehexMax = null;
      let phexMax = null;
      try {
        ehexMax = loadFulldata("ehex").maxDay;
        phexMax = loadFulldata("phex").maxDay;
      } catch {
        /* ignore */
      }
      send(res, 200, {
        ok: true,
        service: "hex-stake-profit-sim",
        version: pkg.version,
        port: PORT,
        data: { ehexMaxDay: ehexMax, phexMaxDay: phexMax },
      });
      return;
    }

    if (req.method === "GET" && pathname === "/api/version") {
      send(res, 200, { name: pkg.name, version: pkg.version });
      return;
    }

    if (req.method === "GET" && pathname === "/api/inflation") {
      const u = new URL(req.url || "/", "http://local");
      const chain = u.searchParams.get("chain") === "phex" ? "phex" : "ehex";
      const both = u.searchParams.get("both") === "1";
      if (both) {
        send(res, 200, {
          ehex: inflationPulse({ chain: "ehex" }),
          phex: inflationPulse({ chain: "phex" }),
        });
        return;
      }
      send(res, 200, inflationPulse({ chain }));
      return;
    }

    if (req.method === "POST" && pathname === "/api/once") {
      const body = await readJson(req);
      const result = simulateOnce({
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
      });
      send(res, 200, result);
      return;
    }

    if (req.method === "POST" && pathname === "/api/buy-cases") {
      const body = await readJson(req);
      const pack = runBuyCases({
        amount: body.spendUsd != null ? undefined : (body.amount ?? 1_000_000),
        spendUsd: body.spendUsd != null ? body.spendUsd : null,
        chain: body.chain || "ehex",
        bpdExtra: Boolean(body.bpdExtra),
        applyPenalties: Boolean(body.applyPenalties),
        markDate: body.markDate || undefined,
      });
      send(res, 200, pack);
      return;
    }

    if (req.method === "POST" && pathname === "/api/scenarios") {
      const body = await readJson(req);
      const pack = runScenarios({
        amount: body.spendUsd != null ? undefined : (body.amount ?? 1_000_000),
        spendUsd: body.spendUsd != null ? body.spendUsd : null,
        chain: body.chain || "ehex",
        bpdExtra: Boolean(body.bpdExtra),
        applyPenalties: Boolean(body.applyPenalties),
        includePhex: Boolean(body.includePhex ?? body.phex),
      });
      send(res, 200, pack);
      return;
    }

    if (req.method === "POST" && pathname === "/api/sweep") {
      const body = await readJson(req);
      const sw = sweepBuyDates({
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
      });
      send(res, 200, sw);
      return;
    }

    if (req.method === "POST" && pathname === "/api/matrix") {
      const body = await readJson(req);
      const pack = runAmountMatrix({
        buyDate: body.buyDate,
        amounts: body.amounts,
        lengths: body.lengths,
        chain: body.chain || "ehex",
        endToday: Boolean(body.endToday),
        stakeDays: body.stakeDays ?? 5555,
        bpdExtra: Boolean(body.bpdExtra),
        applyPenalties: Boolean(body.applyPenalties),
        markDate: body.markDate || undefined,
      });
      send(res, 200, pack);
      return;
    }

    if (req.method === "POST" && pathname === "/api/reply") {
      const body = await readJson(req);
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
        const sw = sweepBuyDates({
          amount: body.amount ?? 1_000_000,
          stakeDays: 5555,
          chain: "ehex",
          stepDays: 30,
        });
        firstGreen = sw.firstGreenBuyDate;
      } catch {
        /* ignore */
      }
      const text = buildAskerReply({ onceJul, inflation, firstGreen });
      send(res, 200, { text, onceJul, inflation, firstGreen });
      return;
    }

    send(res, 404, { error: "unknown api" });
  } catch (e) {
    send(res, 400, { error: String(e.message || e) });
  }
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url || "/", "http://local").pathname;
  if (pathname.startsWith("/api/")) {
    await handleApi(req, res, pathname);
    return;
  }
  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }
  send(res, 405, { error: "method not allowed" });
});

server.listen(PORT, HOST, () => {
  console.log(`hex-stake-profit-sim UI  http://${HOST}:${PORT}/`);
  console.log(`API health               http://${HOST}:${PORT}/api/health`);
});
