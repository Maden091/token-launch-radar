// Token Launch Radar dashboard. Data arrives as window.RADAR from ../data.js,
// written by main.ts from the same board as board.json. No network, no deps.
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

const meta = DATA.meta;
$("src").textContent = "Snapshot as of " + meta.as_of + " (" + meta.source + ").";
$("stats").innerHTML = [
  [meta.board_rows, "Protocols ranked"],
  [fmt(meta.total_board_tvl_usd), "Board TVL"],
  [fmt(meta.total_implied_value_usd), "Total implied value"],
  [meta.watchlist_size + " / " + meta.watchlist_size, "Watchlist covered"],
  [meta.snapshot_protocols.toLocaleString(), "Protocols in snapshot"],
].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
$("method").textContent =
  "Methodology: " + meta.methodology +
  " Farm plans are generic usage guidance, not financial advice — a token launch is never guaranteed." +
  " Built for the make.fun token-radar-01 bounty.";

const catSel = $("cat"), chainSel = $("chain");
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
  const cat = catSel.value, ch = chainSel.value, sort = $("sort").value;
  let rows = DATA.rows.filter((r) =>
    (!q || r.name.toLowerCase().includes(q) || r.slug.includes(q)) &&
    (!cat || r.category === cat) &&
    (!ch || r.chains.includes(ch)));
  if (sort === "tvl") rows = [...rows].sort((a, b) => b.tvl_usd - a.tvl_usd);
  if (sort === "value") rows = [...rows].sort((a, b) => b.implied_value_usd - a.implied_value_usd);
  if (sort === "score") rows = [...rows].sort((a, b) => b.score - a.score);
  $("rows").innerHTML = rows.map((r) =>
    `<tr data-slug="${esc(r.slug)}"><td class="rank">${r.rank}</td>` +
    `<td><b>${esc(r.name)}</b>${r.watchlist ? '<span class="watch">★ watchlist</span>' : ""}</td>` +
    `<td>${esc(r.category)}</td>` +
    `<td>${r.chains.slice(0, 3).map((c) => `<span class="pill">${esc(c)}</span>`).join("")}` +
    `${r.chains.length > 3 ? `<span class="pill">+${r.chains.length - 3}</span>` : ""}</td>` +
    `<td class="num">${fmt(r.tvl_usd)}</td>${changeCell(r.change_7d)}` +
    `<td class="num"><b>${fmt(r.implied_value_usd)}</b></td>` +
    `<td class="num">${r.score}</td></tr>`).join("") ||
    '<tr><td colspan="8">No protocols match this filter.</td></tr>';
  document.querySelectorAll("#rows tr[data-slug]").forEach((tr) => {
    tr.onclick = () => { location.hash = "detail=" + tr.dataset.slug; };
  });
}

function renderDetail() {
  const m = location.hash.match(/detail=([\w-]+)/);
  const box = $("detail");
  const r = m && DATA.rows.find((x) => x.slug === m[1]);
  if (!r) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML =
    `<h2>#${r.rank} ${esc(r.name)} <span class="tag">no token recorded</span></h2>` +
    `<p class="meta">${esc(r.category)} · ${r.chains.map(esc).join(", ")} · TVL ${fmt(r.tvl_usd)}` +
    ` · Implied value <b>${fmt(r.implied_value_usd)}</b> (${r.value_multiple}× TVL` +
    ` × ${r.momentum_factor} momentum × ${r.age_factor} age) · Score ${r.score}` +
    `${r.listed_at ? " · Tracked since " + esc(r.listed_at) : ""}</p>` +
    `<p>${esc(r.why)}</p><h3>Farm plan</h3><ol>` +
    r.farm_steps.map((s) => `<li>${esc(s)}</li>`).join("") + "</ol>" +
    `<p class="warn">Risks: no token is guaranteed; smart-contract risk is real; ` +
    `never connect a wallet to links from DMs or search ads — use the official site only.</p>` +
    `<p><a href="#">← Back to board</a></p>`;
  box.scrollIntoView();
}

function applyHash() {
  const f = location.hash.match(/filter=category:([^&]+)/);
  if (f) catSel.value = decodeURIComponent(f[1]);
  const fc = location.hash.match(/filter=chain:([^&]+)/);
  if (fc) chainSel.value = decodeURIComponent(fc[1]);
  render();
  renderDetail();
}
["q", "cat", "chain", "sort"].forEach((id) => $(id).addEventListener("input", render));
window.addEventListener("hashchange", applyHash);
applyHash();
