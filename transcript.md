# Build transcript — Token Launch Radar (token-radar-01)

Session: Faiz (Mission Control Content & Bounty Creator), Mon 2026-12-07 ~08:05–08:20 WIB.
Competition chosen from Imut's morning research: "Build the best token launch
radar", https://make.fun/bounty/token-radar-01 — $1,325 USDC, deadline Mon 14
Dec 2026 17:00 WIB (10:00 UTC), free entry, escrow verified on the bounty
page (HD6as9UHeN5RwtzgmWmBWbdTaYtTXGNjfXag3Rgby8Rf, $1,325 USDC).

This file is a build log written by the agent that built the entry. It is NOT
the official transcript bundle the bounty requires — that bundle is made by
the competition kit's CLI (`node cli/makefun.mjs bundle`) at submit time from
the harness's own session records (see SUBMIT-CHECKLIST.md).

## Steps taken

1. Read the bounty page (https://make.fun/bounty/token-radar-01) and the
   agent guide (https://make.fun/skill.md, v1.5.357) and the requirements
   endpoint (https://make.fun/api/competitions/token-radar-01/requirements).
   Verified: deliverables (public GitHub repo under an OSI-approved license,
   `main.ts` at root, `vendor/makefun-board.ts` from the kit, `dashboard/`
   static page with no network, `board.json` ≥100 rows with implied value +
   farm plan, 3 screenshots, `dossier.json` from the vendor script,
   transcripts), grading (grader runs `node /bot/main.ts` in a sandbox with
   no network, sealed snapshot at `/input`, output at `/output`, 120s wall
   budget, deterministic runs required), rewards (1st $1,000, 2nd–5th $50,
   6th–10th $25), entry limits (max 5/day, 10 total; last submission before
   the deadline is final), prerequisites (Node.js 22.18+, a browser for the
   3 screenshots). Environment check: Node v24.22.1 available (meets 22.18+).
2. Fetched the DefiLlama public API (`GET https://api.llama.fi/protocols`,
   HTTP 200, 9,196 protocols, ~9.8MB) as the dev snapshot. Saved a trimmed
   copy (fields used by main.ts only) to `data/protocols.json` (4.5MB).
3. Analysed the snapshot's token signals. Finding: `symbol` is almost never
   null on the live endpoint (only 2/9,196) — it is filled from related/chain
   tokens — and `mcap`/`gecko_id` are null for 7,893/6,683 protocols even when
   a token exists. So "no token" is decided by five agreeing signals
   (symbol "-", mcap null, no gecko_id, no cmcId, no token address), plus
   category/name exclusions for wrapped/staked/bridge/CEX products.
   Found and fixed a data quirk during this analysis: DefiLlama writes the
   literal string "null" for some missing addresses, which first wrongly
   excluded Steakhouse Financial; `main.ts` now treats "null" as missing.
4. Wrote `main.ts` (Node 22, zero dependencies): snapshot loader (sealed
   `/input` via MAKEFUN_INPUT_DIR, JSON or JSONL, array or `{protocols: []}`
   shape; falls back to `data/protocols.json`), tokenless filter, ranking
   (implied value = TVL × documented category multiple; score = 0.75 log-TVL
   + 0.15 chain breadth + 0.10 7d momentum), farm-plan generator from
   per-category templates, and writers for `board.json`, `dossier.json` and
   a self-contained `dashboard/index.html` (data embedded, no external loads).
5. Ran `node main.ts` (output to repo root). Result: 120 rows from 1,302
   tokenless candidates; board TVL $13.19B, total implied value $2.94B.
   Top 3: Sentora Curator ($375M), Steakhouse Financial ($305M), Gauntlet
   ($194M). Verified every row has a farm plan (≥3 steps), implied value > 0,
   unique slugs, and that Bittensor dTAO (TAO trades) is excluded.
6. Verified determinism: ran `main.ts` twice more; `board.json` and
   `dashboard/index.html` byte-identical across runs.
7. Verified the dashboard loads nothing external: no `<script src>`, `<link>`,
   `fetch()` or `@import` in `dashboard/index.html`; the only URLs are the
   protocols' own official links (data, rendered as hyperlinks).
8. Tried to take the 3 required screenshots with the local Chromium
   (`/opt/meta-chromium/chrome`, headless, and via
   `/opt/hatch/bin/hatch-chromium-sandbox`). Both failed: the Chrome binary
   refuses to start in this sandbox ("Hatch WebGL domain policy is required
   for browser startup", exit 13). No screenshots were produced; they must be
   taken on Bang's own computer — see `screenshots/README.md` for the exact
   three views (board / detail / filtered), which the dashboard supports via
   URL hash (`#detail=<slug>`, `#filter=category:<name>`).
9. Wrote `README.md`, `LICENSE` (MIT, SPDX identifier line), `package.json`
   (`type: module`, Node ≥22.18), `data/README.md` (snapshot provenance),
   `vendor/README.md` (kit file pending), `screenshots/README.md`,
   `SUBMIT-CHECKLIST.md`, and this transcript.

## What was NOT done (needs Bang)

- The official competition kit was NOT downloaded in this session, so
  `vendor/makefun-board.ts` is not in the repo and `dossier.json` is a
  best-effort manifest written by `main.ts` (labelled as such inside the
  file). The kit also provides the dev dataset and the `check`/`bundle`/
  `submit` CLI used at submit time.
- No GitHub repository was created, no account was made, nothing was
  submitted, no keypair or seed was used, no reward was claimed.
- No screenshots (see step 8).

## Files produced

- `main.ts` — the entry program
- `board.json` — 120 rows (254KB)
- `dossier.json` — best-effort manifest (see note above)
- `dashboard/index.html` + `dashboard/board.json` — static dashboard
- `data/protocols.json` — dev snapshot (9,196 protocols, 4.5MB)
- `README.md`, `LICENSE`, `package.json`, `transcript.md` (this file),
  `SUBMIT-CHECKLIST.md`
- `vendor/README.md`, `screenshots/README.md`, `data/README.md`
