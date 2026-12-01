# HEX / pHEX stake profitability simulator — massive TODO

Last updated: 2026-12-01  
Owner: ihelpmaybe  
Goal: Answer “bought X HEX/pHEX on date D, staked N days — profitable in USD vs cost, and where does 1M tip into a loss?”

Legend: `[ ]` open · `[~]` in progress · `[x]` done · `[!]` blocked · `[?]` decide

---

## 0. Job shape (lock before code)

- [ ] Write one-sentence product definition (buy date → stake → USD P&L; not live wallet UI)
- [ ] Lock v0 inputs: `amount`, `buyDate`, `stakeDays`, `chain` (`eHEX` | `pHEX`), `priceAsOf` (default today)
- [ ] Lock v0 outputs: cost USD, entry price, T-shares, accrued HEX, end HEX (accrued or matured), mark USD, P&L $, P&L %, break-even USD/HEX, days served, notes/caveats
- [ ] Lock “profitable” definition: **USD mark-to-market vs purchase cost** (not “more HEX than principal”)
- [ ] Document secondary views: HEX-denominated gain, BTC-denominated gain (optional phase)
- [ ] Explicitly reject wrong jobs: live stake scrubber, mHEX end-stake, yield doctrine essays
- [ ] Decide delivery form for v0: CLI table / Markdown report / JSON (prefer CLI + Markdown)
- [ ] Decide whether UI desk panel is in-scope for v1 or parked

---

## 1. Research & provenance

### 1.1 Protocol facts

- [ ] Confirm HEX day-0 calendar mapping (day 1 ≈ 2019-12-04 / launch window)
- [ ] Confirm `BIG_PAY_DAY` contract day (**352**) vs any dashboard that uses 356
- [ ] Document LPB / BPB / shareRate / hearts scale from canonical math (hex-com `hex-math.js` or ABI)
- [ ] Document early-end / late-end penalty rules for “end early” scenarios
- [ ] Document what happens if stake is still open (accrued only; not claimable theater)
- [ ] Note share-rate units in fulldata (`tshareRateHEX`) vs on-chain `shareRate`
- [ ] Collect 2–3 independent references for BPD payout-per-T-share magnitude; mark claim grade
- [ ] List known gotchas (good accounting vs lobby myths)

### 1.2 Price history

- [ ] Inventory eHEX USD daily series on disk (OHLC JSON path, start/end, source)
- [ ] Inventory HEX-BTC / HEX-ETH daily if needed for dual-denom reports
- [ ] Inventory pHEX / Pulse HEX USD daily (DexScreener, DefiLlama, fulldata UV fields, other)
- [ ] Decide primary eHEX USD source + fallback source
- [ ] Decide primary pHEX USD source + fallback; document fork-day gap before Pulse
- [ ] Verify sample closes: Jul 2020, BPD ~Nov 2020, end-2020, mid-2021, Jan 2023–2026, latest
- [ ] Document timezone / bar alignment (UTC midnight vs HEX day boundary)
- [ ] Add BTC-USD daily since 2019-12-02 (user ask) — CoinGecko / existing helpers; store locally

### 1.3 Daily protocol stats

- [ ] Inventory `fulldataethereum.json` fields used: `currentDay`, `payoutPerTshareHEX`, `tshareRateHEX`, prices
- [ ] Inventory `fulldatapulsechain.json` (or equivalent) for pHEX
- [ ] Check newest rows for sparse/missing `tshareRateHEX` / price; plan backfill or RPC snap
- [ ] Build day→row index; detect gaps / duplicate days
- [ ] Compare fulldata day count vs expected HEX day from calendar
- [ ] Optional: live `hex_global_state` MCP as “today” cross-check only (not historical)

### 1.4 Prior art in vault / OSS

- [ ] Note wrap targets: hex-com share math, HEX-watch accrued decode, lunagray cumulative interest, HEXDailyStats
- [ ] Confirm HSA / pulse-hex-stake-analyzer **not** required for v0
- [ ] SHORTLIST 3–5 calculators (name · license · wrap|fork|study) before inventing UI
- [ ] Record WRAP-OR-INVENT decision in this repo

---

## 2. Product scenarios (what the simulator must answer)

### 2.1 Headline scenarios (1,000,000 HEX)

- [ ] July 2020 buy → max-length stake (5555) → mark today
- [ ] July 2020 buy → 3650-day stake → mark today
- [ ] July 2020 buy → stake that **includes** BPD → mark today
- [ ] BPD-day / immediate post-BPD buy → 5555 → mark today
- [ ] End-2020 buy → 5555 / 3650 → mark today
- [ ] Mid-2021 ATH-ish buy → 5555 → mark today
- [ ] Jan 2023 / 2024 / 2025 / 2026 buys → same stake lengths
- [ ] Unstaked liquid bag vs staked bag side-by-side for each buy date
- [ ] Break-even **entry date** sweep: first date where 1M HEX staked N days is USD-green at today’s price
- [ ] Break-even **spot price** for each scenario (what HEXUSD flips P&L to zero)

### 2.2 Sensitivity matrix

- [ ] Amounts: 10k / 100k / 1M / 10M HEX (size bonus BPB matters)
- [ ] Lengths: 1 / 90 / 365 / 1820 / 3650 / 5555 days
- [ ] Buy-date grid: weekly or monthly from launch → today (batch job)
- [ ] Mark-to-market dates: today, stake end (if past), custom
- [ ] With vs without LPB/BPB (sanity: bonuses should not be optional in prod; keep flag for debug)
- [ ] With vs without BPD credit (when stake spans BPD)
- [ ] eHEX vs pHEX parallel tables

### 2.3 Penalty / realism scenarios

- [ ] Full term held to maturity (if end day ≤ today)
- [ ] Still locked (accrued only)
- [ ] Early end after K% of term (penalty model)
- [ ] Late end N days after maturity (penalty model)
- [ ] “Bought and never staked” baseline

### 2.4 Narrative answers (chat / reply pack)

- [ ] One paragraph: July 2020 1M — profitable or not at current spot (USD)
- [ ] One paragraph: end-2020 / post-BPD
- [ ] One paragraph: from roughly when is 1M underwater even if max-staked
- [ ] One paragraph: pHEX differences (fork price path, not same as eHEX)
- [ ] Disclaimer block (not advice; data caveats; claim grades)

---

## 3. Data pipeline

### 3.1 Local data layout

- [ ] Create `data/` with README of sources + licenses + fetch dates
- [ ] Vendor or symlink eHEX USD daily (do not invent prices)
- [ ] Vendor or symlink eHEX fulldata daily stats
- [ ] Vendor or symlink pHEX fulldata / price series
- [ ] Vendor BTC-USD daily from 2019-12-02
- [ ] Add `data/MANIFEST.json` (path, sha256, row count, min/max date, source URL)
- [ ] `.gitignore` large regenerable dumps if policy prefers fetch-on-build (decide)

### 3.2 Fetch / refresh scripts

- [ ] Script: refresh eHEX USD daily
- [ ] Script: refresh protocol fulldata (ETH + Pulse)
- [ ] Script: refresh BTC-USD daily
- [ ] Script: refresh pHEX USD
- [ ] Dry-run mode + fail loud on schema drift
- [ ] Pin exact dependency versions if Node scripts use npm (no `^`)

### 3.3 Normalization

- [ ] Normalize to common row: `{ day, dateUTC, priceUsd, tshareRateHex, payoutPerTshareHex, ... }`
- [ ] Join price bars to HEX days (document join rule)
- [ ] Handle missing price: nearest prior close vs skip vs error (choose + document)
- [ ] Handle missing payout day: error in sum with count of gaps
- [ ] Unit tests on join for known dates (Jul 15 2020, BPD, Dec 31 2020)

---

## 4. Core math engine

### 4.1 Share mint (entry)

- [ ] Port / wrap `bonusHearts` + `sharesFor` (LPB/BPB) — do not re-derive from vibes
- [ ] Convert HEX → hearts correctly (`1 HEX = 1e8 hearts`)
- [ ] Resolve historical `shareRate` at entry day from fulldata (convert units if needed)
- [ ] Validate share estimate vs known example stakes (2–3 fixtures)
- [ ] Document approximation error band if fulldata rate ≠ exact on-chain that minute

### 4.2 Accrued payout

- [ ] Sum `payoutPerTshareHEX` from `startDay` through `endDayInclusive` (served days)
- [ ] Cap `endDay` at min(maturity, todayDay, dataMaxDay)
- [ ] Accrued HEX = T-shares × cumulative payoutPerTshare (+ BPD term if applicable)
- [ ] End HEX (no penalty) = principal + accrued
- [ ] Fixture: compare cumulative series vs lunagray / HEX-watch decode on one known window

### 4.3 Big Pay Day

- [ ] Implement BPD eligibility: stake active across day 352 (rules exact)
- [ ] Source BPD HEX-per-T-share number from primary evidence; store as constant with citation
- [ ] Add/subtract correctly once (no double count if already in daily series)
- [ ] Verify daily series does / doesn’t already embed BPD bump
- [ ] Test: pre-BPD start vs post-BPD start

### 4.4 Penalties (phase 1b)

- [ ] Early end penalty HEX from protocol rules
- [ ] Late end penalty HEX
- [ ] Net end HEX after penalties
- [ ] Flag scenarios that assume “perfect exit” vs penalized exit

### 4.5 USD / P&L

- [ ] Cost = amount × entryUsd
- [ ] Mark = endHex × markUsd (or liquid amount × markUsd for unstaked path)
- [ ] P&L $ / % 
- [ ] Break-even mark price = cost / endHex
- [ ] Optional: break-even entry price given fixed mark
- [ ] Optional: BTC P&L using BTCUSD series

### 4.6 pHEX path

- [ ] Separate chain config (Pulse day index, fulldata, price)
- [ ] Document “buy before Pulse launch” = N/A for pHEX (or map to claim/bridge story — decide out of scope)
- [ ] Mirror all eHEX outputs for pHEX where data exists
- [ ] Note PLS gas / market differences are out of scope for v0 P&L

---

## 5. CLI / API surface

### 5.1 Single-run CLI

- [ ] `sim once --amount 1000000 --buy 2020-07-15 --days 5555 --chain ehex`
- [ ] Flags: `--mark 2026-12-01`, `--json`, `--md`, `--unstaked-also`
- [ ] Exit non-zero on bad date / missing data
- [ ] Human summary line + full table

### 5.2 Batch / sweep CLI

- [ ] `sim sweep --amount 1000000 --days 5555 --from 2019-12-04 --to 2026-12-01 --step 7d`
- [ ] Emit CSV + Markdown
- [ ] Find first green buy-date at current mark
- [ ] Find worst / best P&L in window
- [ ] Progress for long sweeps

### 5.3 Scenario pack

- [ ] `sim scenarios` runs curated 1M HEX headline set
- [ ] Writes `out/scenarios-YYYYMMDD.md` + `.json`
- [ ] Copy-paste “reply to user” section at bottom

### 5.4 Library API (thin)

- [ ] Export `simulateStake(input) → result` for later desk panel
- [ ] No framework; plain Node/TS module
- [ ] Types for input/output

---

## 6. Validation & eval harness

- [ ] Golden fixtures JSON (inputs → expected ranges)
- [ ] Fixture: July 2020 rough ballpark already observed (~2× HEX accrued, still USD-down at ~$0.00041)
- [ ] Fixture: liquid bag P&L = amount × (mark − entry)
- [ ] Fixture: longer stake → more T-shares than shorter (LPB), all else equal
- [ ] Fixture: larger principal → BPB effect vs tiny stake
- [ ] Fixture: post-BPD start gets no BPD bonus
- [ ] Cross-check one live historical stake from a public address (optional; claim grade)
- [ ] Property tests: endHex ≥ principal when no penalties and payouts ≥ 0
- [ ] Regression: re-run scenarios after data refresh; diff tolerance

---

## 7. Reporting & UX copy

- [ ] Markdown report template (inputs, assumptions, table, caveats)
- [ ] Plain-English verdict sentence generator (“USD underwater / green”)
- [ ] Caveat footer always on: data join, BPD citation, penalties omitted/included
- [ ] Chart optional later: P&L vs buy-date curve (CLI spark / Canvas — decide)
- [ ] No white-screen browser verify required for v0

---

## 8. UI (parked unless promoted)

- [ ] Decide: skip UI until CLI trusted
- [ ] If promoted: desk panel inputs (amount, date, days, chain) + result strip
- [ ] Widescreen: results as dense table/grid, not one tall card stack
- [ ] Dark-first shell if any web surface
- [ ] Do not invent wallet connect for this tool

---

## 9. Ops / repo hygiene

- [ ] Private GitHub repo created and pushed
- [ ] README status accurate
- [ ] LICENSE / proprietary notice (private; no public redistribute of scraped dumps if restricted)
- [ ] Exact versions in package.json if/when added
- [ ] No secrets in repo (RPC keys, tokens)
- [ ] CI optional: `node test` on fixtures
- [ ] Tag `v0.1.0` when scenario pack matches fixtures
- [ ] Changelog

---

## 10. Phased delivery board

### Phase A — One-shot answers (target: ≤1 hour)

- [ ] Load eHEX price + fulldata
- [ ] Crude shares (rate only) + accrued sum for curated dates
- [ ] Print July / BPD / end-2020 / mid-2021 table for 1M
- [ ] Draft plain-English reply for the asker

### Phase B — Honest math CLI (target: 2–4 hours)

- [ ] LPB/BPB wrap
- [ ] BPD verified once
- [ ] `sim once` + `sim scenarios`
- [ ] Fixtures for liquid + staked July 2020
- [ ] Manifest for data files

### Phase C — Sweeps + pHEX (target: +half day)

- [ ] Buy-date sweep → first green date
- [ ] pHEX parallel path
- [ ] BTC-USD series + optional BTC P&L column
- [ ] CSV outs

### Phase D — Penalties + polish (target: +half day)

- [ ] Early/late end modes
- [ ] Eval harness + CI
- [ ] Reply pack + disclaimer
- [ ] v0.1 tag

### Phase E — Optional UI (only if asked)

- [ ] Desk panel wire-up
- [ ] Dense results grid

---

## 11. Open decisions (`[?]`)

- [?] Primary eHEX USD feed when OHLC and fulldata UV disagree
- [?] Is BPD already inside `payoutPerTshareHEX` on day 352 in fulldata?
- [?] pHEX “day” alignment vs eHEX day numbers
- [?] Store large JSON in git vs fetch script + Manifest only
- [?] TypeScript vs plain Node for v0
- [?] Include unclaimed/end-stake interest nuances beyond daily payout sum?
- [?] Should “profitable” also offer a “vs holding BTC from same USD” column in v0?

---

## 12. Risks & downsider

- [ ] Wrong BPD handling → early buyers mis-ranked (high)
- [ ] Share-rate unit mismatch → T-shares off by 1eN (critical)
- [ ] Price join on wrong day → cost basis lies (high)
- [ ] Sparse recent fulldata fields → silent under-accrual (medium)
- [ ] Users read HEX-up as USD-up (product copy risk)
- [ ] pHEX thin liquidity / bad prints → garbage P&L (medium)
- [ ] Scope creep into live portfolio app (process risk)

---

## 13. Done definition

v0 is done when:

1. `sim scenarios` reproduces curated 1M eHEX table with LPB/BPB + documented BPD rule  
2. Liquid vs staked columns both present  
3. Break-even mark price and at least one buy-date sweep exist  
4. Fixtures pass  
5. Plain-English reply pack can be generated without hand-waving  
6. pHEX either works for post-launch buys **or** is explicitly “not in v0” with a tracked Phase C item  

---

## 14. Immediate next actions (do in order)

1. [ ] Resolve `[?]` BPD-in-daily-series vs separate credit (30–60 min research)  
2. [ ] Phase A one-shot table with caveats  
3. [ ] Wire LPB/BPB + `sim once`  
4. [ ] Scenario pack + fixtures  
5. [ ] Sweep + first-green buy date  
6. [ ] pHEX path  
7. [ ] Penalties only after A–C trusted  

---

## Appendix A — Suggested repo tree (when coding starts)

```
hex-stake-profit-sim/
  README.md
  TODO.md
  package.json          # exact versions
  src/
    math/shares.js      # wrap LPB/BPB
    math/accrual.js
    math/bpd.js
    math/penalties.js
    data/load.js
    data/join.js
    sim/once.js
    sim/sweep.js
    sim/scenarios.js
    report/markdown.js
    cli.js
  data/
    MANIFEST.json
    ...
  test/
    fixtures/
    *.test.js
  out/                  # gitignored generated reports
```

## Appendix B — Example CLI dreams

```bash
node src/cli.js scenarios --amount 1000000 --chain ehex
node src/cli.js once --amount 1000000 --buy 2020-07-15 --days 5555 --chain ehex --md
node src/cli.js sweep --amount 1000000 --days 5555 --step 30d --chain ehex --csv out/sweep.csv
node src/cli.js once --amount 1000000 --buy 2022-06-01 --days 3650 --chain phex
```

## Appendix C — Asker’s questions → backlog map

| Asker said | Backlog |
|---|---|
| Daily $ value since Dec 2 2019 (BTC) | §1.2 BTC-USD series; optional BTC P&L column |
| Simulator: HEX purchase into stake profitable vs daily payouts + current price | Whole repo; Phase A–D |
| Complex calc on 1,000,000 HEX; end stake for current day each run | `sim once` / `sim scenarios`; accrued-to-today |
| Would 1M July 2020 be profitable? | Scenario pack + reply pack |
| End 2020 / after BPD? | Same |
| From what point is 1M at a loss? | Buy-date sweep / first-green |
| And about pHEX? | Phase C pHEX path |

---

_End of board. Check items off in PRs; don’t pretend Phase E is required for answering the asker._
