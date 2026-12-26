// Figuren-Route: Fundorte der Tarko-Figuren als zusaetzliche Stationen, Auswahl der Figuren, Vorschau mit Screenshots.
import * as L from './logic.js';
import { S, D, ui, mode, mpref, nextRaid } from './core.js';
import { FIGS, CLASSES, FIGSPOTS, BUILDINGS, imgUrl, imgPage } from './figurines.js';
import { floorAt } from './mapview.js';
import { $, esc, many, num, icon, opt } from './ui.js';

const ALL = Object.keys(FIGS), CONTAINERS = ['dead-scav', 'plastic-suitcase', 'duffle-bag'];
const wanted = f => !mpref('figsOff').includes(f), nameOf = f => FIGS[f][0], figsOf = s => Object.keys(s.figs);
const cache = {};
/** Alle bekannten Fundorte einer Karte. */
export const spotsOf = key => (cache[key] ||= (FIGSPOTS[key] || []).map((s, i) => ({ ...s, id: `fg:${key}:${s.p ? `${s.p.x},${s.p.z}` : 'n' + i}` })));
const chosen = key => spotsOf(key).filter(s => figsOf(s).some(wanted));
const lacks = s => !!s.key && D.ctx.without.has(s.key), checked = s => !!nextRaid().figs[s.id];
const active = key => chosen(key).filter(s => s.p && !checked(s) && !lacks(s));

const inside = (s, [, x1, z1, x2, z2, top = 1e9]) => !!s.p && s.p.x >= x1 && s.p.x <= x2 && s.p.z >= z1 && s.p.z <= z2 && s.p.y <= top;
/** Fundorte zu Stationen: je Gebaeude eine, sonst jeder Ort fuer sich. Der Ankerpunkt eines Gebaeudes ist sein mittlerer Fundort und bleibt gleich, egal was abgewaehlt ist. */
export function placesOf(key, spots) {
  const out = [], by = new Map();
  for (const s of spots) {
    const i = (BUILDINGS[key] || []).findIndex(b => inside(s, b)); if (i < 0) { out.push({ id: s.id, hint: s.hint, p: s.p, spots: [s] }); continue; }
    let g = by.get(i);
    if (!g) {
      const b = BUILDINGS[key][i], l = spotsOf(key).filter(x => inside(x, b)), mid = k => l.reduce((n, x) => n + x.p[k], 0) / l.length, d = x => Math.hypot(x.p.x - mid('x'), x.p.z - mid('z'));
      by.set(i, g = { id: `fg:${key}:b${i}`, hint: b[0], p: l.slice().sort((a, c) => d(a) - d(c))[0].p, spots: [], building: true }); out.push(g);
    }
    g.spots.push(s);
  }
  for (const g of by.values()) g.spots.sort((a, b) => a.p.y - b.p.y);
  return out;
}
const placeById = id => { const key = id.split(':')[1]; return placesOf(key, active(key)).find(g => g.id === id); };

let last = {};
/** Laufweg des Plans: Quests und, wenn gewaehlt, die Figuren dazwischen. extra und minutes: was die Figuren zusaetzlich kosten. */
export function wayOf(p, key, shown) {
  const own = p.route.order.filter(s => shown(s.stop.q)); if (!mpref('figs')) return { order: own, figs: [], extra: 0, minutes: 0 };
  const list = active(key), from = D.live?.key === key ? D.me : undefined, sig = [key, mpref('figMax'), mpref('hide').join(), list.map(s => s.id).join()].join('|');
  if (last.p === p && last.sig === sig) return last.way;
  const stops = placesOf(key, list).map(g => ({ fig: g, o: { type: 'figurine' }, q: null, points: [g.p] })), r = L.withFigures(own, stops, from, mpref('figMax'));
  const figs = r.pick.flatMap(x => x.fig.spots), way = { order: r.order, figs, extra: r.extra, minutes: r.extra * 1.35 / (mode() === 'pve' ? 110 : 85) + figs.length * 0.4 };
  last = { p, sig, way }; return way;
}
/** Markierung auf der Karte. */
export const figGroup = g => ({ id: g.id, fig: g, count: g.spots.length, q: null, p: g.p, kind: 'fig', exit: false, objs: [], alts: [], areas: [], mates: [], mine: true, title: g.building ? `${g.hint}: ${many(g.spots.length, 'figurine spot', 'figurine spots')}` : `Figurine spot: ${g.hint}` });
/** Schluessel fuer verschlossene Fundorte der Route und abgewaehlte, durch die Orte wegfallen. */
export function figKeys(way, key) {
  const m = new Map(); for (const s of way.figs) if (s.key) m.set(s.key, [...(m.get(s.key) || []), s.hint]);
  return { keys: [...m].map(([id, l]) => ({ id, spots: l })), lack: mpref('figs') ? chosen(key).filter(s => s.p && !checked(s) && lacks(s)).map(s => ({ item: s.key, q: { name: 'Figurine spot: ' + s.hint } })) : [] };
}

const thumbs = (s, only) => figsOf(s).filter(f => !only || wanted(f)).flatMap(f => s.figs[f].map(i => [f, i]));
const shotsOf = s => [...thumbs(s), ...(s.maps || []).map(i => ['', i])];
const shotBtn = s => { const n = shotsOf(s).length; return n ? `<button class="mini" data-a="fshot" data-f="${esc(s.id)}" data-i="0">${many(n, 'image', 'images')}</button>` : '<span class="small dim">no image</span>'; };
const names = s => figsOf(s).map(f => (wanted(f) ? esc(nameOf(f)) : `<span class="dim">${esc(nameOf(f))}</span>`)).join(', ');
const placeRow = g => (g.fig.building ? `<div class="obj figrow"><button class="no fig" data-a="fpop" data-f="${esc(g.id)}" title="Show on the map" aria-label="Show ${esc(g.fig.hint)} on the map">${g.n}</button><span class="t"><b>${esc(g.fig.hint)}</b> <span class="small dim">${many(g.fig.spots.length, 'spot', 'spots')}</span></span><span></span></div><div class="figsub">${g.fig.spots.map(s => row(s, '', null, true)).join('')}</div>` : row(g.fig.spots[0], g.n));
const row = (s, n, btn, sub) => `<div class="obj figrow">${n ? `<button class="no fig" data-a="fpop" data-f="${esc(s.id)}" title="Show on the map" aria-label="Show spot ${n} on the map">${n}</button>` : sub ? '<span></span>' : '<span class="no none" title="No exact location known">–</span>'}<span class="t">${esc(s.hint)}<span class="small dim block">${names(s)}${s.key ? ` · needs ${esc(D.M.item(s.key))}` : ''}</span></span>${btn || shotBtn(s)}</div>`;

function types(key) {
  const here = f => spotsOf(key).filter(s => s.figs[f]).length;
  return `<div class="three figtypes">${Object.entries(CLASSES).map(([c, n]) => {
    const l = ALL.filter(f => FIGS[f][1] === c), k = l.filter(wanted).length;
    return `<div><label class="row"><input type="checkbox" data-a="figc" data-c="${c}" ${k === l.length ? 'checked' : ''} ${k && k < l.length ? 'data-mixed' : ''}><b>${n} (${k}/${l.length})</b></label>${l.map(f => `<label class="row ${here(f) ? '' : 'dim'}"><input type="checkbox" data-a="fig" data-f="${f}" ${wanted(f) ? 'checked' : ''}>${icon(FIGS[f][2])}<span>${esc(nameOf(f))} <span class="small dim">${here(f) || 'not here'}</span></span></label>`).join('')}</div>`;
  }).join('')}</div>`;
}
/** Bereich unter der Karte: Haken, Umfang, Auswahl der Figuren, Liste der Orte. */
export function viewFigs(p, key, way, gs) {
  const on = mpref('figs'), all = spotsOf(key), head = `<label class="row"><input type="checkbox" data-a="mprefc" data-k="figs" ${on ? 'checked' : ''}><span><b>Add figurine route</b><span class="small dim block">${all.length ? `Works the ${many(all.length, 'known Tarko figurine spot', 'known Tarko figurine spots')} of this map into your route.` : 'No fixed figurine spots are known for this map yet.'}</span></span></label>`;
  if (!on || !all.length) return `<div class="panel figs">${head}</div>`;
  const k = ALL.filter(wanted).length, list = gs.filter(g => g.kind === 'fig'), open = active(key), far = open.length - way.figs.length, none = chosen(key).filter(s => !s.p), done = all.filter(checked), total = Math.round(p.minutes + way.minutes), loot = CONTAINERS.every(c => mpref('loot').includes(c));
  return `<div class="panel figs">${head}
    <p class="small figsum"><b>${many(way.figs.length, 'spot', 'spots')}</b> on the route, +${num(Math.round(way.extra))} m, ≈ +${Math.round(way.minutes)} min${total > D.M.info[key].minutes ? `<span class="mark-warn block">≈ ${total} min in total, longer than the raid (${D.M.info[key].minutes} min). Pick fewer figurines or a shorter detour.</span>` : ''}${far ? `<span class="dim block">${many(far, 'spot is', 'spots are')} too far off your route.</span>` : ''}</p>
    <div class="filters"><label>Detour per spot <select data-a="mpref" data-k="figMax">${opt(0, 'Any, take all spots', mpref('figMax'))}${opt(50, 'Up to 50 m', mpref('figMax'))}${opt(150, 'Up to 150 m', mpref('figMax'))}${opt(400, 'Up to 400 m', mpref('figMax'))}</select></label>${done.length ? `<button data-a="fback">Bring back ${many(done.length, 'checked spot', 'checked spots')}</button>` : ''}</div>
    <details data-key="figtypes"><summary>Which figurines: ${k === ALL.length ? `all ${k}` : `${k} of ${ALL.length}`}</summary>${types(key)}</details>
    ${list.length || none.length ? `<details data-key="figlist"><summary>Spots in walking order (${way.figs.length}${list.length < way.figs.length ? ` in ${many(list.length, 'place', 'places')}` : ''})</summary>${list.map(placeRow).join('')}${none.length ? `<p class="small dim psub">Described in the wiki, but not located on the map</p>${none.map(s => row(s)).join('')}` : ''}</details>` : ''}
    <p class="small dim">Which figurine lies there, if any, is random. Most can also be in dead Scavs, plastic suitcases and duffle bags. <button class="link" data-a="fcont">${loot ? 'Hide' : 'Show'} these containers on the map</button></p></div>`;
}

const shotGrid = (s, l) => `<div class="figshots">${l.map(([f, i], j) => `<button data-a="fshot" data-f="${esc(s.id)}" data-i="${j}" class="${f && !wanted(f) ? 'faint' : ''}" title="Enlarge"><img loading="lazy" referrerpolicy="no-referrer" alt="${esc(f ? nameOf(f) + ' figurine at this spot' : 'Overview map')}" src="${esc(imgUrl(i, 320))}"><span>${esc(f ? nameOf(f) : 'Overview map')}</span></button>`).join('')}</div>`;
/** Vorschau eines Gebaeudes: alle Fundorte nach Etage. */
function buildingPop(g, n) {
  const key = g.id.split(':')[1], floors = [...new Set(g.spots.map(s => floorAt(key, s.p)))];
  // Der Name des Gebaeudes steht schon oben.
  const own = s => { const t = s.hint.startsWith(g.hint + ', ') ? s.hint.slice(g.hint.length + 2) : s.hint; return t[0].toUpperCase() + t.slice(1); };
  return `<div class="qhead"><div class="ptitle"><h3>${n ? n + ' · ' : ''}${esc(g.hint)}</h3><p class="small dim">${many(g.spots.length, 'figurine spot', 'figurine spots')}</p></div><button class="x" data-close aria-label="Close preview">×</button></div>
    ${floors.map(f => `${f && floors.length > 1 ? `<h4 class="figfloor">${esc(f)}</h4>` : ''}${g.spots.filter(s => floorAt(key, s.p) === f).map(s => `<div class="figspot"><div class="qhead"><p class="small">${esc(own(s))}${s.key ? `<span class="dim block">Key: ${esc(D.M.item(s.key))}</span>` : ''}</p><button class="mini" data-a="fseen" data-f="${esc(s.id)}" title="Leave this spot out until your next raid is over">Checked</button></div>${shotsOf(s).length ? shotGrid(s, shotsOf(s)) : `<p class="small dim">${names(s)}, no image</p>`}</div>`).join('')}`).join('')}
    <div class="acts"><button class="go" data-a="fseen" data-f="${esc(g.id)}" title="Leave the whole building out until your next raid is over">Checked everything here</button></div>`;
}
/** Vorschau eines Fundorts auf der Karte. */
export function figPop(id, n) {
  const g = placeById(id); if (g?.building) return buildingPop(g, n);
  const s = spotsOf(id.split(':')[1]).find(x => x.id === id); if (!s) return '<button data-close>Close</button>'; const l = shotsOf(s);
  return `<div class="qhead"><div class="ptitle"><h3>${n ? n + ' · ' : ''}Figurine spot</h3><p class="small">${esc(s.hint)}</p><p class="small dim">${s.near ? 'Marker is approximate, the images show the exact place' : 'Exact room or building'}${s.key ? `<br>Key: ${esc(D.M.item(s.key))}` : ''}</p></div><button class="x" data-close aria-label="Close preview">×</button></div>
    ${l.length ? shotGrid(s, l) : '<p class="small dim">The wiki has no image of this spot.</p>'}
    ${figsOf(s).some(f => !s.figs[f].length) ? `<p class="small dim">Without an image: ${figsOf(s).filter(f => !s.figs[f].length).map(nameOf).map(esc).join(', ')}</p>` : ''}
    <div class="acts"><button class="go" data-a="fseen" data-f="${esc(id)}" title="Leave this spot out until your next raid is over">Checked this spot</button></div>`;
}

/** Screenshot gross anzeigen, mit Pfeilen durch alle Bilder des Orts. */
function openShot(id, i) {
  const s = spotsOf(id.split(':')[1]).find(x => x.id === id), l = s ? shotsOf(s) : []; if (!l.length) return;
  const d = document.createElement('dialog'); d.className = 'shot'; d.setAttribute('aria-label', 'Screenshot of the figurine spot');
  const draw = () => {
    const [f, img] = l[i = (i + l.length) % l.length];
    d.innerHTML = `<div class="qhead"><div><h3>${esc(f ? nameOf(f) + ' figurine' : 'Overview map')}</h3><p class="small dim">${esc(s.hint)}</p></div><button class="x" data-x aria-label="Close">×</button></div><img referrerpolicy="no-referrer" alt="${esc(s.hint)}" src="${esc(imgUrl(img, 1600))}"><div class="acts">${l.length > 1 ? `<button data-step="-1">‹ Previous</button><span class="small">${i + 1} of ${l.length}</span><button data-step="1">Next ›</button>` : ''}<a class="small" href="${esc(imgPage(img))}" target="_blank" rel="noreferrer">Image: Escape from Tarkov Wiki ↗</a></div>`;
  };
  d.onclick = e => { const b = e.target.closest('[data-step]'); if (b) { i += +b.dataset.step; draw(); d.querySelector(`[data-step="${b.dataset.step}"]`)?.focus(); } else if (e.target === d || e.target.closest('[data-x]')) d.close(); };
  d.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { i += k; draw(); e.preventDefault(); } };
  d.onclose = () => d.remove(); draw(); document.body.append(d); d.showModal();
}
export const mixed = () => document.querySelectorAll('[data-mixed]').forEach(i => { i.indeterminate = true; });

const setOff = (l, val) => { S.map.figsOff = [...mpref('figsOff').filter(f => !l.includes(f)), ...(val ? [] : l)]; };
export const act = {
  fpop: (d, el, r) => { const s = placeById(d.f); if (!s) return; ui.pop = { id: s.id, n: el.textContent, p: s.p, map: d.f.split(':')[1] }; r(); $('#map')?.scrollIntoView({ block: 'nearest' }); },
  fseen: (d, el, r) => { for (const s of placeById(d.f)?.spots || [{ id: d.f }]) nextRaid().figs[s.id] = Date.now(); if (ui.pop?.id === d.f) ui.pop = null; const top = $('.qpop')?.scrollTop; r('save'); const e = $('.qpop'); if (e && top) e.scrollTop = top; }, fback: (d, el, r) => { nextRaid().figs = {}; r('save'); },
  fshot: d => openShot(d.f, +d.i),
  fcont: (d, el, r) => { const l = mpref('loot'), on = CONTAINERS.every(c => l.includes(c)); S.map.loot = [...l.filter(c => !CONTAINERS.includes(c)), ...(on ? [] : CONTAINERS)]; r('save'); },
};
export const chg = { fig: (d, el, r) => { setOff([d.f], el.checked); r('save'); }, figc: (d, el, r) => { setOff(ALL.filter(f => FIGS[f][1] === d.c), el.checked); r('save'); } };
