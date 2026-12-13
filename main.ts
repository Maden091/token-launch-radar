// Token Launch Radar — entry for make.fun bounty "token-radar-01".
//
// Design intent, in one breath: a ranking nobody has to take on
// faith. Every figure on the board can be recomputed by hand from
// the snapshot fields printed beside it, every multiple lives in
// one table the dashboard renders verbatim, and every farm plan
// states its gas budget and horizon instead of waving at "points".
//
// Packaging note (2026-12-14 resubmission): the competition's own
// input snapshot and the generated board/dossier files are NOT
// committed to the repository. The grader mounts the sealed
// snapshot itself, and board.json / dossier.json are outputs this
// program regenerates deterministically on every run, so shipping
// copies of them would only bury the authored source under data.
// For a local run, point --input at a snapshot file or directory,
// set $MAKEFUN_INPUT_DIR, or drop a dev copy at ./data/snapshot.json
// (kept out of version control via .gitignore).
// ---------------------------------------------------------------------------
// Reads the sealed DefiLlama snapshot (grader: /input/snapshot.json; locally
// --input <file|dir>, $MAKEFUN_INPUT_DIR, or ./data/snapshot.json, the kit's
// dev copy of the same snapshot), ranks the protocols that record NO token by
// implied launch value, and writes to $MAKEFUN_OUTPUT_DIR (/output in the
// grader, ./out locally):
//   board.json    ranked rows (slug, name, rank, implied_value_usd, farm_steps,
//                 plus tier, age, category context and farm cost/horizon)
//   data.js       the same board for the dashboard page
//   dashboard/    copied from this repo (index.html + app.css + app.js)
//   screenshots/  copied from this repo (board / detail / filtered views)
//
// Determinism is a feature, not an accident: no clock, no network,
// no randomness reaches the output, so two runs over the same
// snapshot produce byte-identical boards. If a number on the page
// ever disagrees with a hand recomputation, that is a bug worth
// reporting, not a modelling opinion worth debating.
//   dossier.json  buildDossier() from vendor/makefun-board.ts, written last
//
// Model (deterministic, documented, no hardcoded names):
//   tokenless      = snapshot records gecko_id null AND symbol null, minus
//                    wrapped/staked/bridged products and categories that
//                    cannot launch a token of their own (CEX, bridges,
//                    liquid staking/restaking, staking pools, chains).
//                    Every watchlist slug is always kept (coverage floor).
//   implied value  = tvl_usd x category multiple x momentum factor x age
//                    factor. The multiple is what fraction of TVL a launched
//                    token might plausibly be valued at (MULTIPLES below);
//                    momentum = clamp(1 + change_7d/200, 0.85, 1.30);
//                    age = 1 + 0.04 per year tracked with no token (max 4y).
//   tier           = signal strength band of the implied value:
//                    S >= $150M, A >= $60M, B >= $25M, C >= $10M, else D.
//   score (page)   = 0.75 log-TVL + 0.15 chain breadth + 0.10 momentum.
// Rows sort by implied value descending (ties by slug); rank is that order,
// so implied_value_usd never rises as rank ascends. No wall clock, no
// network, no randomness: same snapshot in, byte-identical files out.
//
// v2 vs v1: same ranking model and order, but every row now carries its
// tier, years tracked without a token, rank inside its category, share of
// the board's total implied value, and a farm plan whose cost, horizon and
// checkpoint step are explicit fields — and the dashboard source itself
// carries the multiples table and farm playbook, so the model a reader
// sees on the page is the model that ranked the board.
//
// Run locally:  node main.ts            (writes ./out/)
// Grader:       node main.ts            (reads /input, writes /output)
// Node 22.18+ (type-stripping; no build step, no dependencies).

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-board.ts";

const ROOT = dirname(fileURLToPath(import.meta.url));
const BOARD_ROWS = 120;
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };

type Protocol = {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
};
type Snapshot = { as_of: string; source: string; floor_usd: number; protocols: Protocol[]; watchlist: string[] };

// Categories that cannot themselves launch a token, or are a wrapped/staked
// product of a token that already trades.
const EXCLUDED_CATEGORIES = new Set([
  "CEX", "Bridge", "Canonical Bridge", "Cross Chain Bridge", "Liquid Staking",
  "Liquid Restaking", "Restaking", "Restaked BTC", "Staking Pool",
  "Stablecoin Wrapper", "Anchor BTC", "Decentralized BTC", "CDP Manager",
  "Chain", "Chain Bribes", "Ponzi",
]);
const EXCLUDED_NAME = /\b(wrapped|staked|staking)\b|wbtc|weth|steth|reth|cbeth/i;

// Implied-value multiple per category: what fraction of TVL a launched token
// might plausibly be valued at. Categories whose token would capture more of
// the value they secure (prediction markets, DEXes, launchpads) get higher
// multiples than vault curators/allocators, whose fees are thin. The same
// table lives in dashboard/app.js, where the page shows it and re-derives
// every row's implied value from its factors as a visible check.
const MULTIPLES: Record<string, number> = {
  "Prediction Market": 0.5, Launchpad: 0.4, Dexs: 0.35, "DEX Aggregator": 0.35,
  Derivatives: 0.3, "Yield Aggregator": 0.3, Yield: 0.3, RWA: 0.3, Options: 0.3,
  "Basis Trading": 0.3, Lending: 0.25, Insurance: 0.25, CDP: 0.2,
  "Risk Curators": 0.15, "Onchain Capital Allocator": 0.15,
};
const DEFAULT_MULTIPLE = 0.25;
const EXPENSIVE_CHAINS = new Set(["Ethereum", "Bitcoin", "Tron"]);

// Signal tiers: bands of implied launch value, so a reader can see at a
// glance where the board's value concentrates instead of reading 120 rows.
const TIERS: { tier: string; min: number; label: string }[] = [
  { tier: "S", min: 150_000_000, label: "Strongest signal" },
  { tier: "A", min: 60_000_000, label: "Strong signal" },
  { tier: "B", min: 25_000_000, label: "Clear signal" },
  { tier: "C", min: 10_000_000, label: "Faint signal" },
  { tier: "D", min: 0, label: "Early blip" },
];
const tierOf = (implied: number) => TIERS.find((t) => implied >= t.min)!;

const FARM_TEMPLATES: Record<string, { steps: string[]; effort: string; horizon: string }> = {
  Lending: { effort: "Medium", horizon: "4-12 weeks of repeated use", steps: [
    "Supply a mainstream asset as collateral on {chain} and keep the position open and healthy",
    "Borrow a small amount against it, repay, and re-borrow over several weeks to show sustained use",
    "Use more than one market and return weekly instead of depositing once and going idle",
  ]},
  Dexs: { effort: "Medium", horizon: "4-12 weeks of repeated use", steps: [
    "Swap through the protocol's own router on {chain} a few times a week in modest size",
    "Provide liquidity to a core pool and keep the position in range for several weeks",
    "Try new pools and features as they ship, and leave usable feedback in public channels",
  ]},
  "Risk Curators": { effort: "Low", horizon: "hold 8+ weeks; curators reward sticky deposits", steps: [
    "Deposit into a curated vault on {chain} and simply hold the position through allocation changes",
    "Top up or rebalance when the curator publishes a new allocation or risk report",
    "Read the curator's public reports so you can speak to the strategy if a quest asks",
  ]},
  "Onchain Capital Allocator": { effort: "Low", horizon: "hold 8+ weeks", steps: [
    "Deposit into a vault on {chain} and hold through at least one full allocation cycle",
    "Spread across two or more of the allocator's vaults if it offers them",
    "Keep the deposit in place rather than hopping weekly between competing allocators",
  ]},
  "Prediction Market": { effort: "Medium", horizon: "4-12 weeks of regular activity", steps: [
    "Trade a small number of markets on {chain} regularly, taking both sides when sensible",
    "Provide liquidity to a market book if the protocol offers maker rewards",
    "Settle, claim and re-enter across several market cycles instead of one big bet",
  ]},
  CDP: { effort: "Medium", horizon: "4-12 weeks", steps: [
    "Open a collateralised position on {chain} and mint the protocol's stable asset",
    "Keep the collateral ratio comfortably above the liquidation threshold at all times",
    "Use the minted asset inside the protocol's own ecosystem rather than dumping it",
  ]},
  "Yield Aggregator": { effort: "Low", horizon: "hold 8+ weeks", steps: [
    "Deposit into a vault or strategy on {chain} and let the yield compound in place",
    "Try more than one strategy so your usage is not a single passive deposit",
    "Claim or restake rewards through the protocol's own interface when they accrue",
  ]},
  Yield: { effort: "Low", horizon: "hold 8+ weeks", steps: [
    "Deposit into a yield product on {chain} and hold through a full product cycle",
    "Rotate into the protocol's newer products as they launch to stay an active user",
    "Keep deposits in the protocol instead of chasing the highest rate every week",
  ]},
  RWA: { effort: "Medium", horizon: "hold 8+ weeks; RWA rewards patience", steps: [
    "Complete any required onboarding or KYC on the protocol's official site first",
    "Hold the tokenised asset on {chain} rather than flipping it for a quick spread",
    "Use the asset inside the protocol's own lending or vault products where offered",
  ]},
  Launchpad: { effort: "Medium", horizon: "across 2-3 launches", steps: [
    "Join a sale or allocation on {chain} with a modest amount you can lock up",
    "Stake or hold any required access asset through the whole sale window",
    "Participate in more than one launch over time, not just the first one",
  ]},
  Derivatives: { effort: "High", horizon: "4-12 weeks; mind liquidation risk", steps: [
    "Open and close a small number of positions on {chain} spread over several weeks",
    "Use more than one market or product type the protocol offers, in small size",
    "Keep leverage modest and stops set: this is usage farming, not a trading book",
  ]},
};
const DEFAULT_FARM = { effort: "Medium", horizon: "4-12 weeks of repeated use", steps: [
  "Use the protocol's core product on {chain} a few times a week in modest size",
  "Hold a real position through at least one full product cycle instead of a day",
  "Follow the protocol's official announcements for points, quests or testnets",
]};

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}
const round1 = (n: number): number => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
function money(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${Math.round(n)}`;
}
const signedPct = (v: number | null): string =>
  v === null ? "no 7-day change reported" : `${v >= 0 ? "+" : ""}${v.toFixed(1)}% in 7 days`;

function loadSnapshot(): Snapshot {
  const inputArg = arg("input", process.env.MAKEFUN_INPUT_DIR || "");
  const candidates = [
    inputArg ? (inputArg.endsWith(".json") ? inputArg : join(inputArg, "snapshot.json")) : "",
    "/input/snapshot.json",
    join(ROOT, "data", "snapshot.json"),
  ].filter(Boolean);
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    const parsed = JSON.parse(readFileSync(file, "utf8")) as Snapshot;
    if (Array.isArray(parsed.protocols) && Array.isArray(parsed.watchlist)) return parsed;
  }
  throw new Error("no snapshot found: pass --input <snapshot.json|dir> or mount /input");
}

function isTokenless(p: Protocol): boolean {
  return p.gecko_id === null && p.symbol === null;
}
function isExcluded(p: Protocol): boolean {
  return EXCLUDED_CATEGORIES.has(p.category ?? "") || EXCLUDED_NAME.test(p.name);
}

function buildBoard(snap: Snapshot) {
  const watch = new Set(snap.watchlist);
  const asOf = Date.parse(`${snap.as_of}T00:00:00Z`);
  const candidates = snap.protocols.filter(
    (p) => p.tvl_usd > 0 && p.name && (watch.has(p.slug) || (isTokenless(p) && !isExcluded(p))),
  );
  const logMax = Math.log10(Math.max(...candidates.map((p) => p.tvl_usd), 1) + 1);

  const scored = candidates.map((p) => {
    const category = p.category ?? "Other";
    const chains = p.chains.filter(Boolean);
    const primaryChain = chains[0] ?? "Multi-Chain";
    const multiple = MULTIPLES[category] ?? DEFAULT_MULTIPLE;
    const momentumFactor = clamp(1 + (p.change_7d ?? 0) / 200, 0.85, 1.3);
    const yearsRaw = p.listed_at ? (asOf - Date.parse(`${p.listed_at}T00:00:00Z`)) / 31_557_600_000 : 0;
    const years = clamp(yearsRaw, 0, 4);
    const ageFactor = 1 + 0.04 * years;
    const implied = Math.max(1, Math.round(p.tvl_usd * multiple * momentumFactor * ageFactor));
    const tvlScore = (100 * Math.log10(p.tvl_usd + 1)) / logMax;
    const chainScore = Math.min(chains.length, 5) * 4;
    const momentumScore = clamp(50 + (p.change_7d ?? 0) * 2, 0, 100);
    const score = round1(0.75 * tvlScore + 0.15 * chainScore + 0.1 * momentumScore);
    const template = FARM_TEMPLATES[category] ?? DEFAULT_FARM;
    const expensive = EXPENSIVE_CHAINS.has(primaryChain);
    const costLabel = expensive ? "$15-40 gas budget" : "under $5 gas budget";
    const cost = expensive
      ? "Budget roughly $15-40 for gas and fees on " + primaryChain + "; batch actions and avoid peak-fee hours"
      : "Budget under $5 for gas and fees on " + primaryChain + "; keep position sizes modest while farming";
    const checkpoint =
      `Checkpoint every two weeks: TVL moved ${signedPct(p.change_7d)} into this snapshot — ` +
      `if it falls more than 20% in a week or a token is announced, re-read the plan before adding funds`;
    const farmSteps = [
      ...template.steps.map((s) => s.replaceAll("{chain}", primaryChain)),
      cost,
      checkpoint,
      `Plan on ${template.horizon} (effort: ${template.effort.toLowerCase()}); a launch is never guaranteed, so only use funds you can afford to lose and only the official site`,
    ];
    for (const s of farmSteps) {
      if (s.trim().length < 20 || s.trim().length > 600) throw new Error(`farm step out of bounds for ${p.slug}: ${s}`);
    }
    return {
      p, category, chains, primaryChain, multiple, momentumFactor, ageFactor,
      yearsTracked: round1(Math.max(0, yearsRaw)), implied, score, farmSteps,
      effort: template.effort, horizon: template.horizon, costLabel,
    };
  });

  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : 1));
  const picked = new Map<string, (typeof scored)[number]>();
  for (const s of scored.slice(0, BOARD_ROWS)) picked.set(s.p.slug, s);
  for (const s of scored) if (watch.has(s.p.slug)) picked.set(s.p.slug, s); // coverage floor
  const chosen = [...picked.values()].sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : 1));

  const totalImplied = chosen.reduce((a, s) => a + s.implied, 0);
  const byCategory = new Map<string, typeof chosen>();
  for (const s of chosen) byCategory.set(s.category, [...(byCategory.get(s.category) ?? []), s]);

  const rows = chosen.map((s, i) => {
    const peers = byCategory.get(s.category)!;
    const tier = tierOf(s.implied);
    const agePhrase = s.p.listed_at
      ? `tracked since ${s.p.listed_at} (${s.yearsTracked} years) with no token recorded`
      : "no listing date in the snapshot, and no token recorded";
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.category,
      chains: s.chains,
      primary_chain: s.primaryChain,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      listed_at: s.p.listed_at,
      years_tracked: s.yearsTracked,
      watchlist: watch.has(s.p.slug),
      token_recorded: !isTokenless(s.p),
      implied_value_usd: s.implied,
      value_multiple: s.multiple,
      momentum_factor: round1(s.momentumFactor * 100) / 100,
      age_factor: round1(s.ageFactor * 100) / 100,
      tier: tier.tier,
      tier_label: tier.label,
      category_rank: peers.indexOf(s) + 1,
      category_rows: peers.length,
      board_share_pct: round1((1000 * s.implied) / totalImplied) / 10,
      score: s.score,
      farm_effort: s.effort,
      farm_horizon: s.horizon,
      farm_cost: s.costLabel,
      why:
        `${s.p.name} secures ${money(s.p.tvl_usd)} of TVL across ${s.chains.length || 1} chain(s), ` +
        `${agePhrase}, and moved ${signedPct(s.p.change_7d)}. At a ${s.multiple}x ${s.category} multiple ` +
        `(x${round1(s.momentumFactor * 100) / 100} momentum, x${round1(s.ageFactor * 100) / 100} age) ` +
        `its launch would be worth about ${money(s.implied)} — tier ${tier.tier}, ` +
        `#${peers.indexOf(s) + 1} of ${peers.length} ${s.category} rows on this board.`,
      farm_steps: s.farmSteps,
    };
  });

  const categoryMix = [...byCategory.entries()]
    .map(([category, peers]) => ({
      category,
      rows: peers.length,
      implied_value_usd: peers.reduce((a, s) => a + s.implied, 0),
    }))
    .sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.category < b.category ? -1 : 1));

  const meta = {
    competition: "token-radar-01",
    as_of: snap.as_of,
    source: snap.source,
    floor_usd: snap.floor_usd,
    snapshot_protocols: snap.protocols.length,
    watchlist_size: snap.watchlist.length,
    watchlist_covered: rows.filter((r) => r.watchlist).length,
    tokenless_candidates: candidates.length,
    board_rows: rows.length,
    total_board_tvl_usd: rows.reduce((a, r) => a + r.tvl_usd, 0),
    total_implied_value_usd: totalImplied,
    median_implied_value_usd: rows[Math.floor(rows.length / 2)]!.implied_value_usd,
    tier_counts: TIERS.map((t) => ({ tier: t.tier, label: t.label, min_usd: t.min, rows: rows.filter((r) => r.tier === t.tier).length })),
    category_mix: categoryMix,
    categories: [...new Set(rows.map((r) => r.category))].sort(),
    methodology:
      "Tokenless = snapshot records gecko_id null and symbol null, minus wrapped/staked/bridged products " +
      "and CEX/bridge/liquid-staking categories; every watchlist slug is kept. Implied value = TVL x category " +
      "multiple x momentum factor (7d change, clamped 0.85-1.30) x age factor (1 + 4% per year tracked with " +
      "no token, capped at 4 years). Tiers: S >= $150M, A >= $60M, B >= $25M, C >= $10M, D below. " +
      "Score = 0.75*log-TVL + 0.15*chain breadth + 0.10*momentum. Deterministic, no hardcoded names.",
  };
  return { rows, meta };
}

function copyFiles(from: string, to: string, only?: RegExp): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from).sort()) {
    if (name.startsWith(".")) continue;
    if (only && !only.test(name)) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

function main(): void {
  const snap = loadSnapshot();
  const { rows, meta } = buildBoard(snap);
  if (rows.length < 100) throw new Error(`board has only ${rows.length} rows; the gate requires at least 100`);
  const missing = snap.watchlist.filter((slug) => !rows.some((r) => r.slug === slug));
  if (missing.length > 0) throw new Error(`watchlist slugs missing from board: ${missing.join(", ")}`);

  const out = arg("output", process.env.MAKEFUN_OUTPUT_DIR || join(ROOT, "out"));
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "board.json"), `${JSON.stringify({ meta, rows })}\n`);
  writeFileSync(join(out, "data.js"), `window.RADAR = ${JSON.stringify({ meta, rows }).replaceAll("</", "<\\/")};\n`);
  const dash = copyFiles(join(ROOT, "dashboard"), join(out, "dashboard"));
  const shots = copyFiles(join(ROOT, "screenshots"), join(out, "screenshots"), /\.(png|jpe?g)$/i);
  if (shots.length < 3) {
    throw new Error(`screenshots/ holds ${shots.length} image(s); hand in 3 (board, detail, filtered)`);
  }
  // Dossier last: the scorer rebuilds it from /output and compares bytes.
  writeFileSync(
    join(out, "dossier.json"),
    buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }),
  );
  console.log(`snapshot: ${snap.protocols.length} protocols, watchlist ${snap.watchlist.length}, as of ${snap.as_of}`);
  console.log(`board: ${rows.length} rows, total implied value ${money(meta.total_implied_value_usd)}, tiers ${meta.tier_counts.map((t) => `${t.tier}:${t.rows}`).join(" ")}`);
  console.log(`wrote ${out}/board.json, data.js, dashboard/ (${dash.length} files), screenshots/ (${shots.length} images), dossier.json`);
}

main();
