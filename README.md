# HEX / pHEX stake profitability simulator

Private tool: **buy date → stake → USD P&L** (not a live wallet dashboard).

## Quick start

```bash
node src/cli.js scenarios
node src/cli.js once --amount 1000000 --buy 2020-07-15 --days 5555
node src/cli.js sweep --amount 1000000 --days 5555 --step 30
node src/cli.js scenarios --phex
npm test
```

## What “profitable” means

USD mark-to-market of the staked end HEX vs what you paid — **not** “more HEX than principal.”

## Flags

| Flag | Meaning |
|------|---------|
| `--chain ehex\|phex` | Ethereum HEX vs Pulse HEX |
| `--bpd-extra` | Add lunagray-style BPD credit (~3643 HEX/T on day 356). Default **off** — fulldata day 352 has no such spike. |
| `--json` / `--md` | Output shape |

## Data

Vendored under `data/` — see `data/MANIFEST.json`.

## Status

v0.1 — CLI `once` / `scenarios` / `sweep` + LPB/BPB + fixtures. Penalties still later. Board: `TODO.md`.
