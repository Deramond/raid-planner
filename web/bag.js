// Rucksackplaner: Behaelter ineinander packen und die beste Kombination suchen. Kein DOM.
// Ein "Teil" ist { u, k: 'bag' | 'rig' | 'gun' | 'free', id, w, h, cats, grids? }; grids haben nur Rucksaecke und Westen.
import { buyPrice } from './crafts.js';
const ROOT = '54009119af1c881c07000029';
export const GUNCATS = ['5422acb9af1c889c16000029', '566162e44bdc2d3f298b4573', ROOT];
/** Das Spiel loescht seit 0.16.8.0, was 7-fach oder tiefer verschachtelt ist. Mit Abstand dazu: hoechstens 5 Behaelter ineinander. */
export const MAXDEPTH = 5;
/** So viele Behaelter je Art prueft der erste Durchgang. */
const FEW = 3;

/** Nimmt dieses Fach das Teil an? Filter wie im Spiel: erst erlaubt, dann ausgeschlossen. */
export function accepts(g, t) {
  const f = g.filters || {}, some = (l, x) => l?.some(y => x.includes(y)), yes = f.allowedCategories?.length || f.allowedItems?.length;
  return (!yes || some(f.allowedCategories, t.cats) || !!f.allowedItems?.includes(t.id)) && !some(f.excludedCategories, t.cats) && !f.excludedItems?.includes(t.id);
}
const isBox = t => !!t.grids;
/** Plaetze, in die auch Waffen duerfen. Ein reiner Medizin-Rucksack zaehlt also 0. */
export const roomOf = t => t.grids.reduce((s, g) => s + (accepts(g, { id: '', cats: GUNCATS }) ? g.width * g.height : 0), 0);

/* ---------- Packen ---------- */
const free = (g, x, y, w, h) => { if (x < 0 || y < 0 || x + w > g.w || y + h > g.h) return false; const m = ((1 << w) - 1) << x; for (let i = y; i < y + h; i++) if (g.rows[i] & m) return false; return true; };
const flip = (g, x, y, w, h) => { const m = ((1 << w) - 1) << x; for (let i = y; i < y + h; i++) g.rows[i] ^= m; g.left += (g.rows[y] >> x) & 1 ? -w * h : w * h; };
/** Wie viel vom Rand des Teils an Wand oder Nachbarn liegt: haelt grosse Flaechen frei. */
function touch(g, x, y, w, h) {
  let n = 0; const at = (a, b) => a < 0 || b < 0 || a >= g.w || b >= g.h || (g.rows[b] >> a) & 1;
  for (let i = 0; i < w; i++) n += !!at(x + i, y - 1) + !!at(x + i, y + h); for (let i = 0; i < h; i++) n += !!at(x - 1, y + i) + !!at(x + w, y + i);
  return n / (2 * (w + h));
}
const open = (t, depth) => t.grids.map((g, n) => ({ u: t.u, n, w: g.width, h: g.height, filters: g.filters, depth, rows: Array(g.height).fill(0), left: g.width * g.height }));
const area = t => t.w * t.h;

/** Packt parts in main. fix: { u: [Behaelter, Fach, x, y, gedreht] } haelt Teile fest, die von Hand liegen.
 *  Liefert { at: { u: [...] }, miss: [u], grids }. Erst der beste Griff, dann begrenztes Zuruecknehmen. */
export function pack(main, parts, { fix = {}, depth = MAXDEPTH, tries = 250 } = {}) {
  const bins = open(main, 1), at = {}, by = Object.fromEntries(parts.map(p => [p.u, p]));
  const put = (t, g, x, y, r) => { flip(g, x, y, r ? t.h : t.w, r ? t.w : t.h); at[t.u] = [g.u, g.n, x, y, r ? 1 : 0]; if (isBox(t)) bins.push(...open(t, g.depth + 1)); };
  const okay = (t, g) => accepts(g, t) && (!isBox(t) || g.depth < depth);
  for (let more = true; more;) {
    more = false;
    for (const u in fix) { const t = by[u], [c, n, x, y, r] = fix[u]; if (!t || at[u]) continue; const g = bins.find(b => b.u === c && b.n === n); if (g && okay(t, g) && free(g, x, y, r ? t.h : t.w, r ? t.w : t.h)) { put(t, g, x, y, r); more = true; } }
  }
  const rest = parts.filter(p => !at[p.u]), big = (a, b) => area(b) - area(a) || Math.max(b.w, b.h) - Math.max(a.w, a.h) || (a.id < b.id ? -1 : 1);
  const orders = [rest.slice().sort((a, b) => isBox(b) - isBox(a) || big(a, b)), rest.slice().sort(big)];
  let best = null; const start = bins.map(b => b.rows.slice());
  for (const list of orders) {
    let left = tries; const miss = [];
    const spots = t => {
      const out = [], seen = new Set();
      for (const g of bins) {
        if (g.left < area(t) || !okay(t, g)) continue;
        // Leere gleiche Faecher desselben Behaelters sind austauschbar.
        if (g.left === g.w * g.h) { const k = g.u + ':' + g.w + 'x' + g.h; if (seen.has(k)) continue; seen.add(k); }
        for (const r of t.w === t.h ? [0] : [0, 1]) { const w = r ? t.h : t.w, h = r ? t.w : t.h; for (let y = 0; y + h <= g.h; y++) for (let x = 0; x + w <= g.w; x++) if (free(g, x, y, w, h)) out.push({ g, x, y, r, s: touch(g, x, y, w, h) * 4 - g.left / 40 - r * 0.01 }); }
      }
      return out.sort((a, b) => b.s - a.s).slice(0, 5);
    };
    const note = () => { const a = miss.reduce((s, t) => s + area(t) + (isBox(t) ? 1000 : 0), 0); if (!best || a < best.a) best = { a, at: { ...at }, miss: miss.map(t => t.u), rows: bins.map(b => [b.u, b.n, b.rows.slice()]) }; return !a; };
    const go = i => {
      if (i === list.length) return note(); const t = list[i];
      for (const s of spots(t)) {
        const n = bins.length; put(t, s.g, s.x, s.y, s.r); if (go(i + 1)) return true;
        bins.length = n; delete at[t.u]; flip(s.g, s.x, s.y, s.r ? t.h : t.w, s.r ? t.w : t.h); if (left-- <= 0) return false;
      }
      miss.push(t); const done = go(i + 1); miss.pop(); return done;
    };
    if (go(0)) break;
    bins.length = start.length; bins.forEach((b, i) => { b.rows = start[i].slice(); }); for (const t of rest) delete at[t.u];
  }
  const boxes = [main, ...parts.filter(p => isBox(p) && best.at[p.u])], rows = Object.fromEntries(best.rows.map(([u, n, r]) => [u + ':' + n, r]));
  return { at: best.at, miss: best.miss, grids: Object.fromEntries(boxes.map(b => [b.u, b.grids.map((g, n) => ({ w: g.width, h: g.height, rows: rows[b.u + ':' + n] || Array(g.height).fill(0), any: accepts(g, { id: '', cats: GUNCATS }) }))])) };
}
/** Freie Plaetze (ohne Spezialfaecher) und das groesste freie Rechteck. */
export function spare(p) {
  let n = 0, best = [0, 0];
  for (const g of Object.values(p.grids).flat()) if (g.any) {
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (!((g.rows[y] >> x) & 1)) { n++; for (let h = 1; y + h <= g.h; h++) for (let w = 1; x + w <= g.w && free(g, x, y, w, h); w++) if (w * h > best[0] * best[1]) best = [w, h]; }
  }
  return { free: n, block: best[0] >= best[1] ? best : [best[1], best[0]] };
}
/** Laesst sich das Teil dorthin legen, ohne etwas anderes zu bewegen? Auch nicht in sich selbst. */
export function canPut(main, parts, at, u, to, depth = MAXDEPTH) {
  for (let c = to[0]; c !== main.u; c = at[c]?.[0]) if (c === u || !at[c]) return false;
  const fix = { ...at, [u]: to }, p = pack(main, parts.filter(x => fix[x.u]), { fix, depth, tries: 0 }); return Object.keys(fix).every(k => !by(parts, k) || same(p.at[k], fix[k]));
}
const by = (l, u) => l.find(x => x.u === u), same = (a, b) => !!a && a.every((x, i) => +x === +b[i] || x === b[i]);

/* ---------- Kaufen ---------- */
/** Alle Bezugsquellen. ctx: { items, st, traders, level, minFlea, barters }. ok: jetzt schon moeglich. */
export function offersOf(i, ctx) {
  const quest = q => !q || ctx.st[q]?.s === 'done', out = i.buy.filter(b => b.p).map(b => ({ k: 'trader', t: b.t, l: b.l, q: b.q, p: b.p, ok: (ctx.traders[b.t] || 1) >= b.l && quest(b.q) }));
  for (const b of ctx.barters) if (b.offeredItem?.item === i.id) {
    const need = b.requiredItems.map(r => buyPrice(ctx.items[r.item], r.item, { traders: ctx.traders, st: ctx.st, flea: true })?.p * r.count);
    out.push({ k: 'barter', t: b.trader, l: b.minTraderLevel, q: b.taskUnlock, p: need.every(Number.isFinite) ? Math.round(need.reduce((a, x) => a + x, 0) / (b.offeredItem.count || 1)) : null, need: b.requiredItems, ok: (ctx.traders[b.trader] || 1) >= b.minTraderLevel && quest(b.taskUnlock) });
  }
  const p = i.types.includes('noFlea') ? 0 : i.avg || i.low, l = Math.max(i.flea || 0, ctx.minFlea || 15); if (p) out.push({ k: 'flea', p, l, ok: ctx.level >= l });
  return out.sort((a, b) => (a.p ?? 1e12) - (b.p ?? 1e12));
}
export const cheapest = (offers, src, now) => offers.find(o => o.p && src[o.k] && (!now || o.ok)) || null;

/* ---------- Automatik ---------- */
/** Rechenwert fuer Teile ohne Preis (found): Bei gleichem Nutzen gewinnt das Kaufbare. Im angezeigten Preis steckt er nie. */
const FOUND = 2e6, usableBox = b => b.price !== null || b.own > 0 || b.found;
/** Farbvarianten zusammenfassen: gleiche Masse und Faecher, das guenstigste zaehlt. Eigene bleiben immer dabei. */
export function variants(list) {
  const seen = new Map(), key = b => [b.k, b.w, b.h, b.grids.map(g => `${g.width}x${g.height}${accepts(g, { id: '', cats: GUNCATS }) ? '' : '!'}`).sort()].join();
  for (const b of list.slice().sort((a, b) => (b.own > 0) - (a.own > 0) || (a.price ?? 1e12) - (b.price ?? 1e12) || a.kg - b.kg)) { const k = key(b); if (b.own) seen.set(k + b.id, b); if (!seen.has(k)) seen.set(k, b); }
  return [...new Set(seen.values())];
}
/** opt: { boxes: [Teil + price, own, kg], items: [Teil], main?, bags, rigs, depth, budget, minFree, goal: 'space' | 'cheap' | 'light', tick? }.
 *  price null = nicht zu kaufen, dann nur so viele, wie man besitzt; mit found: true beliebig viele, sie zaehlen in s.found. Strahlsuche: Schritt fuer Schritt ein Behaelter mehr, die besten Staende ueberleben.
 *  best: je Hauptrucksack die beste Loesung; near: sonst der Stand, dem am wenigsten Platz fehlt. */
async function beamSearch(opt) {
  const { items, bags, rigs, goal, tick = async () => true } = opt, need = items.reduce((s, t) => s + area(t), 0), depth = Math.min(opt.depth || 3, MAXDEPTH), budget = opt.budget || Infinity;
  const usable = opt.boxes.filter(usableBox).map(b => ({ ...b, cap: roomOf(b) })).filter(b => b.cap), pool = variants(usable);
  const mains = opt.main ? usable.filter(b => b.id === opt.main) : pool.filter(b => b.k === 'bag');
  const hold = (a, b) => { const g = b.grids.map(x => [Math.max(x.width, x.height), Math.min(x.width, x.height)]); return a.grids.every(x => g.some(([l, s]) => l >= Math.max(x.width, x.height) && s >= Math.min(x.width, x.height))); };
  // Ein Behaelter lohnt sich innen nur, wenn er mehr fasst, als er belegt, und kein anderer in allem besser ist.
  const gain = b => b.cap - b.w * b.h, inner = pool.filter(b => gain(b) > 0 || (b.own && gain(b) === 0)), cost1 = b => b.price ?? (b.found ? FOUND : 0);
  const extra = inner.filter(b => b.own || !inner.some(o => o !== b && (o.price !== null || o.found) && o.k === b.k && o.w * o.h <= b.w * b.h && Math.max(o.w, o.h) <= Math.max(b.w, b.h) && gain(o) >= gain(b) && cost1(o) <= cost1(b) && o.kg <= b.kg && hold(b, o) && (gain(o) > gain(b) || cost1(o) < cost1(b) || o.id < b.id)));
  const make = l => {
    const n = {}; let cost = 0, kg = 0, found = 0; for (const b of l) { n[b.id] = (n[b.id] || 0) + 1; kg += b.kg; if (n[b.id] > (b.own || 0)) { if (b.price !== null) cost += b.price; else if (b.found) found++; else return null; } }
    const room = l[0].cap + l.slice(1).reduce((s, b) => s + gain(b), 0) - need; if (cost > budget) return null;
    return { l, cost, kg, found, free: room, key: l[0].id + '|' + l.slice(1).map(b => b.id).sort().join() };
  };
  const total = s => s.cost + s.found * FOUND, value = s => (goal === 'space' ? s.free * 1e8 - total(s) : goal === 'light' ? -s.kg * 1e8 - total(s) : -total(s) * 100 + s.free), enough = s => s.free >= (opt.minFree || 0);
  const far = s => s.short + Math.max(0, (opt.minFree || 0) - s.free);
  // Reicht der Platz noch nicht, zaehlt auch, wie viel fehlt; sonst stuerben guenstige Anfaenge zu frueh.
  const rank = s => value(s) - far(s) * (goal === 'space' ? 2e8 : goal === 'light' ? 1.5e7 : 3e5);
  const best = new Map(); let beam = [], tested = 0, near = null;
  const test = async s => {
    const parts = [...s.l.slice(1).map((b, i) => ({ ...b, u: 'c' + i })), ...items]; s.main = { ...s.l[0], u: 'main' }; s.parts = parts; s.pack = pack(s.main, parts, { depth, tries: 100 }); tested++;
    s.short = 0; for (const u of s.pack.miss) { const t = parts.find(p => p.u === u); if (isBox(t)) return false; s.short += area(t); }
    if (!near || far(s) < far(near) || (far(s) === far(near) && value(s) > value(near))) near = s;
    if (!s.short && enough(s)) { const b = best.get(s.l[0].id); if (!b || value(s) > value(b)) best.set(s.l[0].id, s); }
    return true;
  };
  // Drei Reihenfolgen: nach Ziel und nach fehlendem Platz (guenstig oder geraeumig zuerst). Sonst verdraengen teure volle Staende die, aus denen noch eine Loesung wird.
  const cut = (l, n, per, f) => { const c = {}; return l.slice().sort(f).filter(s => (c[s.l[0].id] = (c[s.l[0].id] || 0) + 1) <= per).slice(0, n); };
  const trim = (l, n, per) => { if (opt.main) per = n; const a = (x, y) => rank(y) - rank(x); return [...new Set([...cut(l, n, per, a), ...cut(l.filter(far), n, per, (x, y) => far(x) - far(y) || a(x, y)), ...cut(l.filter(far), n, per, (x, y) => far(x) - far(y) || y.free - x.free)])]; };
  for (const b of mains) { const s = make([b]); if (s && await test(s)) beam.push(s); if (!await tick(tested)) return null; }
  if (opt.seed) { const s = make(opt.seed); if (s && await test(s)) beam.push(s); }
  for (let step = 0; step < bags + rigs && beam.length && !opt.over?.(); step++) {
    const seen = new Set(), next = [];
    for (const s of beam) {
      if (goal !== 'space' && !s.short && enough(s)) continue; // mehr kostet und wiegt nur mehr
      const inBags = s.l.filter(b => b.k === 'bag').length - 1, inRigs = s.l.length - 1 - inBags;
      for (const b of extra) { if (b.k === 'bag' ? inBags >= bags : inRigs >= rigs) continue; const c = make([...s.l, b]); if (!c || seen.has(c.key)) continue; seen.add(c.key); const old = goal !== 'space' && best.get(c.l[0].id); if (old && value(c) + (goal === 'cheap' ? 1e4 : 0) < value(old)) continue; // wird nur noch teurer oder schwerer
        c.short = Math.max(0, s.short - gain(b)); next.push(c); }
    }
    const keep = []; for (const s of trim(next, 400, 40)) { if (opt.over?.()) break; if (await test(s)) keep.push(s); if (!await tick(tested)) return null; }
    beam = trim(keep, 60, 8);
  }
  return { best, near, value, tested };
}
/** Erst alle Hauptrucksaecke zusammen, dann die aussichtsreichsten einzeln und gruendlicher. Liefert { list, near } oder null (abgebrochen).
 *  Wer mehr als FEW Behaelter oder Ebenen erlaubt (auch Infinity), bekommt danach einen zweiten Teil: Er baut auf den Ergebnissen des ersten auf
 *  und endet, wenn nichts mehr hineinpasst, oder nach limit ms. So ist "Unlimited" nie schlechter als die Vorgabe. part meldet Zwischenstaende. */
export async function search(opt) {
  const best = new Map(), few = { bags: Math.min(opt.bags, FEW), rigs: Math.min(opt.rigs, FEW), depth: Math.min(opt.depth || FEW, FEW) }, more = few.bags < opt.bags || few.rigs < opt.rigs || few.depth < opt.depth, end = Date.now() + (opt.limit || 12000), over = () => Date.now() > end;
  let near = null, value = null; const sorted = () => [...best.values()].sort((a, b) => value(b) - value(a));
  const pass = async o => {
    const r = await beamSearch({ ...opt, ...o }); if (!r) return false; value = r.value;
    for (const [id, s] of r.best) { const old = best.get(id); if (!old || value(s) > value(old)) best.set(id, s); } if (r.near && (!near || r.near.short < near.short)) near = r.near;
    opt.part?.({ list: sorted(), near }); return true;
  };
  if (!await pass(few)) return null;
  const big = variants(opt.boxes.filter(b => b.k === 'bag' && usableBox(b))).sort((a, b) => roomOf(b) - roomOf(a)).slice(0, 3).map(b => b.id), mains = () => (opt.main ? [opt.main] : [...new Set([...sorted().slice(0, 4).map(s => s.l[0].id), ...big])]);
  if (!opt.main) for (const main of mains()) if (!await pass({ ...few, main })) return null;
  if (more) for (const main of mains()) { if (over()) break; const s = best.get(main); if (!await pass({ main, over, seed: s && s.l })) return null; }
  return { list: sorted(), near };
}
