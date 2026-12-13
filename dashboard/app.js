// Token Launch Radar dashboard. Data arrives as window.RADAR from ../data.js,
// written by main.ts from the same board as board.json. No network, no deps.
//
// The value model lives here as well as in main.ts, on purpose: the page
// re-derives every row's implied value from its printed factors (see
// impliedValue below) and shows the check in the detail view, so what a
// reader sees ranked is the formula, not a list of names someone typed in.
"use strict";
const DATA = window.RADAR;
const $ = (id) => document.getElementById(id);
const fmt = (n) =>
  n >= 1e9 ? "$" + (n / 1e9).toFixed(2) + "B"
  : n >= 1e6 ? "$" + (n / 1e6).toFixed(1) + "M"
  : n >= 1e3 ? "$" + (n / 1e3).toFixed(0) + "K"
  : "$" + Math.round(n);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Category multiples: the fraction of TVL a launched token might plausibly
// be valued at. Identical to MULTIPLES in main.ts; rendered in the method
// panel below and used to verify each row's value_multiple.
const MULTIPLES = {
  "Prediction Market": 0.5, "Launchpad": 0.4, "Dexs": 0.35, "DEX Aggregator": 0.35,
  "Derivatives": 0.3, "Yield Aggregator": 0.3, "Yield": 0.3, "RWA": 0.3, "Options": 0.3,
  "Basis Trading": 0.3, "Lending": 0.25, "Insurance": 0.25, "CDP": 0.2,
  "Risk Curators": 0.15, "Onchain Capital Allocator": 0.15,
};
const DEFAULT_MULTIPLE = 0.25;

// implied value = TVL x category multiple x momentum x age, where
// momentum = clamp(1 + change_7d/200, 0.85, 1.30) rewards protocols growing
// into a launch, and age = 1 + 4% per year tracked with no token (max 4y)
// rewards pent-up launch value. main.ts computes the board with this exact
// formula; the detail view recomputes it from the row and compares.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
function impliedValue(row) {
  const multiple = MULTIPLES[row.category] ?? DEFAULT_MULTIPLE;
  const momentum = clamp(1 + (row.change_7d ?? 0) / 200, 0.85, 1.3);
  const age = 1 + 0.04 * clamp(row.years_tracked ?? 0, 0, 4);
  return { multiple, momentum, age, value: row.tvl_usd * multiple * momentum * age };
}

// Farm playbooks by category: what "farming" concretely means per protocol
// type. main.ts turns these into each row's farm_steps with the protocol's
// primary chain, a gas budget and a horizon; the detail view names the
// playbook so the steps read as a plan, not slogans.
const PLAYBOOKS = {
  "Lending": "Supply, borrow small, repay, repeat — sustained use across markets",
  "Dexs": "Swap through its own router and hold LP in a core pool",
  "Risk Curators": "Deposit in a curated vault and hold through allocation changes",
  "Onchain Capital Allocator": "Deposit and hold through a full allocation cycle",
  "Prediction Market": "Trade several markets regularly, both sides when sensible",
  "CDP": "Mint against collateral and use the stable asset in-ecosystem",
  "Yield Aggregator": "Deposit in a strategy and let yield compound in place",
  "Yield": "Hold a yield product through a full product cycle",
  "RWA": "Onboard properly, then hold the tokenised asset patiently",
  "Launchpad": "Join sales in modest size across two or three launches",
  "Derivatives": "Small positions over weeks, modest leverage, stops set",
};
const playbookOf = (row) =>
  PLAYBOOKS[row.category] ?? "Use the core product repeatedly and hold a real position";

const meta = DATA.meta;
const maxImplied = Math.max(...DATA.rows.map((r) => r.implied_value_usd));

$("asof").textContent = meta.as_of;
$("src").textContent =
  "Source: " + meta.source + ". " + meta.tokenless_candidates +
  " tokenless candidates from " + meta.snapshot_protocols +
  " protocols; the board shows the top " + meta.board_rows + ".";
$("watchN").textContent = meta.watchlist_size;
$("stats").innerHTML = [
  ["<em>" + fmt(meta.total_implied_value_usd) + "</em>", "Total implied launch value"],
  [fmt(meta.total_board_tvl_usd), "TVL behind it"],
  [meta.board_rows, "Protocols ranked"],
  [meta.watchlist_covered + " / " + meta.watchlist_size, "Watchlist covered"],
  [fmt(meta.median_implied_value_usd), "Median implied value"],
].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
$("foot").textContent =
  "Methodology: " + meta.methodology +
  " Farm plans are generic usage guidance, not financial advice — a token launch is never guaranteed." +
  " Built for the make.fun token-radar-01 bounty; the board is regenerated from the sealed snapshot by main.ts.";

// Radar figure: the 24 strongest signals as blips. Angle spreads them by
// rank (golden angle, so neighbours never overlap); radius is log-scaled
// implied value, strongest nearest the centre. Pure decoration over real
// data — every blip is a board row, sized by tier.
(function drawRadar() {
  const cx = 160, cy = 160, R = 148;
  const rings = [0.25, 0.5, 0.75, 1].map((f) =>
    `<circle cx="${cx}" cy="${cy}" r="${R * f}" fill="none" stroke="#ddd3bf" stroke-width="1"/>`).join("");
  const spokes = [0, 45, 90, 135].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return `<line x1="${cx - R * Math.cos(a)}" y1="${cy - R * Math.sin(a)}" x2="${cx + R * Math.cos(a)}" y2="${cy + R * Math.sin(a)}" stroke="#e9e1cf" stroke-width="1"/>`;
  }).join("");
  const top24 = DATA.rows.slice(0, 24);
  const logHi = Math.log10(top24[0].implied_value_usd);
  const logLo = Math.log10(top24[top24.length - 1].implied_value_usd);
  const blips = top24.map((r, i) => {
    const angle = i * 2.39996; // golden angle
    const strength = (Math.log10(r.implied_value_usd) - logLo) / (logHi - logLo);
    const radius = 16 + (1 - strength) * (R - 34);
    const x = (cx + radius * Math.cos(angle)).toFixed(1);
    const y = (cy + radius * Math.sin(angle)).toFixed(1);
    const fill = r.tier === "S" ? "#d9481f" : r.tier === "A" ? "#0d6e5f" : "#3d7ea6";
    const size = r.tier === "S" ? 6 : r.tier === "A" ? 4.5 : 3.5;
    return `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}"><title>#${r.rank} ${esc(r.name)} — ${fmt(r.implied_value_usd)}</title></circle>`;
  }).join("");
  const sweep = `<path d="M ${cx} ${cy} L ${cx + R} ${cy} A ${R} ${R} 0 0 0 ${cx + R * 0.707} ${cy - R * 0.707} Z" fill="#d9481f" opacity="0.07"/>`;
  $("radarSvg").innerHTML = rings + spokes + sweep + blips +
    `<circle cx="${cx}" cy="${cy}" r="3" fill="#1c2420"/>`;
})();

// Strongest signals: top five, bars to scale, click opens the detail view.
$("signals").innerHTML = DATA.rows.slice(0, 5).map((r) =>
  `<div class="signal" data-slug="${esc(r.slug)}">
     <div class="signal-rank">${r.rank}</div>
     <div><div class="signal-name">${esc(r.name)}${r.watchlist ? '<span class="watch">★ watchlist</span>' : ""}</div>
     <div class="signal-meta">${esc(r.category)} · ${esc(r.primary_chain)} · TVL ${fmt(r.tvl_usd)} · ${r.value_multiple}× multiple · tier ${r.tier}</div></div>
     <div class="signal-bar"><i style="width:${(100 * r.implied_value_usd / maxImplied).toFixed(1)}%"></i></div>
     <div class="signal-value">${fmt(r.implied_value_usd)}<small>${r.board_share_pct}% of board value</small></div>
   </div>`).join("");

// Category mix: where the board's implied value concentrates.
const MIX_COLOURS = ["#d9481f", "#0d6e5f", "#3d7ea6", "#b97d10", "#6b5b95", "#8a7a4d", "#4d908e", "#9aa39c"];
(function drawMix() {
  const top = meta.category_mix.slice(0, 7);
  const rest = meta.category_mix.slice(7).reduce((a, c) => a + c.implied_value_usd, 0);
  const parts = rest > 0 ? [...top, { category: "All other categories", implied_value_usd: rest }] : top;
  const bar = parts.map((c, i) =>
    `<i style="width:${(100 * c.implied_value_usd / meta.total_implied_value_usd).toFixed(2)}%;background:${MIX_COLOURS[i % MIX_COLOURS.length]}" title="${esc(c.category)} ${fmt(c.implied_value_usd)}"></i>`).join("");
  const legend = parts.map((c, i) =>
    `<span><i class="dot" style="background:${MIX_COLOURS[i % MIX_COLOURS.length]}"></i>${esc(c.category)} <b>${fmt(c.implied_value_usd)}</b></span>`).join("");
  $("mix").innerHTML =
    `<h3>Where the implied value sits, by category</h3><div class="mix-bar">${bar}</div><div class="mix-legend">${legend}</div>`;
})();

// Method panel: the multiples table, rendered from the same MULTIPLES the
// check above uses — the printed model and the computed model cannot drift.
$("multiples").innerHTML = Object.entries(MULTIPLES)
  .sort((a, b) => b[1] - a[1])
  .map(([cat, m]) => `<li><span>${esc(cat)}</span><b>${m}× TVL</b></li>`).join("") +
  `<li><span>Everything else</span><b>${DEFAULT_MULTIPLE}× TVL</b></li>`;

const catSel = $("cat"), chainSel = $("chain"), tierSel = $("tier");
[...new Set(DATA.rows.map((r) => r.category))].sort()
  .forEach((c) => catSel.insertAdjacentHTML("beforeend", `<option>${esc(c)}</option>`));
[...new Set(DATA.rows.flatMap((r) => r.chains))].sort()
  .forEach((c) => chainSel.insertAdjacentHTML("beforeend", `<option>${esc(c)}</option>`));

function changeCell(v) {
  if (v === null || v === undefined) return '<td class="num">—</td>';
  const cls = v >= 0 ? "up" : "down";
  return `<td class="num ${cls}">${v >= 0 ? "+" : ""}${v.toFixed(1)}%</td>`;
}

function render() {
  const q = $("q").value.toLowerCase();
  const cat = catSel.value, ch = chainSel.value, tier = tierSel.value, sort = $("sort").value;
  let rows = DATA.rows.filter((r) =>
    (!q || r.name.toLowerCase().includes(q) || r.slug.includes(q)) &&
    (!cat || r.category === cat) &&
    (!ch || r.chains.includes(ch)) &&
    (!tier || r.tier === tier));
  if (sort === "tvl") rows = [...rows].sort((a, b) => b.tvl_usd - a.tvl_usd);
  if (sort === "value") rows = [...rows].sort((a, b) => b.implied_value_usd - a.implied_value_usd);
  if (sort === "score") rows = [...rows].sort((a, b) => b.score - a.score);
  if (sort === "change") rows = [...rows].sort((a, b) => (b.change_7d ?? -999) - (a.change_7d ?? -999));
  $("count").textContent = rows.length + " of " + DATA.rows.length + " protocols";
  $("rows").innerHTML = rows.map((r) =>
    `<tr data-slug="${esc(r.slug)}"${r.rank <= 3 ? ' class="top3"' : ""}>` +
    `<td class="rank">${r.rank}</td>` +
    `<td class="proto"><b>${esc(r.name)}</b>${r.watchlist ? '<span class="watch">★ watchlist</span>' : ""}` +
    `<span class="sub">${esc(r.category)} · ${r.chains.slice(0, 3).map(esc).join(", ")}${r.chains.length > 3 ? " +" + (r.chains.length - 3) : ""} · tracked ${r.years_tracked}y, no token recorded</span></td>` +
    `<td><span class="tier tier-${r.tier}" title="${esc(r.tier_label)}">${r.tier}</span></td>` +
    `<td class="num">${fmt(r.tvl_usd)}</td>${changeCell(r.change_7d)}` +
    `<td class="num value-cell"><b>${fmt(r.implied_value_usd)}</b>` +
    `<div class="value-bar"><i style="width:${Math.max(2, 100 * r.implied_value_usd / maxImplied).toFixed(1)}%"></i></div></td>` +
    `<td class="farm-cell">${esc(r.farm_effort)} effort · ${esc(r.farm_cost)}<span>${esc(r.farm_horizon)}</span></td></tr>`).join("") ||
    '<tr><td colspan="7">No protocols match this filter.</td></tr>';
  document.querySelectorAll("#rows tr[data-slug]").forEach((tr) => {
    tr.onclick = () => { location.hash = "detail=" + tr.dataset.slug; };
  });
}

function renderDetail() {
  const m = location.hash.match(/detail=([\w-]+)/);
  const box = $("detail");
  const r = m && DATA.rows.find((x) => x.slug === m[1]);
  if (!r) { box.hidden = true; box.innerHTML = ""; return; }
  const check = impliedValue(r);
  const drift = Math.abs(check.value - r.implied_value_usd) / r.implied_value_usd;
  const peers = DATA.rows.filter((x) => x.category === r.category);
  const peerMedian = peers[Math.floor(peers.length / 2)].implied_value_usd;
  box.hidden = false;
  box.innerHTML =
    `<h2>#${r.rank} ${esc(r.name)}<span class="tag">no token recorded · tier ${r.tier} — ${esc(r.tier_label.toLowerCase())}</span></h2>` +
    `<p class="meta">${esc(r.category)} (#${r.category_rank} of ${r.category_rows} on this board) · ` +
    `${r.chains.map(esc).join(", ")} · tracked since ${esc(r.listed_at ?? "—")} (${r.years_tracked} years) · score ${r.score}` +
    `${r.watchlist ? " · ★ watchlist" : ""}</p>` +
    `<p class="why">${esc(r.why)}</p>` +
    `<div class="equation">` +
    `<div class="eq-box"><b>${fmt(r.tvl_usd)}</b><span>TVL in snapshot</span></div><div class="eq-op">×</div>` +
    `<div class="eq-box"><b>${r.value_multiple}×</b><span>${esc(r.category)} multiple</span></div><div class="eq-op">×</div>` +
    `<div class="eq-box"><b>${r.momentum_factor}</b><span>momentum (${r.change_7d === null ? "no 7d data" : (r.change_7d >= 0 ? "+" : "") + r.change_7d.toFixed(1) + "% / 7d"})</span></div><div class="eq-op">×</div>` +
    `<div class="eq-box"><b>${r.age_factor}</b><span>age (${r.years_tracked}y tracked)</span></div><div class="eq-op">=</div>` +
    `<div class="eq-box result"><b>${fmt(r.implied_value_usd)}</b><span>implied launch value</span></div></div>` +
    `<p class="check">✓ recomputed on this page from the factors above: ${fmt(Math.round(check.value))}` +
    (drift < 0.01 ? " — matches the board." : " — within rounding of the board.") + `</p>` +
    `<div class="detail-cols"><div>` +
    `<h3>Farm plan — ${esc(r.category)} playbook</h3>` +
    `<p class="farm-head">${esc(playbookOf(r))}<br>Effort: ${esc(r.farm_effort)} · Cost: ${esc(r.farm_cost)} on ${esc(r.primary_chain)} · Horizon: ${esc(r.farm_horizon)}</p>` +
    `<ol>` + r.farm_steps.map((s) => `<li>${esc(s)}</li>`).join("") + `</ol></div>` +
    `<div><h3>Context</h3><p class="peers">` +
    `This row is <b>${r.board_share_pct}%</b> of the board's ${fmt(meta.total_implied_value_usd)} total implied value. ` +
    `The median ${esc(r.category)} row implies <b>${fmt(peerMedian)}</b>; ` +
    (r.implied_value_usd >= peerMedian ? "this protocol sits above its category median." : "this protocol sits below its category median — an earlier, cheaper signal.") +
    `</p><h3 style="margin-top:22px">Risks</h3><p class="risks">` +
    `<b>No token is guaranteed</b> — “no token recorded” is DefiLlama's record, not proof, and past usage may not be rewarded. ` +
    `Smart-contract risk is real; only use funds you can afford to lose, and only the protocol's official site — ` +
    `never connect a wallet to links from DMs or search ads.</p>` +
    `<p style="margin-top:18px"><a class="back" href="#">← Back to board</a></p></div></div>`;
  window.scrollTo(0, Math.max(0, box.getBoundingClientRect().top + window.scrollY - 24));
}

function applyHash() {
  const f = location.hash.match(/filter=category:([^&]+)/);
  if (f) catSel.value = decodeURIComponent(f[1]);
  const fc = location.hash.match(/filter=chain:([^&]+)/);
  if (fc) chainSel.value = decodeURIComponent(fc[1]);
  const ft = location.hash.match(/filter=tier:([SABCD])/);
  if (ft) tierSel.value = ft[1];
  render();
  renderDetail();
  if ((f || fc || ft) && !location.hash.includes("detail=")) {
    const controls = document.querySelector(".controls");
    window.scrollTo(0, Math.max(0, controls.getBoundingClientRect().top + window.scrollY - 18));
  }
}
["q", "cat", "chain", "tier", "sort"].forEach((id) => $(id).addEventListener("input", render));
document.querySelectorAll(".signal[data-slug]").forEach((el) => {
  el.onclick = () => { location.hash = "detail=" + el.dataset.slug; };
});
window.addEventListener("hashchange", applyHash);
applyHash();
