# HEX / pHEX stake profitability simulator

Buy date → stake → **USD P&L vs cost** · inflation pulse · amount matrix · asker reply.

## UI

```powershell
.\start-ui.ps1
# or: npm start
# open the printed http://127.0.0.1:PORT/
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

## Docs

- `NEXT-100.md` — next hundred backlog (many already checked in v0.3)
- `TODO.md` — short status

Not financial advice.
