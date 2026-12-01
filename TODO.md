# HEX / pHEX stake profitability simulator — TODO

Last updated: 2026-12-01  
Legend: `[ ]` open · `[x]` done · `[?]` decide

---

## Shipped (v0.1)

- [x] Product definition: buy date → stake → USD P&L (not live wallet UI)
- [x] CLI `once` / `scenarios` / `sweep`
- [x] LPB/BPB share mint wrap
- [x] Fulldata accrual sum (eHEX + pHEX)
- [x] eHEX USD OHLC marks; pHEX pricePulseX/UV
- [x] Optional `--bpd-extra` (lunagray 356/3643); default off
- [x] Headline 1M scenarios + plain-English block
- [x] Buy-date sweep → first green
- [x] Vendor data + MANIFEST
- [x] Fixtures (`npm test`)
- [x] Private GitHub repo

### Headline result (2026-12-01 mark, BPD extra OFF)

- Jul 2020 1M @ 5555d: ~$3.5k cost → ~$1.8k staked mark → **USD down** (~4.4M HEX end)
- End 2020 / mid 2021: deeper underwater
- Sweep (~30d step, 5555d): first green ~**2020-01-03**; last green in early window ~**2020-04-02**; May 2020+ red at current spot
- pHEX launch-era buys: deep USD down at ~$0.00098 mark

---

## Still open

### Math / realism

- [ ] Confirm whether any BPD amount belongs outside fulldata (cite primary); keep `--bpd-extra` gated
- [ ] Early-end / late-end penalties
- [ ] Share-rate unit cross-check vs on-chain `shareRate` for 1–2 known stakes
- [ ] Join rule stress: OHLC vs fulldata UV disagreement

### Data

- [ ] BTC-USD daily since 2019-12-02 + optional BTC P&L column
- [ ] Refresh scripts for fulldata / OHLC
- [ ] Data sha256 in MANIFEST after refresh

### Product

- [ ] Finer sweep (7d) around loss threshold Apr–May 2020 (price jump looks sharp — verify bar quality)
- [ ] Amount sensitivity matrix (10k / 100k / 10M) for BPB
- [ ] Mark-at-maturity mode when end day ≤ today
- [ ] Desk panel UI (parked)

### Decisions

- [?] Store regenerable JSON in git long-term vs fetch-on-build
- [?] Promote `--bpd-extra` default if primary evidence supports it

---

## Commands

```bash
node src/cli.js scenarios --phex
node src/cli.js once --amount 1000000 --buy 2020-07-15 --days 5555
node src/cli.js sweep --amount 1000000 --days 5555 --step 30
npm test
```
