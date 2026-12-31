// Ansicht "Backpack": Rucksack planen, automatisch oder von Hand, mit gezeichnetem Layout.
import { D, S, ui, mode, save, loadItems } from './core.js';
import { GUNCATS, MAXDEPTH, pack, spare, canPut, roomOf, offersOf, cheapest, search } from './bag.js';
import { GUN } from './mapview.js';
import { $, esc, num, many, icon, seg, opt, ext, traderName, toast } from './ui.js';

const DEF = { tab: 'auto', items: [], main: '', bags: 3, rigs: 3, depth: 3, budget: 0, minFree: 0, goal: 'space', trader: true, flea: true, barter: true, any: false, now: false, own: {}, ban: [], man: { main: '', list: [], fix: {} }, kind: 'bag', get: 'all', sort: 'cap', find: '' };
/** Anzahlen mit Knopf "Unlimited"; gespeichert als 'all', denn JSON kennt kein Infinity. */
const COUNTS = ['bags', 'rigs', 'depth'], count = x => (x === 'all' ? Infinity : x);
const v = () => {
  const o = S.view.bag; if (o && !o.v) for (const k of ['bags', 'rigs']) if (o[k] === 2) o[k] = 3; // die Vorgabe war anfangs 2
  return S.view.bag = { ...structuredClone(DEF), ...o, v: 1 };
};
const own = () => (v().own[mode()] ??= {});
/** Uebliche Masse zum schnellen Eintragen. */
const SIZES = [['Pistol', 2, 1], ['Compact SMG', 3, 2], ['Carbine', 4, 2], ['Rifle', 5, 2], ['Long rifle', 6, 2], ['Sniper rifle', 7, 2]];
const rub = n => `${num(Math.round(n))} ₽`, size = (w, h) => `${w}×${h}`, uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const LETTER = i => String.fromCharCode(65 + i);
let err = false, find = '', memo = {}, res = null, pick = '', sel = '', turn = 0;

/* ---------- Daten ---------- */
/** Alle Rucksaecke und Westen mit Bezugsquellen; neu berechnet, sobald sich Spieldaten oder Profil aendern. */
function boxes() {
  const key = [mode(), D.M.itemsAt, D.prof.level, JSON.stringify(D.prof.traders), D.done].join(); if (memo.key === key && memo.items === D.M.items) return memo.list;
  const ctx = { items: D.M.items, st: D.st, traders: D.prof.traders, level: D.prof.level, minFlea: D.M.flea?.minPlayerLevel, barters: D.M.barters }, bag = '5448e53e4bdc2d60728b4567';
  const list = Object.values(D.M.items).filter(i => i.grids?.length).map(i => ({ id: i.id, name: i.name, short: i.short, k: i.cats.includes(bag) ? 'bag' : 'rig', armor: i.types.includes('armor'), w: i.w, h: i.h, kg: i.kg, cats: i.cats, grids: i.grids, wiki: i.wiki, cap: i.grids.reduce((s, g) => s + g.width * g.height, 0), offers: offersOf(i, ctx) }));
  memo = { key, items: D.M.items, list, by: Object.fromEntries(list.map(b => [b.id, b])), guns: Object.values(D.M.items).filter(i => i.gun).sort((a, b) => a.name.localeCompare(b.name, 'en')) }; return list;
}
const box = id => { boxes(); return memo.by[id]; };
/** Gespeicherten Eintrag zu einem packbaren Teil machen. Behaelter holen Masse und Faecher immer frisch aus den Spieldaten. */
const part = x => { const b = x.k === 'bag' || x.k === 'rig' ? box(x.id) : null; return b ? { ...b, u: x.u } : { u: x.u, k: x.k, id: x.id || '', name: x.name, w: x.w, h: x.h, cats: x.k === 'gun' ? GUNCATS : GUNCATS.slice(-1) }; };
const units = l => l.flatMap((x, i) => Array.from({ length: x.n }, (_, j) => part({ ...x, u: `i${i}_${j}` })));
const pictureOf = t => (t.k === 'gun' ? D.M.items[t.id]?.gun?.img : t.id);

/* ---------- Layout zeichnen ---------- */
function item(t, at, letter, hand) {
  const r = at[4], w = r ? t.h : t.w, h = r ? t.w : t.h, img = pictureOf(t), b = `--w:${t.w};--h:${t.h}`;
  return `<button class="bitem ${t.k}${sel === t.u && hand ? ' sel' : ''}" ${hand ? `data-a="bsel" data-bag="${t.u}"` : 'data-a="bnone" tabindex="-1"'} style="left:calc(${at[2]} * var(--c));top:calc(${at[3]} * var(--c));width:calc(${w} * var(--c));height:calc(${h} * var(--c))" title="${esc(t.name)}, ${size(t.w, t.h)}">${img ? `<img alt="" loading="lazy" draggable="false" class="${r ? 'rot' : ''}" style="${b}" src="https://assets.tarkov.dev/${encodeURIComponent(img)}-grid-image.webp">` : t.k === 'gun' ? `<i class="bgun">${GUN}</i>` : ''}${letter ? `<b class="blet">${letter}</b>` : ''}<span>${esc(t.short || t.name)}${t.grids ? '' : ` ${size(t.w, t.h)}`}</span></button>`;
}
function layout(main, parts, p, hand) {
  const gone = lost([main, ...parts.filter(t => t.grids)]).map(b => b.id), inside = parts.filter(t => t.grids && p.at[t.u]), all = [main], add = u => inside.filter(t => p.at[t.u][0] === u).forEach(t => { all.push(t); add(t.u); }); add(main.u);
  const name = Object.fromEntries(all.map((t, i) => [t.u, LETTER(i)]));
  return `<div class="bagview${hand ? ' hand' : ''}">${all.map(t => {
    const g = p.grids[t.u], used = g.reduce((s, x) => s + x.rows.reduce((a, r) => { for (; r; r &= r - 1) a++; return a; }, 0), 0), at = p.at[t.u], own1 = parts.filter(x => p.at[x.u]?.[0] === t.u);
    return `<section class="bbox ${t === main ? 'main' : t.k}"><header><b class="blet">${name[t.u]}</b><div><h3>${esc(t.name)}</h3><p class="small dim">${t === main ? 'Main backpack, worn' : `${t.k === 'bag' ? 'Backpack' : 'Rig'} inside <b class="blet mini">${name[at[0]]}</b>, takes ${size(t.w, t.h)}`} · ${used} of ${t.cap} slots used${gone.includes(t.id) ? ' <span class="tag bad">Cannot be bought</span>' : ''}</p></div></header>
      <div class="bgrids">${g.map((x, n) => `<div class="bgrid${x.any ? '' : ' only'}" data-c="${t.u}" data-g="${n}" ${x.any ? '' : 'title="Special pocket: not for weapons"'} style="width:calc(${x.w} * var(--c));height:calc(${x.h} * var(--c))">${own1.filter(o => p.at[o.u][1] === n).map(o => item(o, p.at[o.u], name[o.u], hand)).join('')}</div>`).join('')}</div></section>`;
  }).join('')}</div>`;
}
const legend = '<p class="small dim blegend"><span><i class="gun"></i>Weapon</span><span><i class="rig"></i>Rig</span><span><i class="bag"></i>Backpack</span><span><i class="free"></i>Reserved space</span><span>The letter on a rig or backpack leads to its own box with the contents.</span></p>';
function facts(main, parts, p, price) {
  const s = spare(p), inner = parts.filter(t => t.grids && p.at[t.u]), kg = [main, ...inner].reduce((a, t) => a + t.kg, 0), gain = inner.reduce((a, t) => a + roomOf(t) - t.w * t.h, 0);
  return `<p class="facts bfacts"><span><b>${s.free}</b> free slots</span><span><b>${s.free ? size(...s.block) : '–'}</b> largest free block</span><span><b>+${gain}</b> slots by nesting</span><span><b>${price}</b></span><span><b>${kg.toFixed(1)} kg</b> empty bags and rigs</span></p>`;
}

/* ---------- Bezugsquellen ---------- */
const offer = o => {
  const quest = o.q ? `, after “${D.M.quests[o.q]?.name || 'a quest'}”` : '', t = o.k === 'flea' ? `Flea market ${rub(o.p)}${o.ok ? '' : ` (level ${o.l})`}` : o.k === 'barter' ? `Barter ${traderName(o.t)} LL${o.l}${o.p ? `, about ${rub(o.p)}` : ''}${quest}` : `${traderName(o.t)} LL${o.l} ${rub(o.p)}${quest}`;
  return `<span class="tag ${o.ok ? 'ok' : ''}" title="${esc(o.k === 'barter' ? 'Barter for ' + o.need.map(n => `${n.count}× ${D.M.item(n.item)}`).join(', ') : o.ok ? 'You can buy this now' : 'Not available to you yet')}">${esc(t)}</span>`;
};
const none = '<span class="tag bad">Cannot be bought, only found in raid or as a reward</span>', offers = b => b.offers.map(offer).join(' ') || none;
/** Erlaubte Quellen. "All sources" nimmt auch, was es nirgends zu kaufen gibt. */
const srcOf = f => (f.any ? { trader: true, flea: true, barter: true } : { trader: f.trader, flea: f.flea, barter: f.barter }), nowOf = f => f.now && !f.any;
const cost = s => `${rub(s.cost)}${s.found ? ` + ${s.found} without a price` : ''}`;
/** Teile, die es nirgends gibt und die man auch nicht besitzt. */
const lost = l => [...new Map(l.map(b => [b.id, b])).values()].filter(b => !b.offers.length && l.filter(x => x.id === b.id).length > (own()[b.id] || 0));
/** Einkaufsliste: vorhandene Stuecke zuerst, der Rest zum guenstigsten erlaubten Preis. */
function shopping(l, f, hand) {
  const n = {}; for (const b of l) n[b.id] = (n[b.id] || 0) + 1; let sum = 0, open = 0; const gone = [], odd = [];
  const rows = Object.entries(n).map(([id, c]) => { const b = box(id), have = Math.min(c, own()[id] || 0), o = cheapest(b.offers, hand ? srcOf({ any: true }) : srcOf(f), !hand && nowOf(f)); if (c > have) { if (o) sum += o.p * (c - have); else { open += c - have; (b.offers.length ? odd : gone).push(`${c - have > 1 ? `${c - have}× ` : ''}${b.name}`); } } return `<div class="item need bshop"><b>${c}×</b>${icon(id)}<div>${esc(b.name)}<div>${have ? `<span class="tag ok">You own ${have}</span> ` : ''}${c > have ? (o ? offer(o) : offers(b)) : ''}</div></div></div>`; }).join('');
  const list = l => l.map(x => `<b>${esc(x)}</b>`).join(', '), warn = (gone.length ? `<p>Cannot be bought: ${list(gone)}. Only found in raid or as a reward.</p>` : '') + (odd.length ? `<p>Only by barter, value unknown: ${list(odd)}.</p>` : '');
  return { sum, open, html: `<h2>What you need</h2>${warn ? `<div class="nobuy">${warn}</div>` : ''}<div class="packlist">${rows}</div>` };
}

/* ---------- Eingaben ---------- */
const nr = (k, x, min, max, label, wide) => `<label>${label} <input type="number" class="n ${wide ? 'wide' : ''}" min="${min}" max="${max}" data-a="bnum" data-k="${k}" value="${x || (min ? min : wide ? '' : 0)}" ${wide ? 'placeholder="any"' : ''}></label>`;
const free = (k, x, label, title) => { const all = x === 'all'; return `<label>${label} <span class="nowrap"><input type="number" class="n" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" data-a="bnum" data-k="${k}" value="${all ? '' : x}" ${all ? 'placeholder="∞"' : ''}> <button data-a="bfree" data-k="${k}" class="${all ? 'on' : ''}" aria-pressed="${all}" title="${title}">Unlimited</button></span></label>`; };
const chk = (k, on, t, off) => `<label class="${off ? 'dim' : ''}"><input type="checkbox" data-a="bchk" data-k="${k}" ${on ? 'checked' : ''} ${off ? 'disabled' : ''}> ${t}</label>`;
const names = l => `<datalist id="baglist">${l.map(i => `<option value="${esc(i.name)}">`).join('')}</datalist>`;
const quick = `<div class="acts">${SIZES.map(([n, w, h], i) => `<button data-a="badd" data-i="${i}">+ ${n} <span class="dim">${size(w, h)}</span></button>`).join('')}<button data-a="badd" data-i="free" title="Keeps an area empty for loot">+ Reserved space <span class="dim">2×2</span></button></div>`;
const adder = (hint, l) => `<input type="search" id="bagfind" data-a="bfind" list="baglist" placeholder="${hint}" aria-label="${hint}" value="${esc(find)}" autocomplete="off">${names(l)}`;

function auto(f) {
  const mains = boxes().filter(b => b.k === 'bag' && roomOf(b)).sort((a, b) => b.cap - a.cap || a.name.localeCompare(b.name, 'en'));
  const rows = f.items.map((x, i) => `<div class="bitemrow"><span>${x.id ? icon(D.M.items[x.id]?.gun?.img || x.id) : ''}${esc(x.name)}</span><span class="nowrap"><input type="number" class="n" min="1" max="10" data-a="bsize" data-i="${i}" data-k="w" value="${x.w}" aria-label="Width"> × <input type="number" class="n" min="1" max="10" data-a="bsize" data-i="${i}" data-k="h" value="${x.h}" aria-label="Height"></span><span class="cnt"><button data-a="bcount" data-i="${i}" data-d="-1" aria-label="One less">−</button><b>${x.n}</b><button data-a="bcount" data-i="${i}" data-d="1" aria-label="One more">+</button></span></div>`).join('');
  return `<div class="bagcols"><div class="panel"><h2>What do you want to carry?</h2>${quick}<div class="filters bfind">${adder('Add a weapon by name', memo.guns)}</div>${rows || '<p class="dim">Nothing yet. Without weapons you get the setup with the most room.</p>'}${rows ? '<p class="small dim">Sizes are those of the standard build. Long barrels, silencers and big magazines need more, a folded stock needs less: adjust width and height.</p>' : ''}</div>
    <div class="panel"><h2>Conditions</h2><div class="bset"><label>Goal ${seg('bgoal', f.goal, [['space', 'Most free space'], ['cheap', 'Cheapest'], ['light', 'Lightest']])}</label>
      <label>Main backpack <select data-a="bset" data-k="main">${opt('', 'Best one', f.main)}${mains.map(b => opt(b.id, `${b.name} (${b.cap})`, f.main)).join('')}</select></label>
      ${free('bags', f.bags, 'Extra backpacks, up to', 'As many as fit')}${free('rigs', f.rigs, 'Extra rigs, up to', 'As many as fit')}${free('depth', f.depth, 'Nested inside each other, up to', `As deep as is safe: ${MAXDEPTH} containers. The game deletes things nested seven deep or more.`)}${nr('minFree', f.minFree, 0, 99, 'Free slots left, at least')}${nr('budget', f.budget, 0, 99999999, 'Budget in ₽ for bags and rigs', true)}
      <div class="filters">${chk('any', f.any, 'All sources')}${chk('trader', f.any || f.trader, 'Traders', f.any)}${chk('flea', f.any || f.flea, 'Flea market', f.any)}${chk('barter', f.any || f.barter, 'Barters', f.any)}${chk('now', nowOf(f), 'Only what I can buy now', f.any)}</div>
      <p class="small dim">${f.any ? 'Also uses backpacks and rigs you cannot buy. The result names them, and the budget does not count them.' : 'Backpacks and rigs you cannot buy are only used with “All sources” or if you enter how many you own under “All backpacks and rigs”.'} ${Object.keys(own()).length ? `Entered: ${many(Object.values(own()).reduce((a, b) => a + b, 0), 'piece', 'pieces')}.` : ''}</p></div></div></div><div id="bagout">${result(f)}</div>`;
}
/** Alles, wovon das Ergebnis abhaengt. */
const sign = f => JSON.stringify([f.items, f.main, f.bags, f.rigs, f.depth, f.budget, f.minFree, f.goal, srcOf(f), f.any, nowOf(f), own(), f.ban, memo.key]);
function result(f) {
  const id = sign(f); if (res?.id !== id) { run(f, id); }
  const wait = '<p class="small dim" id="bagwait">Trying combinations …</p>'; if (!res.done && !res.list.length) return wait.replace('small dim', 'loading'); if (res.failed) return '<p class="empty">The calculation failed. Please change a condition to try again.</p>';
  const l = res.list; if (!l.length) {
    const s = res.near; if (!s) return '<p class="empty">No backpack is available under these conditions. Allow more sources or enter what you own.</p>';
    const miss = s.parts.filter(t => s.pack.miss.includes(t.u));
    return `<div class="panel stops"><h2>Not everything fits</h2><p>${miss.length ? `No allowed combination holds it all. In the closest one this stays behind: ${miss.map(t => `${esc(t.name)} (${size(t.w, t.h)})`).join(', ')}.` : 'Everything fits, but fewer slots stay free than you asked for.'} Allow more extra backpacks, a higher budget or more sources.</p></div>${plan(s, f)}`;
  }
  const cur = Math.max(0, l.findIndex(s => s.l[0].id === pick));
  return `<h2 class="btop">Best setups</h2>${res.done ? '' : wait}<div class="baglist">${l.map((s, i) => `<button data-a="bpick" data-i="${s.l[0].id}" class="${i === cur ? 'on' : ''}" aria-pressed="${i === cur}">${icon(s.l[0].id)}<span><b>${esc(s.l[0].name)}</b><span class="small dim block">${s.l.length > 1 ? `with ${s.l.slice(1).map(b => esc(b.short || b.name)).join(', ')}` : 'nothing nested'}</span><span class="small block">${s.free} free · ${rub(s.cost)} · ${s.kg.toFixed(1)} kg</span>${lost(s.l).length ? `<span class="tag bad">Not for sale: ${lost(s.l).map(b => esc(b.short || b.name)).join(', ')}</span>` : ''}</span></button>`).join('')}</div>${plan(l[cur], f)}`;
}
function plan(s, f) {
  const shop = shopping(s.l, f);
  return `<div class="panel"><div class="chead"><h2>Layout</h2><button data-a="bedit">Edit by hand</button></div>${facts(s.main, s.parts, s.pack, cost(s))}${layout(s.main, s.parts, s.pack)}${legend}</div><div class="panel">${shop.html}</div>`;
}
async function run(f, id) {
  const my = ++turn; res = { id, done: false, list: [] }; pick = ''; const src = srcOf(f);
  const list = boxes().filter(b => !f.ban.includes(b.id)).map(b => ({ ...b, price: cheapest(b.offers, src, nowOf(f))?.p ?? null, found: f.any, own: own()[b.id] || 0 })); let last = performance.now(), n = 0;
  // Zwischendurch Luft lassen, damit die Seite bedienbar bleibt; eine neue Eingabe bricht die alte Rechnung ab.
  const tick = async () => { n++; if (performance.now() - last > 14) { await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); last = performance.now(); const w = $('#bagwait'); if (w) w.textContent = `Trying combinations … ${num(n)}`; } return my === turn; };
  await new Promise(r => setTimeout(r, 150)); if (my !== turn) return;
  try { const r = await search({ boxes: list, items: units(f.items), main: f.main, bags: count(f.bags), rigs: count(f.rigs), depth: Math.min(count(f.depth), MAXDEPTH), budget: f.budget, minFree: f.minFree, goal: f.goal, tick, part: x => { if (my === turn && x.list.length) { res = { id, done: false, near: x.near, list: x.list.slice(0, 6) }; draw(); } } }); if (!r) return; res = { id, done: true, near: r.near, list: r.list.slice(0, 6) }; }
  catch (e) { console.error(e); res = { id, done: true, failed: true, list: [] }; }
  draw();
}
const draw = () => { const o = $('#bagout'); if (ui.tab === 'bag' && v().tab === 'auto' && o) o.innerHTML = result(v()); };

/* ---------- Von Hand ---------- */
let now = null; // zuletzt gezeichneter Stand
function hand(f) {
  const m = f.man, list = boxes(), things = [...list, ...memo.guns], mains = list.filter(b => b.k === 'bag').sort((a, b) => b.cap - a.cap || a.name.localeCompare(b.name, 'en'));
  const head = `<div class="panel"><div class="bset one"><label>Main backpack <select data-a="bmain">${opt('', 'Choose …', m.main)}${mains.map(b => opt(b.id, `${b.name} (${b.cap})`, m.main)).join('')}</select></label></div>`;
  if (!box(m.main)) { now = null; return head + '<p class="dim">Choose a backpack, then add rigs, more backpacks and weapons.</p></div>'; }
  const main = { ...box(m.main), u: 'main' }, parts = m.list.map(part), p = pack(main, parts, { fix: m.fix }), miss = parts.filter(t => p.miss.includes(t.u)), shop = shopping([main, ...parts.filter(t => t.grids)], f, true), s = parts.find(t => t.u === sel); now = { main, parts, p };
  return `${head}${quick}<div class="filters bfind">${adder('Add a weapon, rig or backpack by name', things)}<button data-a="btidy">Arrange automatically</button><button data-a="bclear">Remove all</button></div>
    <p class="small dim">Drag things to where you want them, also into another box. Press R while dragging to turn them, or select one and use the buttons.</p></div>
    ${miss.length ? `<div class="panel stops"><h2>Does not fit</h2><div class="bagview hand"><div class="btray">${miss.map(t => `<div class="bslot" style="width:calc(${t.w} * var(--c));height:calc(${t.h} * var(--c))">${item(t, [0, 0, 0, 0, 0], '', true)}</div>`).join('')}</div></div></div>` : ''}
    <div class="panel">${facts(main, parts, p, cost({ cost: shop.sum, found: shop.open }))}<div class="acts bact">${s ? `<b>${esc(s.name)}</b><button data-a="bturn">Turn</button>${s.k === 'gun' || s.k === 'free' ? `<span class="nowrap"><input type="number" class="n" min="1" max="10" data-a="bedge" data-k="w" value="${s.w}" aria-label="Width"> × <input type="number" class="n" min="1" max="10" data-a="bedge" data-k="h" value="${s.h}" aria-label="Height"></span>` : ''}<button data-a="bdrop">Remove</button>` : '<span class="dim">Nothing selected</span>'}</div>${layout(main, parts, p, true)}${legend}</div><div class="panel">${shop.html}</div>`;
}
/** Aktuelle Lage festhalten, damit beim Verschieben eines Teils alles andere liegen bleibt. */
const freeze = () => { v().man.fix = { ...now.p.at }; };
function move(u, to) { if (!now || !canPut(now.main, now.parts, now.p.at, u, to)) return false; freeze(); v().man.fix[u] = to; save(); return true; }

/* ---------- Alle Rucksaecke ---------- */
function all(f) {
  const s = f.find.toLowerCase(), can = b => b.offers.length > 0, l = boxes().filter(b => b.k === f.kind && (!s || b.name.toLowerCase().includes(s)) && (f.get === 'all' || (f.get === 'none' ? !can(b) : f.get === 'now' ? b.offers.some(o => o.ok) : f.get === 'own' ? own()[b.id] : b.offers.some(o => o.k === f.get))));
  const price = b => b.offers.find(o => o.p)?.p ?? 1e12; l.sort({ cap: (a, b) => b.cap - a.cap, gain: (a, b) => (b.cap - b.w * b.h) - (a.cap - a.w * a.h), price: (a, b) => price(a) - price(b), kg: (a, b) => a.kg - b.kg, name: (a, b) => a.name.localeCompare(b.name, 'en') }[f.sort]);
  return `<div class="filters">${seg('bkind', f.kind, [['bag', 'Backpacks'], ['rig', 'Rigs']])}<input type="search" data-a="bsearch" placeholder="Search" aria-label="Search" value="${esc(f.find)}"><select data-a="bset" data-k="get" aria-label="Source">${[['all', 'All sources'], ['now', 'I can buy it now'], ['trader', 'Traders'], ['flea', 'Flea market'], ['barter', 'Barter'], ['none', 'Cannot be bought'], ['own', 'I own it']].map(([a, b]) => opt(a, b, f.get)).join('')}</select><select data-a="bset" data-k="sort" aria-label="Sort by">${[['cap', 'Most slots'], ['gain', 'Most slots gained when nested'], ['price', 'Cheapest'], ['kg', 'Lightest'], ['name', 'Name']].map(([a, b]) => opt(a, b, f.sort)).join('')}</select><span class="dim">${num(l.length)}</span></div>
  <p class="small dim cnote">Green sources are open to you now, based on your level, traders and quests. “Own” counts for the automatic mode: owned pieces cost nothing and are used even if they cannot be bought.</p>
  <div class="scrollx"><table class="bagtable"><thead><tr><th>Name</th><th class="r">Slots</th><th class="r">Takes</th><th class="r">Gain</th><th>Pockets</th><th class="r">Weight</th><th>Where to get it</th><th>Own</th><th>Use</th></tr></thead><tbody>${l.map(b => {
    const g = b.cap - b.w * b.h, c = {}; for (const x of b.grids) { const k = size(x.width, x.height); c[k] = (c[k] || 0) + 1; }
    return `<tr><td><span class="bname">${icon(b.id)}<span>${esc(b.name)}${b.armor ? ' <span class="tag">armored</span>' : ''}${roomOf(b) ? '' : ' <span class="tag warn">meds only</span>'} ${ext(b.wiki, 'Wiki')}</span></span></td><td class="r"><b>${b.cap}</b></td><td class="r nowrap">${size(b.w, b.h)}</td><td class="r ${g > 0 ? 'mark-ok' : 'dim'}">${g > 0 ? '+' : ''}${g}</td><td class="small dim">${Object.entries(c).map(([k, n]) => (n > 1 ? `${n}× ` : '') + k).join(', ')}</td><td class="r nowrap">${b.kg.toFixed(1)} kg</td><td class="boffers">${offers(b)}</td><td><input type="number" class="n" min="0" max="20" data-a="bown" data-i="${b.id}" value="${own()[b.id] || 0}" aria-label="How many you own"></td><td><input type="checkbox" data-a="bban" data-i="${b.id}" ${f.ban.includes(b.id) ? '' : 'checked'} aria-label="Use in the automatic mode"></td></tr>`;
  }).join('')}</tbody></table></div>${l.length ? '' : '<p class="empty">Nothing matches these filters.</p>'}`;
}

export function view() {
  if (!D.M.items) { if (!err) loadItems().then(() => ui.redraw(), () => { err = true; ui.redraw(); }); return err ? '<p class="empty">The item list could not be loaded. <button data-a="bretry">Try again</button></p>' : '<p class="loading">Loading backpacks …</p>'; }
  const f = v(); boxes();
  return `<div class="hero"><h1>Backpack planner</h1>${seg('btab', f.tab, [['auto', 'Automatic'], ['hand', 'By hand'], ['all', 'All backpacks and rigs']])}</div>${f.tab === 'all' ? all(f) : f.tab === 'hand' ? hand(f) : auto(f)}
  ${f.tab === 'all' ? '' : '<p class="small dim cnote">Sizes, pockets and prices come from tarkov.dev. It does not say how the pockets of a rig are arranged, so they are drawn in a row. The game deletes things nested seven deep or more, so the planner stops at five containers inside each other, also with “Unlimited”.</p>'}`;
}

/* ---------- Klicks und Eingaben ---------- */
const LIMITS = { bags: [0, 20], rigs: [0, 20], depth: [2, MAXDEPTH], minFree: [0, 99], budget: [0, 99999999] }, clamp = (x, [a, b]) => Math.max(a, Math.min(b, Math.round(+x) || 0));
/** Ein Teil dazulegen: im Automatikmodus zaehlen, von Hand einzeln. */
function add(x) {
  const f = v(); if (f.tab === 'hand') { if (f.man.list.length >= 40) return toast('That is the maximum of 40 things'); if (now) freeze(); f.man.list.push({ ...x, u: uid() }); return; }
  const same = f.items.find(y => y.k === x.k && y.id === x.id && y.name === x.name && y.w === x.w && y.h === x.h); if (f.items.reduce((s, y) => s + y.n, 0) >= 30) return toast('That is the maximum of 30 things'); if (same) same.n++; else f.items.push({ ...x, n: 1 });
}
const wrap = fn => (d, e, r) => { fn(d, e); r('save'); };
export const act = {
  bfree: wrap(d => { const f = v(); if (COUNTS.includes(d.k)) f[d.k] = f[d.k] === 'all' ? DEF[d.k] : 'all'; }),
  btab: wrap(d => { v().tab = d.v; sel = ''; find = ''; }), bgoal: wrap(d => { v().goal = d.v; }), bkind: wrap(d => { v().kind = d.v; }), bretry: wrap(() => { err = false; }), bnone: () => {},
  badd: wrap(d => { if (d.i === 'free') return add({ k: 'free', name: 'Reserved', w: 2, h: 2 }); const [name, w, h] = SIZES[+d.i]; add({ k: 'gun', name, w, h }); }),
  bcount: wrap(d => { const l = v().items, x = l[+d.i]; if (+d.d > 0 && l.reduce((s, y) => s + y.n, 0) >= 30) return; x.n += +d.d; if (x.n < 1) l.splice(+d.i, 1); }),
  bpick: wrap(d => { pick = d.i; }),
  bedit: wrap(() => { const s = res?.list.find(x => x.l[0].id === pick) || res?.list[0] || res?.near; if (!s) return; const f = v(); f.man = { main: s.l[0].id, list: s.parts.map(t => ({ u: t.u, k: t.k, id: t.id, name: t.name, w: t.w, h: t.h })), fix: { ...s.pack.at } }; f.tab = 'hand'; sel = ''; ui.jump = true; scrollTo(0, 0); }),
  bsel: wrap((d, e) => { if (Date.now() - dropped < 300) return; sel = sel === d.bag ? '' : d.bag; }), btidy: wrap(() => { v().man.fix = {}; }), bclear: wrap(() => { v().man.list = []; v().man.fix = {}; sel = ''; }),
  bdrop: wrap(() => { const m = v().man; freeze(); m.list = m.list.filter(x => x.u !== sel); delete m.fix[sel]; for (const u in m.fix) if (m.fix[u][0] === sel) delete m.fix[u]; sel = ''; }),
  bturn: wrap(() => { const a = now?.p.at[sel]; if (!a) return; const g = now.p.grids[a[0]][a[1]]; // zuerst an derselben Stelle, dann im selben Fach
    const spots = [[a[2], a[3]]]; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) spots.push([x, y]); if (!spots.some(([x, y]) => move(sel, [a[0], a[1], x, y, a[4] ? 0 : 1]))) toast('No room to turn it here'); }),
};
export const chg = {
  bset: wrap((d, e) => { v()[d.k] = e.value; }), bchk: wrap((d, e) => { v()[d.k] = e.checked; }), bnum: wrap((d, e) => { v()[d.k] = COUNTS.includes(d.k) && e.value === '' ? DEF[d.k] : clamp(e.value, LIMITS[d.k]); }),
  bsize: wrap((d, e) => { v().items[+d.i][d.k] = clamp(e.value, [1, 10]); }), bedge: wrap((d, e) => { const x = v().man.list.find(y => y.u === sel); if (!x) return; freeze(); x[d.k] = clamp(e.value, [1, 10]); }),
  bmain: wrap((d, e) => { v().man.main = e.value; v().man.fix = {}; }), bown: wrap((d, e) => { const n = clamp(e.value, [0, 20]); if (n) own()[d.i] = n; else delete own()[d.i]; }), bban: wrap((d, e) => { const f = v(); f.ban = f.ban.filter(i => i !== d.i); if (!e.checked) f.ban.push(d.i); }),
};
export const inp = {
  bsearch: (e, r) => { v().find = e.value; r('save'); },
  bfind: (e, r) => {
    find = e.value; const hand_ = v().tab === 'hand', g = memo.guns.find(i => i.name === find), b = hand_ && !g && boxes().find(i => i.name === find); if (!g && !b) return; find = '';
    add(g ? { k: 'gun', id: g.id, name: g.short || g.name, w: g.gun.w, h: g.gun.h } : { k: b.k, id: b.id, name: b.name, w: b.w, h: b.h }); r('save');
  },
};

/* ---------- Ziehen ---------- */
let drag = null, dropped = 0;
function target(x, y) {
  const g = document.elementsFromPoint(x, y).find(e => e.classList?.contains('bgrid')); if (!g) return null; const t = drag.t, c = drag.c, w = drag.r ? t.h : t.w, h = drag.r ? t.w : t.h, b = g.getBoundingClientRect();
  const cell = (p, n, size_) => Math.max(0, Math.min(n - size_, Math.round(p / c))), [gw, gh] = [Math.round(b.width / c), Math.round(b.height / c)]; if (w > gw || h > gh) return { g };
  return { g, w, h, to: [g.dataset.c, +g.dataset.g, cell(x - b.left - w * c * drag.fx, gw, w), cell(y - b.top - h * c * drag.fy, gh, h), drag.r] };
}
function hover() {
  const { ghost, t, c, x, y, r } = drag, w = (r ? t.h : t.w) * c, h = (r ? t.w : t.h) * c; Object.assign(ghost.style, { left: x - w * drag.fx + 'px', top: y - h * drag.fy + 'px', width: w + 'px', height: h + 'px' });
  document.querySelector('.bdrop')?.remove(); const a = target(x, y); drag.at = null; if (!a?.to) return;
  const ok = canPut(now.main, now.parts, now.p.at, t.u, a.to), m = document.createElement('i'); m.className = 'bdrop' + (ok ? '' : ' bad'); m.style.cssText = `left:calc(${a.to[2]} * var(--c));top:calc(${a.to[3]} * var(--c));width:calc(${a.w} * var(--c));height:calc(${a.h} * var(--c))`; a.g.append(m); if (ok) drag.at = a.to;
}
function stop() { if (!drag) return; drag.ghost?.remove(); document.querySelector('.bdrop')?.remove(); drag.e.classList.remove('lift'); drag = null; }
document.addEventListener('pointerdown', ev => {
  const e = ev.target.closest?.('.bagview.hand .bitem'); if (!e || ev.button || !now) return; const t = now.parts.find(x => x.u === e.dataset.bag), b = e.getBoundingClientRect(); if (!t) return;
  drag = { e, t, id: ev.pointerId, r: now.p.at[t.u]?.[4] || 0, x0: ev.clientX, y0: ev.clientY, fx: (ev.clientX - b.left) / b.width, fy: (ev.clientY - b.top) / b.height, c: b.width / ((now.p.at[t.u]?.[4] ? t.h : t.w)) };
});
document.addEventListener('pointermove', ev => {
  if (!drag || ev.pointerId !== drag.id) return; drag.x = ev.clientX; drag.y = ev.clientY;
  if (!drag.ghost) { if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 5) return; if (!drag.e.isConnected) return stop(); drag.ghost = Object.assign(document.createElement('div'), { className: 'bghost ' + drag.t.k, textContent: drag.t.short || drag.t.name }); document.body.append(drag.ghost); drag.e.classList.add('lift'); }
  hover();
});
document.addEventListener('pointerup', ev => {
  if (!drag || ev.pointerId !== drag.id) return; const { ghost, at, t } = drag; stop(); if (!ghost) return; dropped = Date.now();
  if (at && move(t.u, at)) { sel = t.u; ui.redraw(); } else toast('It does not fit there');
});
document.addEventListener('pointercancel', stop);
document.addEventListener('keydown', ev => { if (!drag?.ghost) return; if (ev.key === 'Escape') { ev.preventDefault(); stop(); } else if (ev.key.toLowerCase() === 'r') { ev.preventDefault(); drag.r = drag.r ? 0 : 1; [drag.fx, drag.fy] = [drag.fy, drag.fx]; hover(); } });
