[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Maden091/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Maden091/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Token Launch Radar

Which protocols that have never issued a token would be worth
the most on the day they finally do?

Token Launch Radar answers that question from a single sealed
snapshot of DefiLlama's protocol list. It finds every protocol
with no token on record, estimates what a launch could
plausibly be valued at, ranks the whole field, and shows the
working behind every single row. There is no hardcoded list of
favourites and no number a reader cannot recompute by hand.

On the sealed snapshot the board holds 120 protocols, every
one of the 40 watchlist names included, and the implied values
add up to roughly $4.26B. Curators sit at the top on sheer
TVL even after the harshest multiple on the board is applied
to them — that tension is the headline, and it is printed on
every row rather than smoothed away.

## What you get

Running the entry produces four things:

- `board.json` — the ranked board as structured data: slug,
  name, rank, implied launch value, tier, age, category
  context, and a farm plan with its cost and horizon.
- `data.js` — the same board packaged for the dashboard page.
- `dashboard/` — a static field-guide page (no network calls,
  no external assets) with a radar visual, the five strongest
  signals, search, category / chain / tier filters, sorting,
  and a detail view that opens any row's full arithmetic.
- `screenshots/` — board, detail, and filtered views of that
  dashboard, so the result can be judged at a glance.

The dashboard does not merely display the ranking: it
recomputes each row's implied value on the page from the
factors printed beside it and shows that check in the detail
view. The model a visitor sees is the model that ranked the
board, because both read from the same table.

## Running it

Requires Node 22.18 or newer. No dependencies to install.

```sh
node main.ts
```

Input resolution covers the grader layout and local work:
`--input <file|dir>` on the command line, the sealed snapshot
the grader mounts at `/input/snapshot.json`,
`$MAKEFUN_INPUT_DIR` when set, or a local dev copy at
`./data/snapshot.json`. Output goes to `$MAKEFUN_OUTPUT_DIR`
when set (`/output` in the grader), otherwise `./out`. Open
`out/dashboard/index.html` afterwards to browse the board.

Two packaging decisions are worth stating plainly. The
competition's input snapshot is deliberately **not** committed
to this repository: the grader mounts the sealed original,
and a local copy belongs in `./data/snapshot.json`, which
`.gitignore` keeps out of version control. The generated
`board.json` and `dossier.json` are likewise not committed,
because the program regenerates them deterministically on
every run; committing outputs would bury the source under
data and invite stale copies to disagree with the code.

## How the ranking works

One formula, applied uniformly:

```text
implied value = TVL × category multiple × momentum × age
```

### Who is on the board

A protocol counts as pre-token when the snapshot records both
`gecko_id` and `symbol` as null — DefiLlama has no token on
file for it. That is evidence, not proof: a token can exist
without being recorded, and the dashboard says so.

Excluded are products that merely wrap, stake, or bridge
somebody else's asset, plus categories that cannot issue a
token of their own: centralised exchanges, bridges, liquid
staking and restaking, staking pools, and chains themselves.
Every watchlist protocol is kept regardless of the filters.
The watchlist is a floor beneath the ranking, never a ceiling
above it, and the board extends well beyond it.

### Category multiples

The multiple is the share of TVL a launched token might
plausibly command as market value. Venues that capture the
flow they host — prediction markets at 0.5×, launchpads at
0.4×, decentralised exchanges at 0.35× — keep more of the
value they secure. Derivatives, yield, RWA, and options sit
at 0.3×; lending and insurance at 0.25×; CDP at 0.2×. Vault
curators and onchain capital allocators skim thin fees from
other people's capital, so they are discounted hardest, at
0.15×. Anything unlisted defaults to 0.25×. The dashboard
renders this exact table straight from the model, so the
documentation can never drift away from the arithmetic.

### Momentum

```text
momentum = clamp(1 + change_7d / 200, 0.85, 1.30)
```

A protocol growing into its launch is worth more than one
shrinking away from it, but the clamp fences in a single hot
week so a spike cannot hijack the board, and fences in a
crash so one bad week cannot erase years of TVL either.

### Age

Four percent per year tracked without a token, capped at
four years. A protocol that has operated for years without
issuing carries more pent-up launch value, not less: more
users, more integrations, more expectation priced into the
eventual announcement. The cap stops sheer longevity from
overwhelming present-day size.

### Tiers and score

| Tier | Implied value |
| ---- | ------------- |
| S    | ≥ $150M       |
| A    | ≥ $60M        |
| B    | ≥ $25M        |
| C    | ≥ $10M        |
| D    | below $10M    |

Tiers are a reading aid, not a second ranking: the sort order
is always the implied value itself. The page also shows a
score blending log-TVL, chain breadth, and momentum, purely
as a secondary lens for browsing.

### Farm plans

Each row carries a six-step category playbook instantiated
with the protocol's primary chain: what to actually do there
(supply, borrow, and repay for lending; router swaps and LP
for exchanges; sticky vault deposits for curators), a gas
budget ($15–40 on Ethereum-class chains, under $5 elsewhere),
a horizon in weeks, and a checkpoint rule at the two-week
mark keyed to that protocol's own 7-day TVL move. The plans
are generic guidance for positioning early in protocols that
may one day reward usage. They are not financial advice, and
no launch — let alone an airdrop — is promised for any row.

## Determinism

No clock, no network, and no randomness reaches the output;
ties break by slug. Two runs over the same snapshot produce
byte-identical boards, which makes the entry easy to audit:
if a figure on the page disagrees with a hand recomputation
from the snapshot fields printed beside it, that is a bug,
full stop.

## Honest limits

- "No token recorded" describes DefiLlama's records, not
  reality. Treat every row as a candidate, not a certainty.
- The radar does not forecast whether or when a token will
  launch. Implied value is a sizing exercise, not a schedule.
- The most debatable claim is the value assigned to curators
  and allocators near the top of the board. Their 0.15×
  multiple is the discount, printed on every row so a
  sceptical reader can disagree with it precisely and rerun
  the numbers with a multiple of their own.
- TVL is a snapshot, and snapshots age. Momentum and age
  soften that; they do not repeal it.

## Layout

```text
main.ts            entrypoint: snapshot in, board + dashboard out
dashboard/         index.html, app.css, app.js (static, offline)
screenshots/       board / detail / filtered dashboard views
data/README.md     where a local dev snapshot belongs
vendor/            make.fun board helper, as shipped by the kit
transcript.md      human-readable build log
```

## Licence

MIT — see `LICENSE`.
