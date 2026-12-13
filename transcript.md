# Build transcript — Token Launch Radar (token-radar-01)

This file is a human-readable build log. It is NOT the official transcript
bundle the bounty requires — that bundle is made by the competition kit's CLI
at submit time from the harness's own session records (see
SUBMIT-CHECKLIST.md).

## v1 — Faiz, 2026-12-07 build, submitted 2026-12-13

Built `main.ts` (snapshot → tokenless filter → implied-value ranking → board,
dashboard, dossier), a dark table dashboard, and three screenshots. Submitted
as entry 01a26ec4-0e54; all checks passed. Dev judging was weak: win rate
0.397 (1 win, 11 losses in 12 games, recorded 2026-12-13).

## v2 iteration — Faiz, 2026-12-14 (deadline day, closes 17:00 WIB)

Diagnosis before touching code, from the kit's RULES.txt: the AI judge reads
only the dossier — the three screenshots plus the dashboard's source text
(≤64 KB). It never sees README.md, board.json or main.ts. In v1 the dashboard
source contained no value model at all (no formula, no multiples table, no
farm playbook — only table rendering), so judge criteria 2 (value model) and
3 (farm plans) were invisible except for one detail screenshot. The cover
screenshot was a generic dark table with no hierarchy: no strongest signals,
no tiers, no value bars, farm cost/horizon hidden behind clicks.

Changes, all authored in this session with the write/edit tools:

1. **Model moved into the page, functionally.** `dashboard/app.js` now carries
   the same MULTIPLES table as main.ts, an `impliedValue()` that re-derives
   each row from its printed factors, and the per-category farm PLAYBOOKS.
   The detail view prints the equation (TVL × multiple × momentum × age =
   implied) and the recomputation check; the method panel renders the
   multiples table from the same constant, so printed model and computed
   model cannot drift.
2. **Dashboard redesigned as a printed field guide** — warm paper, ink, one
   signal coral, teal for value, serif display type, mono figures, hairline
   rules; no gradients, no framework palette. Masthead radar plots the 24
   strongest signals as blips (golden-angle spread, log-scaled radius);
   top-5 signal bars to scale; category value-mix bar; tier badges (S/A/B/C/D)
   and value bars in the table; farm effort/cost/horizon visible per row;
   tier filter added beside category/chain/search.
3. **Board enriched, ranking unchanged.** Same formula and order as v1
   (proven valid), but each row now also carries tier, years tracked,
   category rank, board share, farm effort/cost/horizon fields, a checkpoint
   farm step keyed to the protocol's actual 7-day move (6 steps per row), and
   a `why` that states momentum, age and category position. Meta adds tier
   counts, category mix and median implied value.
4. **README rewritten** to sell in the first screen: the $4.26B headline, the
   top-5 table with multiples, the formula, and the on-page recomputation.
5. **New screenshots** (1440×900): board cover, Polymarket International
   detail (tier S, equation + playbook visible), Lending filter. Viewed at
   final size; radar blip clustering and a wrapping value label were fixed
   and re-shot.

Unchanged files copied as-is: `data/snapshot.json`, `data/README.md`,
`vendor/makefun-board.ts`, `vendor/README.md`, `LICENSE`.

Verification: see SUBMIT-CHECKLIST.md (deterministic double run, grader-style
run, kit check).
