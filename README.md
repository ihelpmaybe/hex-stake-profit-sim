# HEX / pHEX stake profitability simulator

Private planning + build board for a **historical buy → stake → USD P&L** tool.

## Question this answers

> Would 1,000,000 HEX bought on date *D*, placed into a stake of length *N*, be profitable today (or at maturity) given daily payouts and price — for eHEX and pHEX? From which buy-dates is that bag underwater?

## Status

**Planning / backlog only.** Implementation tracked in [`TODO.md`](./TODO.md).

## Non-goals (v0)

- Not a live wallet stake dashboard
- Not mHEX / MoneyDesk
- Not advice — counterfactual math + mark-to-market

## Stack intent (wrap first)

Reuse existing daily price JSON + HEXDailyStats-style fulldata + classic LPB/BPB share math. Thin CLI first; UI later if needed.
