// Ansicht "Quests": Liste, nach Haendler, Graph; Filter, Sortierung, gespeicherte Filter.
import * as L from './logic.js';
import { S, D, ui, per, pref, edit, left, mode, teamList } from './core.js';
import { MAPS } from './maps.js';
import { $, esc, many, STATUS, questCard, questMaps, teamOn, traderName, opt, seg, toast } from './ui.js';

const DEF = { view: 'list', filter: 'active', search: '', trader: '', map: '', sort: 'value', dir: 1, kinds: ['regular', 'kappa', 'lk'], keys: false, global: true, team: false, scope: 'trader', horizontal: true, zoom: 1 };
export const q = () => (S.view ??= {}, S.view.q = { ...DEF, ...S.view.q });
const SORT = { value: 'Value for your goal', impact: 'Follow-up quests', name: 'Name', level: 'Level', trader: 'Trader', xp: 'Experience', progress: 'Almost done', team: 'Active in team' };

const kind = x => [D.kappa.has(x.id) && 'kappa', D.lk.has(x.id) && 'lk'].filter(Boolean);
function match(x, f, status = true) {
  const st = D.st[x.id].s, s = f.search.toLowerCase(), k = kind(x);
  return st !== 'hidden' && (!status || f.filter === 'all' || st === f.filter) && (!f.trader || x.trader === f.trader) && (!f.map || x.objectives.some(o => o.maps.includes(f.map) || (f.global && o.anywhere)))
    && (k.length ? k.some(i => f.kinds.includes(i)) : f.kinds.includes('regular')) && (!f.keys || Object.keys(x.keys).length) && (f.global || questMaps(x).length) && (!f.team || teamOn(x).length === teamList().length)
    && (!s || x.name.toLowerCase().includes(s) || x.objectives.some(o => o.text.toLowerCase().includes(s)) || (x.finish.items || []).some(i => D.M.item(i.item).toLowerCase().includes(s)));
}
const openShare = x => { const m = x.objectives.filter(o => !o.optional); return m.length ? m.filter(o => left(o, D.prog)).length / m.length : 1; };
function sorter(f) {
  const v = i => D.values[i.id], order = Object.keys(D.M.trader);
  const by = { value: (a, b) => (v(b)?.value || 0) - (v(a)?.value || 0) || a.level - b.level, impact: (a, b) => (v(b)?.unlocks || 0) - (v(a)?.unlocks || 0), name: (a, b) => a.name.localeCompare(b.name, 'en'), level: (a, b) => a.level - b.level, trader: (a, b) => order.indexOf(a.trader) - order.indexOf(b.trader) || a.level - b.level, xp: (a, b) => b.xp - a.xp, progress: (a, b) => openShare(a) - openShare(b), team: (a, b) => teamOn(b).length - teamOn(a).length }[f.sort];
  return (a, b) => f.dir * by(a, b);
}

export function view() {
  const f = q(), all = Object.values(D.M.quests).filter(x => D.st[x.id].s !== 'hidden'), pool = all.filter(x => match(x, f, false)), n = {};
  for (const x of pool) n[D.st[x.id].s] = (n[D.st[x.id].s] || 0) + 1;
  const tabs = pref('statusTabs'), pins = per('pins', []);
  const list = pool.filter(x => f.filter === 'all' || D.st[x.id].s === f.filter).sort(sorter(f)), vis = list.filter(x => !D.hiddenQ.has(x.id) && !D.blocked.has(x.id)), off = list.filter(x => D.blocked.has(x.id) && !D.hiddenQ.has(x.id)), hid = list.filter(x => D.hiddenQ.has(x.id));
  const pinned = vis.filter(x => pins.includes(x.id)), rest = vis.filter(x => !pins.includes(x.id)), open = f.filter === 'active' || !!f.search, focus = ui.focus && D.M.quests[ui.focus];
  const cards = l => `<div class="list">${l.map(x => questCard(x, { open })).join('')}</div>`;
  const T = [...new Set(all.map(x => x.trader))], act = f.kinds.length < 3 || f.keys || !f.global || f.team;
  return `<div class="filters">${seg('qview', f.view, [['list', 'List'], ['trader', 'By trader'], ['graph', 'Graph']])}<input type="search" data-a="search" placeholder="Search quest, objective or reward" aria-label="Search quest, objective or reward" value="${esc(f.search)}">
    <select data-a="qf" data-k="trader" aria-label="Trader"><option value="">All traders</option>${T.map(t => opt(t, traderName(t), f.trader)).join('')}</select>
    <select data-a="qf" data-k="map" aria-label="Map"><option value="">All maps</option>${Object.entries(MAPS).filter(([k]) => k === f.map || !S.hidden.includes(k)).map(([k, m]) => opt(k, m.name, f.map)).join('')}</select>
    <label>Sort by <select data-a="qf" data-k="sort">${Object.entries(SORT).filter(([k]) => k !== 'team' || teamList().length).map(([k, t]) => opt(k, t, f.sort)).join('')}</select></label><button data-a="qdir" aria-label="Reverse sort order">${f.dir > 0 ? '↓' : '↑'}</button></div>
  <details class="panel" data-key="qfilter" style="margin-bottom:14px"><summary>Filters and display${act ? ' <span class="tag warn">active</span>' : ''}</summary><div class="three"><div><h3>Type</h3>${[['regular', 'Regular'], ['kappa', 'For Kappa'], ['lk', 'For Lightkeeper']].map(([k, t]) => `<label class="row"><input type="checkbox" data-a="qkind" data-k="${k}" ${f.kinds.includes(k) ? 'checked' : ''}> ${t}</label>`).join('')}</div>
    <div><h3>Narrow down</h3><label class="row"><input type="checkbox" data-a="qb" data-k="keys" ${f.keys ? 'checked' : ''}> Only with keys</label><label class="row"><input type="checkbox" data-a="qb" data-k="global" ${f.global ? 'checked' : ''}> Show any-location quests</label>${teamList().length ? `<label class="row"><input type="checkbox" data-a="qb" data-k="team" ${f.team ? 'checked' : ''}> Only what everyone in the team has active</label>` : ''}<p style="margin-top:8px"><button data-a="tab" data-t="settings" data-s="karten">Card display settings</button></p></div>
    <div><h3>Saved filters</h3>${S.presets.map((p, i) => `<p><button data-a="preset" data-i="${i}">${esc(p.name)}</button> <button class="link small" data-a="presetdel" data-i="${i}">Delete</button></p>`).join('')}<p class="inline"><input id="presetname" placeholder="Name" aria-label="Filter name" maxlength="40"><button data-a="presetadd">Save</button></p></div></div></details>
  ${f.view === 'graph' ? graph(f, T) : `<div class="filters">${[['all', 'All'], ...Object.entries(STATUS).filter(([k]) => tabs.includes(k))].map(([k, t]) => `<button data-a="filter" data-f="${k}" class="${f.filter === k ? 'on' : ''}" aria-pressed="${f.filter === k}">${t} ${k === 'all' ? pool.length : n[k] || 0}</button>`).join('')}</div>
  ${focus ? `<section class="focus"><h2>Opened quest <button class="link small" data-a="unfocus">Close</button></h2><div class="list">${questCard(focus, { open: true })}</div></section>` : ''}
  ${pinned.length ? `<h2>Pinned</h2>${cards(pinned)}<h2 style="margin-top:18px">More</h2>` : ''}
  ${!list.length ? `<p class="empty">No quests match these filters.${f.search && f.filter !== 'all' ? ' <button data-a="filter" data-f="all">Search all statuses</button>' : ''}</p>` : f.view === 'trader' ? T.map(t => { const l = rest.filter(x => x.trader === t); if (!l.length) return ''; return `<details data-key="t:${t}" open><summary><h2 class="inline-h">${esc(traderName(t))} (${l.length})</h2></summary>${tiers(l).map(([v, g]) => `<h3 class="tier">${v ? `From loyalty level ${v}` : 'No loyalty level'}</h3>${cards(g.slice(0, ui.limit))}`).join('')}</details>`; }).join('') : cards(rest.slice(0, ui.limit))}
  ${rest.length > ui.limit && f.view === 'list' ? `<p style="margin-top:14px"><button data-a="more">${rest.length - ui.limit} more</button></p>` : ''}
  ${off.length ? `<details data-key="blockedq" style="margin-top:16px"><summary>Need an ignored map (${off.length})</summary><p class="small dim">These quests cannot be completed without a map you ignore, so they are not planned. Pin a quest to keep it anyway. <button class="link" data-a="tab" data-t="settings" data-s="karten">Change ignored maps</button></p>${cards(off.slice(0, ui.limit))}</details>` : ''}
  ${hid.length ? `<details data-key="hiddenq" style="margin-top:16px"><summary>Hidden quests (${hid.length})</summary><p class="small dim">Hiding does not change your progress, the quest is just no longer shown or planned. <button class="link" data-a="unhideall">Unhide all</button></p>${cards(hid)}</details>` : ''}`}`;
}
const tierOf = x => Math.max(0, ...x.traderReqs.filter(r => r.requirementType === 'level' && r.trader === x.trader).map(r => r.value));
const tiers = l => { const m = {}; for (const x of l) (m[tierOf(x)] ||= []).push(x); return Object.entries(m).map(([k, v]) => [+k, v]).sort((a, b) => a[0] - b[0]); };

/* ---------- Graph ---------- */
export function layout(ids, quests) {
  const set = new Set(ids), depth = {}, busy = new Set();
  const d = id => { if (id in depth) return depth[id]; if (busy.has(id)) return 0; busy.add(id); const p = quests[id].reqs.map(r => r.id).filter(i => set.has(i)); const v = p.length ? 1 + Math.max(...p.map(d)) : 0; busy.delete(id); return depth[id] = v; };
  ids.forEach(d); const cols = []; for (const id of ids) (cols[depth[id]] ||= []).push(id);
  const pos = {}; cols.forEach((c, i) => { const w = id => { const p = quests[id].reqs.map(r => pos[r.id]?.r).filter(x => x !== undefined); return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 1e3 + quests[id].level; }; if (i) c.sort((a, b) => w(a) - w(b)); else c.sort((a, b) => quests[a].level - quests[b].level); let r = -1; for (const id of c) { const want = i ? Math.round(w(id)) : 0; r = Math.max(r + 1, want < 1e3 ? Math.min(want, r + 4) : 0); pos[id] = { c: i, r }; } });
  return pos;
}
function graph(f, T) {
  const all = D.M.quests, chain = f.scope === 'chain' && all[ui.chain]; let ids;
  if (chain) { ids = new Set(L.ancestors(D.M, [ui.chain])); const s = [ui.chain]; while (s.length) for (const n of D.M.next[s.pop()] || []) if (!ids.has(n)) { ids.add(n); s.push(n); } }
  else ids = f.scope === 'kappa' ? D.kappa : f.scope === 'lk' ? D.lk : new Set(Object.values(all).filter(x => x.trader === (f.trader || T[0])).map(x => x.id));
  const list = [...ids].filter(i => all[i] && D.st[i].s !== 'hidden'), pos = layout(list, all), H = f.horizontal, W = 196, h = 46, gx = H ? 60 : 16, gy = H ? 14 : 54;
  const xy = i => (H ? [pos[i].c * (W + gx), pos[i].r * (h + gy)] : [pos[i].r * (W + gx), pos[i].c * (h + gy)]);
  let mx = 0, my = 0; for (const i of list) { const [x, y] = xy(i); mx = Math.max(mx, x + W); my = Math.max(my, y + h); }
  const edges = list.flatMap(i => all[i].reqs.filter(r => pos[r.id]).map(r => { const [ax, ay] = xy(r.id), [bx, by] = xy(i), a = H ? [ax + W, ay + h / 2] : [ax + W / 2, ay + h], b = H ? [bx, by + h / 2] : [bx + W / 2, by], m = H ? `${(a[0] + b[0]) / 2},${a[1]} ${(a[0] + b[0]) / 2},${b[1]}` : `${a[0]},${(a[1] + b[1]) / 2} ${b[0]},${(a[1] + b[1]) / 2}`; return `<path d="M${a} C${m} ${b}" class="${D.st[r.id].s === 'done' ? 'ok' : ''}"/>`; }));
  const done = list.filter(i => D.st[i].s === 'done').length, sel = ui.node && all[ui.node];
  return `<div class="filters">${seg('gscope', f.scope, [['trader', 'Trader'], ['kappa', 'Kappa path'], ['lk', 'Lightkeeper path'], ...(all[ui.chain] ? [['chain', 'Chain']] : [])])}<button data-a="gdir">${H ? 'Top to bottom' : 'Left to right'}</button><button data-a="gzoom" data-d="-1" aria-label="Smaller">−</button><button data-a="gzoom" data-d="1" aria-label="Larger">+</button><span class="dim">${chain ? `Chain around “${esc(chain.name)}”: ` : ''}${done} of ${many(list.length, 'quest', 'quests')} completed</span></div>
  ${list.length ? `<div class="graph" tabindex="0" aria-label="Quest graph, scrollable"><svg width="${(mx + 4) * f.zoom}" height="${(my + 4) * f.zoom}" viewBox="-2 -2 ${mx + 4} ${my + 4}">${edges.join('')}${list.map(i => { const [x, y] = xy(i), n = all[i].name; return `<g class="node ${D.st[i].s} ${ui.node === i ? 'sel' : ''}" data-node="${i}" tabindex="0" role="button" aria-label="${esc(n)}, ${STATUS[D.st[i].s]}" transform="translate(${x},${y})"><rect width="${W}" height="${h}" rx="5"/><text x="9" y="19">${esc(n.length > 27 ? n.slice(0, 26) + '…' : n)}</text><text x="9" y="36" class="sub">${STATUS[D.st[i].s]}${all[i].level ? `, Level ${all[i].level}` : ''}</text></g>`; }).join('')}</svg></div>` : '<p class="empty">There are no quests for this selection.</p>'}
  ${sel ? `<div class="list" style="margin-top:14px">${questCard(sel, { open: true })}</div>` : '<p class="small dim" style="margin-top:8px">Click a quest to see all details.</p>'}`;
}

/** Merkt die Scrollposition des Graphen ueber Neuzeichnen hinweg. */
let gs = [0, 0]; export const before = () => { const g = $('.graph'); if (g) gs = [g.scrollLeft, g.scrollTop]; };
export const mount = () => { const g = $('.graph'); if (g) [g.scrollLeft, g.scrollTop] = gs; };
export function show(id) { ui.focus = id; ui.scroll = 'q-' + id; const f = q(); if (f.view === 'graph') f.view = 'list'; }

const setQ = (k, v, r) => { q()[k] = v; ui.limit = 60; r('save'); };
export const act = {
  filter: (d, e, r) => setQ('filter', d.f, r), qview: (d, e, r) => setQ('view', d.v, r), qdir: (d, e, r) => setQ('dir', -q().dir, r), more: (d, e, r) => { ui.limit += 120; r(); }, unfocus: (d, e, r) => { ui.focus = null; r(); },
  gscope: (d, e, r) => { gs = [0, 0]; setQ('scope', d.v, r); }, gdir: (d, e, r) => setQ('horizontal', !q().horizontal, r), gzoom: (d, e, r) => setQ('zoom', Math.max(0.4, Math.min(1.6, q().zoom + 0.2 * +d.d)), r), node: (d, e, r) => { ui.node = d.node; r(); },
  chain: (d, e, r) => { ui.chain = ui.node = d.q; gs = [0, 0]; Object.assign(q(), { view: 'graph', scope: 'chain' }); r('tab', 'quests'); },
  presetadd: (d, e, r) => { const n = $('#presetname').value.trim(); if (!n) { $('#presetname').focus(); return; } S.presets.push({ name: n, f: { ...q(), search: '' } }); r('save'); }, preset: (d, e, r) => { S.view.q = { ...q(), ...S.presets[d.i].f }; r('save'); }, presetdel: (d, e, r) => { S.presets.splice(+d.i, 1); r('save'); },
  hideq: (d, e, r) => { const h = per('hiddenQ', []), i = h.indexOf(d.q); i < 0 ? h.push(d.q) : h.splice(i, 1); r('calc'); }, unhideall: (d, e, r) => { S.hiddenQ[mode()] = []; r('calc'); },
  qreset: (d, e, r) => { const x = D.M.quests[d.q]; edit(`Counters reset: ${x.name}`, x.objectives.filter(o => D.prog[o.id]).map(o => ['prog', o.id, undefined]), false); toast('Counters reset', true); r('calc'); },
};
export const chg = {
  qf: (d, e, r) => setQ(d.k, e.value, r), qb: (d, e, r) => setQ(d.k, e.checked, r),
  qkind: (d, e, r) => { const k = q().kinds.filter(x => x !== d.k); if (e.checked) k.push(d.k); if (!k.length) { e.checked = true; return; } setQ('kinds', k, r); },
};
