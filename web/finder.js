// Suche auf der Karte: Verzeichnis aller Dinge mit bekanntem Ort (Schluessel, Tueren, lose Beute, Behaelter, Ausgaenge ...). Kein DOM.
import { MAPS } from './maps.js';
import { BTR } from './btr.js';
import { FIGS, FIGSPOTS } from './figurines.js';
import { exitNeeds } from './logic.js';

/** Art eines Eintrags: [Name, Rang in der Trefferliste]. */
export const KINDS = { key: ['Key', 0], quest: ['Quest item', 1], figurine: ['Figurine', 2], item: ['Item', 3], container: ['Container', 4], boss: ['Boss', 5], exit: ['Exit', 6], transit: ['Transit', 7], switch: ['Switch', 8], gun: ['Stationary weapon', 9], btr: ['BTR stop', 10] };
/** Lose Beute mancher Karten unterscheidet sich je Variante; steht ein Fund nur in einer, wird das genannt. */
const ONLY = { factory: 'only by day', 'night-factory': 'only at night', 'ground-zero': 'only below level 21', 'ground-zero-21': 'only from level 21', 'the-lab-dark': 'only in the dark Lab', 'the-lab': 'not in the dark Lab' };
/** Bedingungen eines Ausgangs als Text. */
export const exitText = (M, e) => [e.faction === 'shared' ? 'needs PMC and Scav together or is open to both' : '', e.switches?.length ? 'needs a switch first' : '', ...(e.faction === 'scav' ? [] : exitNeeds(e)).map(t => `needs ${t.n > 1 ? t.n.toLocaleString('en-US') + '× ' : ''}${[t.id, ...t.or].map(M.item).join(' or ')}`)].filter(Boolean).join(', ');

const cache = new WeakMap();
/** Verzeichnis je Karte: { karte: Map(id -> { id, kind, item, n, short, sub, spots: [{ t: 'door' | 'trunk' | 'spawn' | 'spot', p, note }] }) }. boxes: Name je Behaelterart. */
export function indexOf(M, boxes) {
  if (cache.has(M)) return cache.get(M);
  const out = {}, keys = new Set(Object.values(M.info).flatMap(i => i.locks.map(l => l.key))), figs = new Map(Object.entries(FIGS).map(([f, x]) => [x[2], f])), name = i => M.names[i + ' Name'];
  for (const key in M.info) {
    if (!MAPS[key]) continue; const info = M.info[key], all = out[key] = new Map();
    const put = (id, kind, n, spot, more) => { let e = all.get(id); if (!e) all.set(id, e = { id, kind, n, item: null, short: '', sub: '', spots: [], ...more }); if (spot?.p) e.spots.push(spot); return e; };
    const thing = (id, spot, kind) => put(id, keys.has(id) ? 'key' : kind || 'item', name(id), spot, { item: id, short: M.names[id + ' ShortName'] || '' });
    for (const l of info.locks) if (l.key && name(l.key)) thing(l.key, { t: l.lockType === 'trunk' ? 'trunk' : 'door', p: l.position, note: l.needsPower ? 'needs power' : '' });
    for (const s of FIGSPOTS[key] || []) for (const f in s.figs) if (s.p) thing(FIGS[f][2], { t: 'spawn', p: s.p, note: s.hint }, 'figurine');
    // Gleicher Ort in mehreren Varianten der Karte zaehlt einmal.
    const loose = new Map(), kinds = new Set(info.loose.map(l => l.v));
    for (const l of info.loose) for (const i of new Set(l.items)) {
      if (!name(i) || figs.has(i) && all.has(i)) continue; const at = `${i}|${Math.round(l.p.x * 2)},${Math.round(l.p.y)},${Math.round(l.p.z * 2)}`, x = loose.get(at);
      if (x) { x.v.add(l.v); x.of = Math.min(x.of, l.items.length); } else loose.set(at, { i, p: l.p, of: l.items.length, v: new Set([l.v]) });
    }
    for (const x of [...loose.values()].sort((a, b) => a.of - b.of)) thing(x.i, { t: 'spawn', p: x.p, note: [x.of > 1 ? `one of ${x.of} possible items` : 'only this item', kinds.size > 1 && x.v.size === 1 ? ONLY[[...x.v][0]] : ''].filter(Boolean).join(', ') }, figs.has(x.i) ? 'figurine' : 'item');
    for (const l of info.loot) { const k = M.lootKind[l.lootContainer]; if (boxes[k]) put('box:' + k, 'container', boxes[k], { t: 'spot', p: l.position, note: '' }); }
    for (const e of info.extracts) { const w = { pmc: 'PMC', scav: 'Scav', shared: 'PMC and Scav' }[e.faction] || ''; put(`exit:${e.faction}:${e.name}`, 'exit', M.exitName(e.name), { t: 'spot', p: e.position, note: exitText(M, e) }, { sub: w }); }
    for (const t of info.transits) put('transit:' + t.id, 'transit', M.mapText(t.description), { t: 'spot', p: t.position, note: exitText(M, t) });
    for (const s of info.switches) put('switch', 'switch', 'Switch', { t: 'spot', p: s.position, note: '' });
    for (const g of info.guns) put('gun:' + g.stationaryWeapon, 'gun', M.item(g.stationaryWeapon), { t: 'spot', p: g.position, note: '' });
    for (const z of info.bossZones) for (const l of z.zones) put('boss:' + z.mob, 'boss', M.mapText(z.mob), { t: 'spot', p: l.p, note: `${Math.round(z.chance * 100)} % per raid, ${Math.round(l.chance * 100)} % of that here` });
    for (const s of info.btr.length ? info.btr : BTR[key]?.stops || []) put('btr', 'btr', 'BTR stops', { t: 'spot', p: s.position || s, note: M.mapText(s.name) });
    for (const q of Object.values(M.quests)) for (const o of q.objectives) if (o.type === 'findQuestItem') for (const p of o.points[key] || []) { const n = name(o.find) || o.text, e = put('quest:' + (o.find || o.id), 'quest', n, null, { sub: q.name }); if (!e.spots.some(s => Math.hypot(s.p.x - p.x, s.p.z - p.z) < 0.5 && Math.abs(s.p.y - p.y) < 1)) e.spots.push({ t: 'spawn', p, note: n === o.text ? '' : o.text }); }
    for (const [id, e] of all) if (!e.spots.length) all.delete(id);
  }
  cache.set(M, out); return out;
}

const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’`"“”]/g, '').replace(/[-–/.,()]/g, ' ');
/** Treffer: erst diese Karte, dann was es nur auf anderen Karten gibt. Ohne Text alle Schluessel, die hier etwas oeffnen. */
export function search(ix, key, text, max = 40) {
  const here = ix[key] || new Map(), words = flat(text).split(/\s+/).filter(Boolean);
  if (!words.length) return { here: [...here.values()].filter(e => opens(e)).sort((a, b) => a.n.localeCompare(b.n, 'en', { numeric: true })), away: [], more: 0 };
  const q = words.join(' '), rate = e => {
    const n = flat(e.n), s = flat(e.short), hay = `${n} ${s} ${flat(e.sub)} ${flat(KINDS[e.kind][0])}`; if (!words.every(w => hay.includes(w))) return 99;
    return (s === q || n === q ? 0 : n.startsWith(q) ? 1 : words.every(w => (' ' + n).includes(' ' + w)) ? 2 : words.every(w => n.includes(w) || s.includes(w)) ? 3 : 4) * 11 + KINDS[e.kind][1];
  };
  const sort = l => l.map(e => [rate(e), e]).filter(x => x[0] < 99).sort((a, b) => a[0] - b[0] || a[1].n.length - b[1].n.length || a[1].n.localeCompare(b[1].n, 'en', { numeric: true })).map(x => x[1]);
  const other = new Map(); for (const k in ix) if (k !== key) for (const e of ix[k].values()) if (['key', 'item', 'figurine', 'quest', 'boss'].includes(e.kind) && !here.has(e.id) && !other.has(e.id)) other.set(e.id, e);
  const a = sort([...here.values()]), b = sort([...other.values()]);
  return { here: a.slice(0, max), away: b.slice(0, 12), more: Math.max(0, a.length - max) };
}
export const opens = e => e.spots.some(s => s.t === 'door' || s.t === 'trunk');
/** Karten, auf denen es diesen Eintrag gibt; zuerst die mit der Tuer, dann die mit den meisten Orten. */
export const mapsOf = (ix, id) => Object.keys(ix).filter(k => ix[k].has(id)).map(k => ({ key: k, e: ix[k].get(id) })).sort((a, b) => opens(b.e) - opens(a.e) || b.e.spots.length - a.e.spots.length);
