import { simulateOnce } from "./once.js";

export const HEADLINE_SCENARIOS = [
  { id: "jul2020-5555", label: "Jul 2020 · 5555d", buyDate: "2020-07-15", stakeDays: 5555 },
  { id: "jul2020-3650", label: "Jul 2020 · 3650d", buyDate: "2020-07-15", stakeDays: 3650 },
  { id: "bpd-5555", label: "BPD day · 5555d", buyDate: "2020-11-19", stakeDays: 5555 },
  { id: "end2020-5555", label: "End 2020 · 5555d", buyDate: "2020-12-31", stakeDays: 5555 },
  { id: "mid2021-5555", label: "Mid 2021 · 5555d", buyDate: "2021-06-30", stakeDays: 5555 },
  { id: "jan2023-5555", label: "Jan 2023 · 5555d", buyDate: "2023-01-01", stakeDays: 5555 },
  { id: "jan2024-5555", label: "Jan 2024 · 5555d", buyDate: "2024-01-01", stakeDays: 5555 },
  { id: "jan2025-5555", label: "Jan 2025 · 5555d", buyDate: "2025-01-01", stakeDays: 5555 },
  { id: "jan2026-3650", label: "Jan 2026 · 3650d", buyDate: "2026-01-01", stakeDays: 3650 },
];

export const PHEX_SCENARIOS = [
  { id: "phex-launch-5555", label: "pHEX ~launch · 5555d", buyDate: "2022-05-20", stakeDays: 5555, chain: "phex" },
  { id: "phex-2023-5555", label: "pHEX Jan 2023 · 5555d", buyDate: "2023-01-01", stakeDays: 5555, chain: "phex" },
  { id: "phex-2024-5555", label: "pHEX Jan 2024 · 5555d", buyDate: "2024-01-01", stakeDays: 5555, chain: "phex" },
  { id: "phex-2025-5555", label: "pHEX Jan 2025 · 5555d", buyDate: "2025-01-01", stakeDays: 5555, chain: "phex" },
];

export function runScenarios({
  amount = 1_000_000,
  spendUsd = null,
  chain = "ehex",
  bpdExtra = false,
  applyPenalties = false,
  includePhex = false,
} = {}) {
  const list =
    chain === "phex"
      ? PHEX_SCENARIOS.map((s) => ({ ...s }))
      : [
          ...HEADLINE_SCENARIOS.map((s) => ({ ...s, chain })),
          ...(includePhex ? PHEX_SCENARIOS : []),
        ];

  const results = [];
  for (const s of list) {
    try {
      const r = simulateOnce({
        amount: spendUsd != null ? undefined : amount,
        spendUsd: spendUsd != null ? spendUsd : undefined,
        buyDate: s.buyDate,
        stakeDays: s.stakeDays,
        chain: s.chain || chain,
        bpdExtra,
        applyPenalties,
      });
      results.push({ ...s, ok: true, result: r });
    } catch (e) {
      results.push({ ...s, ok: false, error: String(e.message || e) });
    }
  }
  return {
    amount: spendUsd != null ? null : amount,
    spendUsd,
    bpdExtra,
    applyPenalties,
    chain,
    results,
  };
}
