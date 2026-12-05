# HEX / pHEX stake profitability simulator

**https://ihelpmaybe.github.io/hex-stake-profit-sim/**

Buy date → stake → **USD P&L vs cost** · inflation pulse · amount matrix · asker reply.

## Live UI

GitHub Actions builds `docs/` from `ui/` + `data/` + `src/` on every push. Do not commit `docs/`.

`data/fulldata*.json` stay gitignored; `npm run build:pages` (and CI) fetch them from the hexstats Worker mirrors when missing so the live sim can warm.

```powershell
.\start-ui.ps1
# or: npm start
# open the printed http://127.0.0.1:PORT/
```

Local Pages preview:

```bash
npm run build:pages
npx --yes serve docs
```

## CLI

```bash
npm test
npm run smoke
node src/cli.js inflation
node src/cli.js matrix --buy 2020-07-15 --end-today
node src/cli.js reply
node src/cli.js once --amount 1000000 --buy 2020-07-15 --days 5555
```

## Notes

- `NEXT-100.md` — backlog
- `TODO.md` — short status
- MIT license

Not financial advice.
