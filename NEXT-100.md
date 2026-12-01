# Next 100 — HEX / pHEX stake P&L sim

Living backlog. Ship in small batches; check off in PRs. (Generated 2026-12-01.)

## A · Face / UX (1–20)

1. [x] Persist controls in localStorage
2. [x] Mark-as-of date picker
3. [x] Export last result JSON
4. [x] Export last result CSV
5. [x] Copy plain-English verdict to clipboard
6. [x] Amount matrix (10k / 100k / 1M / 10M) one click
7. [x] Sweep step control (7 / 14 / 30 / 90)
8. [x] Enter key runs “one buy”
9. [ ] Disable conflicting controls with tooltips
10. [ ] Loading skeleton on inflation strip
11. [x] Sort scenario cards green-first
12. [ ] Filter results: green only / down only
13. [ ] Compact vs comfortable density toggle
14. [ ] Remember last run kind (buy-cases/once/…)
15. [x] “Reset defaults” button
16. [x] Show data max day / freshness in footer
17. [ ] Hotkey `?` opens cheat sheet
18. [ ] Focus trap none — keep desk-friendly
19. [ ] Mobile stack already — polish touch targets
20. [ ] Print stylesheet (dark, no chrome waste)

## B · Inflation / protocol pulse (21–35)

21. [x] Inflation pulse headline + sparkline
22. [x] Dual eHEX+pHEX inflation compare strip
23. [ ] Rolling 30d payout/T chart (not only monthly)
24. [ ] Share-rate growth sparkline
25. [ ] Staked% / total T-shares context chips
26. [ ] “Days since payout/T halved” metric
27. [ ] Inflation regime tags (hot / normal / dead)
28. [ ] Annotate BPD on sparkline
29. [ ] Annotate Pulse launch on pHEX spark
30. [ ] Download inflation CSV
31. [x] CLI `inflation` command
32. [ ] Outlier APY day inspector
33. [ ] Implied APY vs listed APY delta
34. [ ] Payout/T vs price scatter (lazy)
35. [ ] Alert threshold: APY &lt; X%

## C · Math / honesty (36–55)

36. [x] LPB/BPB
37. [x] Optional BPD extra
38. [x] Early/late penalties
39. [ ] Good-accounting vs lobby toggle label
40. [ ] On-chain shareRate cross-check fixtures
41. [ ] End-stake interest vs daily sum delta note
42. [ ] Partial-day stake edge cases
43. [ ] Stake start = buy+1 earning rule doc
44. [ ] Penalty preview before run
45. [ ] Net APY after penalties
46. [ ] Ladder: multiple overlapping stakes
47. [ ] Restake loop simulator (advanced)
48. [ ] HEX→USD gas friction optional
49. [ ] Slippage on entry buy optional
50. [ ] Claim window / big pay day primary cite
51. [ ] Hearts bigint path end-to-end (no float)
52. [ ] Fuzz stakeDays 1..5555
53. [ ] Property: longer → ≥ shares (LPB range)
54. [ ] Golden stake vs public address
55. [ ] Document error bands in UI footer

## D · Scenarios / research packs (56–70)

56. [x] Chart buy-cases
57. [x] Headline long-stake scenarios
58. [x] Buy-date sweep
59. [x] Amount matrix API + UI
60. [ ] Length matrix (90/365/1820/3650/5555) grid
61. [ ] eHEX vs pHEX same buy-date duel
62. [ ] “First green” fine sweep (1d) around edge
63. [x] Reply-pack generator (asker paste)
64. [ ] Custom case JSON upload
65. [ ] Save named scenario packs
66. [ ] Worst 10 buys leaderboard
67. [ ] Best 10 buys leaderboard
68. [ ] Break-even spot table export
69. [ ] BTC-denominated scenario column default-on
70. [ ] Opportunity score stub (optional)

## E · Data / ops (71–85)

71. [ ] Refresh fulldata script
72. [ ] Refresh OHLC script
73. [ ] MANIFEST sha256 verify
74. [ ] Data age banner if &gt; N days stale
75. [ ] Offline mode note
76. [x] Port auto-pick if busy
77. [x] `/api/version` build stamp
78. [x] Windows `start-ui.ps1` one-liner
79. [x] Smoke script `npm run smoke`
80. [ ] CI on push (node test)
81. [ ] Exact dependency pin when deps added
82. [ ] Gzip static optional
83. [x] Health shows data max day
84. [ ] Backup out/ reports rotation
85. [ ] Private GH release tags

## F · Integration / later (86–100)

86. [ ] Operator desk tab embed
87. [ ] Pulse Sandbox shelf door
88. [ ] Speak one-line verdict via speak.ps1
89. [ ] Node map of buy cohorts (Canvas)
90. [ ] Memory note auto-file on “remember”
91. [ ] Compare vs holding BTC from same USD
92. [ ] Compare vs holding ETH
93. [ ] Live globals cross-check MCP (read-only)
94. [ ] Wallet paste → reverse cost-basis (opt-in)
95. [ ] Multi-language verdict (skip unless asked)
96. [ ] PWA — **no auto-update** if ever
97. [ ] Share deep-link query params
98. [ ] Embeddable iframe docs
99. [ ] Screencast script for asker
100. [ ] Kill list: features that wasted time

---

**Batch landed in v0.3:** 1–8, 11, 15–16, 22, 31, 59, 63, 76–79, 83.
