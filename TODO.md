# HEX / pHEX stake profitability simulator — status

**v0.3 usable.** Public: https://github.com/ihelpmaybe/hex-stake-profit-sim  
Live: https://ihelpmaybe.github.io/hex-stake-profit-sim/

## Done

- CLI: once / scenarios / sweep / buy-cases
- UI: npm start → local server; Pages via Actions
- LPB/BPB, fulldata accrual, eHEX + pHEX
- spendUsd, end-today auto length, chart buy-cases
- Optional BPD extra, early/late penalties, accrue-to-maturity
- BTC P&L on eHEX (HEX-USD / HEX-BTC)
- Fixtures + smoke
- Face modularized under `ui/lib/` (hell peel 2026-12-05)

## Parked (not blocking)

- Desk tab wire-in
- Data refresh automation
- Promote BPD-extra default (needs primary cite)

## Run

```bash
npm start
npm test
```
