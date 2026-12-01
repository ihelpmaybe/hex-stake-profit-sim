# HEX / pHEX stake profitability simulator

Buy date → stake → **USD P&L vs cost** (optional BTC P&L, penalties, end-today).

## UI

```bash
npm start
# http://127.0.0.1:8787/
```

## CLI

```bash
node src/cli.js once --amount 1000000 --buy 2020-07-15 --days 5555
node src/cli.js once --spend-usd 1000 --buy 2020-11-19 --end-today
node src/cli.js once --buy 2020-07-15 --days 5555 --penalties --end-at maturity
node src/cli.js buy-cases
node src/cli.js scenarios --phex
node src/cli.js sweep --amount 1000000 --days 5555 --step 30
npm test
```

## Notes

- Profitable = USD mark vs purchase cost, not "more HEX."
- `--bpd-extra` is optional (fulldata day 352 has no ~3643 spike).
- Apr→May 2020 HEX-USD jump in OHLC is a real series spike.
- Not financial advice.
