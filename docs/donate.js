/** Hosted tip jar with Ed25519 backup signature — same seam as ihelpmaybe apps. */
const DONATE_JSON_URL = "https://ihelpmaybe.github.io/donate.json";
const DONATE_PUBKEY_SPKI_B64 =
  "MCowBQYDK2VwAyEAL0vlzfs/pP7qrgq3K61S1MisC0YCCSTJuiOrrVXlw2w=";
const FALLBACK = {
  label: "Tip jar (PLS / PulseChain)",
  address: "0x64fB4919D9336a059cbD5F4428E319d0F232F64d",
};
const ADDR_RE = /^0x[a-fA-F0-9]{40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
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
      `v${v}\n${updated}\n${address.toLowerCase()}\n${label}`,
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
