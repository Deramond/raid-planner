// Gegenstaende: Bedarf aus Quests und Hideout, Nachschlagen mit Behalten-oder-Verkaufen.
import { D, S, ui, edit, needsAll, loadItems } from './core.js';
import * as P from './progress.js';
import { esc, num, many, icon, seg, opt, traderName, ext, toast, dur } from './ui.js';

const DEF = { tab: 'need', scope: 'active', src: 'all', fir: 'all', done: false, kappa: false, next: true, sort: 'open', group: true, grid: false, search: '', find: '' };
export const v = () => (S.view.items = { ...DEF, ...S.view.items });

export function view() {
  const f = v();
  return `<div class="filters">${seg('it', f.tab, [['need', 'Needed'], ['find', 'Look up']])}</div>${f.tab === 'find' ? finder(f) : needs(f)}`;
}
function needs(f) {
  let l = P.itemNeeds(D, S, { scope: f.scope, src: f.src, next: f.next }).filter(n => (f.fir === 'all' || n.fir === (f.fir === 'yes')) && (!f.kappa || n.kappa) && (f.done || n.have < n.n));
  const s = f.search.toLowerCase(); if (s) l = l.filter(n => n.items.some(i => D.M.item(i).toLowerCase().includes(s)));
  const g = P.groupNeeds(l, f.group), open = e => e.n - e.have, nm = e => D.M.item(e.items[0]);
  g.sort({ open: (a, b) => open(b) - open(a), name: (a, b) => nm(a).localeCompare(nm(b), 'en'), near: (a, b) => (b.have / b.n) - (a.have / a.n) || open(a) - open(b), uses: (a, b) => b.uses.length - a.uses.length }[f.sort]);
  const chk = (k, t) => `<label><input type="checkbox" data-a="ib" data-k="${k}" ${f[k] ? 'checked' : ''}> ${t}</label>`, sel = (k, t, o) => `<select data-a="is" data-k="${k}" aria-label="${t}">${o.map(([a, b]) => opt(a, b, f[k])).join('')}</select>`;
  const quests = l.filter(n => n.kind === 'quest').length;
  return `<div class="filters"><input type="search" data-a="isearch" placeholder="Search item" aria-label="Search item" value="${esc(f.search)}">${sel('src', 'Source', [['all', 'Quests and hideout'], ['quest', 'Quests only'], ['hideout', 'Hideout only']])}${sel('scope', 'Quests', [['active', 'Active quests'], ['soon', 'Active and available'], ['all', 'All open quests']])}${sel('fir', 'Origin', [['all', 'Any origin'], ['yes', 'Found in raid only'], ['no', 'Not found in raid only']])}${sel('sort', 'Sort order', [['open', 'Most missing'], ['near', 'Almost complete'], ['uses', 'Most uses'], ['name', 'Name']])}</div>
  <div class="filters">${chk('group', 'Group identical items')}${chk('next', 'Hideout: next level only')}${chk('kappa', 'Kappa only')}${chk('done', 'Show completed')}${chk('grid', 'Tiles')}<span class="dim">${many(g.length, 'item', 'items')}, ${quests} for quests, ${l.length - quests} for the hideout</span></div>
  ${g.length ? `<div class="${f.grid ? 'tiles' : 'list'}">${g.slice(0, ui.limit * 3).map(e => (f.grid ? tile(e) : row(e))).join('')}</div>${g.length > ui.limit * 3 ? '<p style="margin-top:14px"><button data-a="more">Show more</button></p>' : ''}` : '<p class="empty">Nothing missing with these filters.</p>'}`;
}
const btns = e => { const k = esc(e.uses.map(u => u.id).join(',')); if (e.n > 500) return `<span class="cnt"><b>${num(e.have)}/${num(e.n)}</b><button data-a="book" data-ids="${k}" data-d="all" aria-label="Have all">✓</button></span>`; return `<span class="cnt"><button data-a="book" data-ids="${k}" data-d="-1" aria-label="Take one back">−</button><b>${num(e.have)}/${num(e.n)}</b><button data-a="book" data-ids="${k}" data-d="1" aria-label="Found one">+</button><button data-a="book" data-ids="${k}" data-d="all" aria-label="Have all">✓</button></span>`; };
const useName = u => (u.kind === 'quest' ? `<button class="link" data-a="goto" data-q="${u.q.id}">${esc(u.q.name)}</button>${u.place ? ' <span class="dim">(bring along)</span>' : ''}` : `<button class="link" data-a="gostation" data-id="${u.station.id}">${esc(u.station.name)} level ${u.level}</button>`);
export function row(e) {
  const c = e.items.length === 1 && D.M.craft[e.items[0]], can = c && c.filter(x => (D.hideout[x.station]?.level || 0) >= x.level).length;
  return `<div class="quest"><div class="item">${icon(e.items[0])}<div><h3>${esc(D.M.item(e.items[0]))}${e.items.length > 1 ? ` <span class="dim small">or ${e.items.length - 1} others</span>` : ''}</h3>${e.firLeft ? `<span class="tag warn">${num(e.firLeft)}× found in raid</span> ` : ''}${c ? `<span class="tag ${can ? 'ok' : ''}">${can ? 'craftable' : 'craftable after upgrade'}</span>` : ''}</div>${btns(e)}</div>
    ${e.items.length > 1 ? `<details data-key="alt:${e.key}"><summary class="small">All that fit</summary><p class="small dim">${e.items.map(i => esc(D.M.item(i))).join(', ')}</p></details>` : ''}${e.uses.map(u => `<div class="small lrow"><span>${useName(u)}${u.fir ? ' <span class="tag warn">found in raid</span>' : ''}</span><span class="dim">${num(u.have)}/${num(u.n)}</span></div>`).join('')}<p><button class="link small" data-a="look" data-i="${e.items[0]}">Price and uses</button></p></div>`;
}
const tile = e => `<div class="tilebox" title="${esc(D.M.item(e.items[0]))}">${icon(e.items[0])}<span class="small">${esc(D.M.item(e.items[0]))}</span>${btns(e)}</div>`;

/* ---------- Nachschlagen ---------- */
const TYPES = { noFlea: 'not tradable on the flea market' };
function finder(f) {
  if (!D.M.items) { loadItems().then(() => ui.redraw(), () => { ui.itemErr = true; ui.redraw(); }); return ui.itemErr ? '<p class="empty">The item list could not be loaded.</p>' : '<p class="loading">Loading items …</p>'; }
  const s = f.find.trim().toLowerCase(), hit = ui.item && D.M.items[ui.item];
  const list = s.length > 1 ? searchItems(s, 24) : [];
  return `<div class="filters"><input type="search" data-a="ifind" placeholder="Name or short name, e.g. LEDX" aria-label="Look up item" value="${esc(f.find)}"></div>
  ${list.length ? `<div class="chips">${list.map(i => `<button data-a="look" data-i="${i.id}" class="${ui.item === i.id ? 'on' : ''}">${icon(i.id)}${esc(i.name)}</button>`).join('')}</div>` : s.length > 1 ? '<p class="dim">Nothing found.</p>' : ''}
  ${hit ? detail(hit) : '<p class="empty">Search for an item to see whether you should keep it.</p>'}`;
}
export const searchItems = (s, n) => { const o = []; for (const i of Object.values(D.M.items || {})) { const a = i.name.toLowerCase(), b = i.short.toLowerCase(); if (i.types.includes('preset')) continue; const r = b === s ? 0 : a.startsWith(s) || b.startsWith(s) ? 1 : a.includes(s) ? 2 : 9; if (r < 9) o.push([r, i]); } return o.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, n).map(x => x[1]); };
export function verdict(id) {
  const k = P.keepVerdict(id, needsAll()), n = k.fir + k.any;
  return { ...k, text: n ? `Keep: ${[k.fir && `${num(k.fir)}× found in raid`, k.any && `${num(k.any)}× any origin`].filter(Boolean).join(' and ')}` : k.alt.length ? 'Can be kept: fits a task with a choice of items' : 'Not needed, can go' };
}
function detail(i) {
  const k = verdict(i.id), crafts = D.M.craft[i.id] || [], used = D.M.crafts.filter(c => c.requiredItems.some(r => r.item === i.id)), bart = D.M.barters.filter(b => b.offeredItem?.item === i.id), bused = D.M.barters.filter(b => (b.requiredItems || []).some(r => r.item === i.id)), rew = Object.values(D.M.quests).filter(q => (q.finish.items || []).some(x => x.item === i.id) && D.st[q.id].s !== 'hidden');
  const st = id => D.M.hideout.find(s => s.id === id)?.name || 'Station', L = (t, a, fn) => (a.length ? `<details data-key="d:${t}"><summary>${t} (${a.length})</summary>${a.slice(0, 40).map(fn).join('')}</details>` : ''), names = a => a.map(r => `${num(r.count)}× ${esc(D.M.item(r.item))}`).join(', ');
  return `<section class="panel detail"><div class="item">${icon(i.id)}<div><h2 style="margin:0">${esc(i.name)}</h2><p class="small dim">${esc(i.short)}, ${many(i.slots, 'slot', 'slots')}${i.types.includes('noFlea') ? ', ' + TYPES.noFlea : i.flea ? `, flea market from level ${i.flea}` : ''}</p></div>${ext(i.wiki, 'Wiki')}</div>
    <p class="verdict ${k.fir + k.any ? 'keep' : ''}">${k.text}</p>${k.mine.map(n => `<div class="small lrow"><span>${useName(n)}</span><span class="dim">${num(n.have)}/${num(n.n)}${n.fir ? ', found in raid' : ''}</span></div>`).join('')}
    <p style="margin-top:8px">${i.sell ? `Best trader price: <b>${num(i.sell.p)} ₽</b> at ${esc(traderName(i.sell.t))}${i.slots > 1 ? ` (${num(Math.round(i.sell.p / i.slots))} ₽ per slot)` : ''}` : 'Traders do not buy this.'}</p>${!i.types.includes('noFlea') && (i.avg || i.low) ? `<p class="small">Flea market: ${i.avg ? `<b>${num(i.avg)} ₽</b> on average over 24 hours` : `last seen from ${num(i.low)} ₽`}${i.avg && i.low ? `, lowest offer ${num(i.low)} ₽` : ''}</p>` : ''}
    ${i.buy.length ? `<p class="small">Buy: ${i.buy.map(b => `${esc(traderName(b.t))} LL${b.l}, ${num(b.p)} ₽${b.q ? ` (after ${esc(D.M.quests[b.q]?.name || 'a quest')})` : ''}`).join('; ')}</p>` : ''}
    ${L('Craft', crafts, c => `<p class="small">${esc(st(c.station))} level ${c.level}, ${dur(c.time)}: ${names(c.needs)}</p>`)}${L('Barter', bart, b => `<p class="small">${esc(traderName(b.trader))} LL${b.minTraderLevel || 1}: ${names(b.requiredItems)}</p>`)}${L('Used in crafts', used, c => `<p class="small">${esc(st(c.station))} level ${c.level}: ${num(c.productItem.count)}× ${esc(D.M.item(c.productItem.item))}</p>`)}${L('Used in barters', bused, b => `<p class="small">${esc(traderName(b.trader))} LL${b.minTraderLevel || 1}: ${esc(D.M.item(b.offeredItem.item))}</p>`)}${L('Reward from quests', rew, q => `<p class="small"><button class="link" data-a="goto" data-q="${q.id}">${esc(q.name)}</button></p>`)}</section>`;
}

const area = u => (u.kind === 'quest' ? 'prog' : 'parts');
export const act = {
  it: (d, e, r) => { S.view.items.tab = d.v; r('save'); }, look: (d, e, r) => { ui.item = d.i; v().tab = 'find'; S.view.items.tab = 'find'; r('tab', 'items'); },
  /** Ein Fund wird auf den dringendsten offenen Bedarf gebucht. */
  book: (d, e, r) => {
    const ids = d.ids.split(','), uses = P.itemNeeds(D, S, { scope: 'all' }).filter(n => ids.includes(n.id)); if (!uses.length) return;
    const name = D.M.item(uses[0].items[0]);
    if (d.d === 'all') edit(`${name} complete`, uses.map(u => [area(u), u.id, u.n]), false);
    else { const u = P.nextOpenNeed(uses, d.d < 0); if (!u) return; const n = u.have + +d.d; edit(`${name} for ${u.kind === 'quest' ? u.q.name : u.station.name}: ${num(n)} of ${num(u.n)}`, [[area(u), u.id, n || undefined]], false); }
    toast(`${name} booked`, true); r('calc');
  },
};
const set = (k, x, r) => { v(); S.view.items[k] = x; ui.limit = 60; r('save'); };
export const chg = { is: (d, e, r) => set(d.k, e.value, r), ib: (d, e, r) => set(d.k, e.checked, r) };
export const inp = { isearch: (e, r) => set('search', e.value, r), ifind: (e, r) => set('find', e.value, r) };
