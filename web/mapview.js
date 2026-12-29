// Zoombare Karte: Route, Ziele, Etagen, zuschaltbare Ebenen, eigene Position.
import { MAPS, project } from './maps.js';
import { FLOORS } from './floors.js';
import { BTR } from './btr.js';
import { api } from './api.js';
import { floorOf } from './progress.js';
import { exitText } from './finder.js';
import { DOCS, SEASON, docsOf } from './passdocs.js';
import { cardRooms } from './keycards.js';

/** Pistole: Zeichen fuer Abschuesse in einem Gebiet. */
export const GUN = '<svg class="gun" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1 3.5h1V3h1.2v.5H15V7h-3.2l-.5 1.6c-.2.7-.8 1.1-1.5 1.1H7.300L6 13.500H2.200L3.700 8C2.300 8 1 7.300 1 6zM8 7l-.4 1.500h1.900l.5-1.500z"/></svg>';
const svgCache = {};
/** Etagen einer Karte; fehlt eine in der Vektorkarte, kommt sie als Bild darueber. */
const floorsOf = key => (FLOORS[key] || []).filter(f => (f.svg && MAPS[key].floors.includes(f.svg)) || f.tiles);
const floorName = f => (f ? FLOORNAME[f.n] || f.n : 'Main floor');
/** Name der Etage an diesem Ort; leer, wenn die Karte keine Etagen hat. */
export const floorAt = (key, p) => { const l = floorsOf(key); return l.length ? floorName(floorOf(l, p)) : ''; };
async function svgUrl(key, floor) {
  const m = MAPS[key], id = key + '|' + (floor || '');
  if (svgCache[id]) return svgCache[id];
  const r = await api('/api/svg/' + m.svg);
  if (!r.ok) throw new Error('Map could not be loaded');
  const doc = new DOMParser().parseFromString(await r.text(), 'image/svg+xml'), root = doc.documentElement;
  for (const f of m.floors) if (f !== floor) doc.getElementById(f)?.remove();
  if (floor) doc.getElementById(m.base)?.setAttribute('opacity', '0.35');
  if (!root.getAttribute('viewBox')) root.setAttribute('viewBox', `0 0 ${parseFloat(root.getAttribute('width'))} ${parseFloat(root.getAttribute('height'))}`);
  root.setAttribute('preserveAspectRatio', 'none');
  // Hohe Grundaufloesung, damit die Karte beim Zoomen scharf bleibt.
  const vb = root.getAttribute('viewBox').split(/[\s,]+/).map(Number), k = 2400 / Math.max(vb[2], vb[3]);
  root.setAttribute('width', vb[2] * k); root.setAttribute('height', vb[3] * k);
  return svgCache[id] = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
}

const FLOORNAME = { '2nd Floor': '2nd floor', '3rd Floor': '3rd floor', '4th Floor': '4th floor', '5th Floor': '5th floor', 'Second Level': '2nd floor', Underground: 'Underground', Bunkers: 'Bunkers', Tunnels: 'Tunnels', Technical: 'Technical' };
export const LAYERS = {
  pmc: ['PMC extracts', '#8fd18c'], shared: ['Shared PMC and Scav extracts', '#c9b458'], scav: ['Scav extracts', '#c9a27a'], transit: ['Transits to other maps', '#b79be0'],
  spawnPmc: ['PMC spawns', '#7fb0c9'], spawnScav: ['Scav spawns', '#a08a6a'], boss: ['Boss areas with chance', '#e0705f'],
  cards: ['Keycard rooms', 'linear-gradient(90deg, #dc3030 33%, #2fae55 33% 66%, #2f7de0 66%)'], locks: ['Locked doors', '#d8c15a'], switches: ['Switches', '#9ad0c0'], guns: ['Stationary weapons', '#b0b4b8'], hazards: ['Mines and snipers', '#e0705f'], btr: ['BTR path and stops', '#ff7ac8'],
};
/** Beute-Gruppen: Name, Zeichen, Farbe, Behaelterarten. */
export const LOOT = {
  weapon: ['Weapons and ammo', 'W', '#e58a3c', { 'weapon-box': 'Weapon box', 'wooden-ammo-box': 'Ammo box', 'grenade-box': 'Grenade box' }],
  med: ['Medical', 'M', '#e58fa0', { medbag: 'Medbag', medcase: 'Medcase', 'medical-supply-crate': 'Medical supply crate' }],
  tech: ['Tech', 'T', '#7fb0e0', { toolbox: 'Toolbox', 'pc-block': 'PC block', 'technical-supply-crate': 'Technical supply crate' }],
  value: ['Safes and registers', '₽', '#f0d75a', { safe: 'Safe', 'bank-safe': 'Bank safe', 'cash-register': 'Cash register', 'bank-cash-register': 'Bank cash register' }],
  stash: ['Buried stashes', 'S', '#7fcf8a', { 'buried-barrel-cache': 'Buried barrel cache', 'ground-cache': 'Ground cache', 'shturmans-stash': 'Shturman\'s stash' }],
  bag: ['Bags, jackets, drawers', 'J', '#c9a6e8', { 'duffle-bag': 'Duffle bag', jacket: 'Jacket', drawer: 'Drawer', 'plastic-suitcase': 'Plastic suitcase' }],
  crate: ['Crates and supplies', 'C', '#c9b193', { 'wooden-crate': 'Wooden crate', 'ration-supply-crate': 'Ration supply crate' }],
  body: ['Bodies', 'B', '#b0b4b8', { 'dead-scav': 'Dead Scav', 'scav-body': 'Scav body', 'pmc-body': 'Dead PMC', 'civilian-body': 'Dead civilian', 'lab-technician-body': 'Dead lab technician' }],
};
const LOOTOF = Object.fromEntries(Object.values(LOOT).flatMap(g => Object.entries(g[3]).map(([k, n]) => [k, { n, sign: g[1], color: g[2] }])));
export const PALETTES = { okabe: ['Okabe-Ito', ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7']], bright: ['Tol bright', ['#4477AA', '#EE6677', '#228833', '#CCBB44', '#66CCEE', '#AA3377']], muted: ['Tol muted', ['#CC6677', '#88CCEE', '#DDCC77', '#117733', '#AA4499', '#44AA99', '#999933', '#882255', '#6655bb']] };
const TYPES = { visit: ['Visit', 0], findQuestItem: ['Find', 1], plantItem: ['Plant', 2], plantQuestItem: ['Plant', 2], mark: ['Mark', 3], shoot: ['Eliminate', 4], useItem: ['Use', 5], extract: ['Extract', 6] };
export const typeName = t => (TYPES[t] || ['Other'])[0];
export function pinColor(q, o, prefs) {
  const pal = (PALETTES[prefs.palette] || PALETTES.okabe)[1];
  if (prefs.color === 'quest') { if (prefs.colors[q.id]) return prefs.colors[q.id]; let h = 0; for (const c of q.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return pal[h % pal.length]; }
  if (prefs.color === 'type') return pal[(TYPES[o.type]?.[1] ?? 6) % pal.length];
  return null;
}
const ink = hex => { const n = parseInt(hex.slice(1), 16), l = 0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255); return l > 130 ? '#16100a' : '#fff'; };

const memory = {}; // Zoom, Ebene, Suche je Karte merken
const KEYSIGN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M5 4a4 4 0 1 0 3.800 5.200H11V11h1.800V9.200H15V6.800H8.800A4 4 0 0 0 5 4zm0 2.600a1.400 1.400 0 1 1 0 2.800 1.400 1.400 0 0 1 0-2.800z"/></svg>';
let sizes = null;

/** Schiebt Punkte auseinander, bis alle mindestens d Pixel Abstand haben. wide: halbe Mehrbreite je Punkt, fuer laengliche Blasen. */
export function spread(ps, d, wide = []) {
  const out = ps.map(([x, y], i) => [x + Math.cos(i * 2.4) * 0.01, y + Math.sin(i * 2.4) * 0.01]);
  for (let n = 0, hit = true; hit && n < 400; n++) {
    hit = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j], gx = b[0] - a[0], dx = Math.sign(gx) * Math.max(0, Math.abs(gx) - (wide[i] || 0) - (wide[j] || 0)), dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l >= d - 0.05) continue;
      const s = (d - l) / 2 / (l || 1); a[0] -= dx * s; a[1] -= dy * s; b[0] += dx * s; b[1] += dy * s; hit = true;
    }
  }
  return out;
}

/** Fasst Punkte zusammen, die naeher als d Pixel beieinander liegen, die naechsten zuerst. Liefert Listen von Indizes, hoechstens max je Liste. */
export function bundle(ps, d, max = 6) {
  const out = ps.map(([x, y], i) => ({ x, y, l: [i] }));
  for (;;) {
    let best = d - 0.05, pair = null;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i], b = out[j], l = Math.hypot(a.x - b.x, a.y - b.y); if (l < best && a.l.length + b.l.length <= max) { best = l; pair = [i, j]; } }
    if (!pair) return out.map(c => c.l.sort((a, b) => a - b));
    const [a, b] = pair.map(i => out[i]), n = a.l.length, m = b.l.length; out.splice(pair[1], 1); out[pair[0]] = { x: (a.x * n + b.x * m) / (n + m), y: (a.y * n + b.y * m) / (n + m), l: [...a.l, ...b.l] };
  }
}

let btrTimer = 0;
const span = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Was der BTR an diesem Ort tut. Alle Zeiten sind geschaetzt. */
const btrText = b => (b.state === 'soon' ? `enters in about ${span(b.eta)}` : b.state === 'stop' ? `${b.to.name}, ${b.eta > 5 ? `leaves in about ${span(b.eta)}` : 'about to leave'}` : `to ${b.goals.join(' or ')}${b.goals.length > 1 ? '' : `, about ${span(b.eta)}`}`);

/** btrLive() liefert die moeglichen Orte des BTR im laufenden Raid, onBtr(p) meldet eine Sichtung am Halt. groups: nummerierte Orte { id, n, q, p, alts, areas, kind, way, title, color }; pop: offene Vorschau; popHtml baut ihren Inhalt. find: Suche dieser Karte (v_find.js), onSeek(k) wechselt die Karte. */
export function mountMap(el, key, { groups, others, info, M, prefs, onPref, pop = null, popHtml, onPop, me = null, trail = [], friends = [], notes = [], btrLive = null, onBtr, find = null, onSeek }) {
  const m = MAPS[key], S = 10; // 1 Karteneinheit = 10 px in der Ebene
  const mem = memory[key] ||= { floor: null, view: null, follow: false, shot: 0 };
  const floors = floorsOf(key), on = k => !!(prefs.layers[k] ?? k === 'cards'), rooms = cardRooms(info), btr = BTR[key], btrStops = info.btr.length ? info.btr : btr?.stops || [];
  const [a, b] = m.bounds.map(p => project(key, p[0], p[1]));
  const box = { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) };
  el.innerHTML = '<div class="layer"></div><svg class="route" aria-hidden="true"><g class="btr"></g><g class="zones"></g><polyline class="path" fill="none" stroke="#e58a3c" stroke-width="2.5" stroke-dasharray="7 5"/><polyline class="opt" fill="none" stroke="#69b4d8" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/><g class="ftrails"></g><polyline class="trail" fill="none" stroke="#7fd0f0" stroke-width="2" stroke-opacity=".65"/><g class="leads"></g></svg><div class="pts"></div><div class="qpop" role="dialog" aria-label="Quest preview" hidden></div><div class="mapfind"><input type="search" placeholder="Search key, item, container, exit …" aria-label="Search this map" autocomplete="off" spellcheck="false"><div class="fbox" hidden></div><div class="tip" hidden></div></div><div class="maptools"></div><div class="keyline"></div><div class="credit"></div><div class="coords" hidden></div>';
  el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', `Map of ${m.name}. Arrow keys pan, plus and minus zoom, 0 shows everything.`);
  const $ = s => el.querySelector(s), layer = $('.layer'), line = $('.path'), past = $('.trail'), pts = $('.pts'), tip = $('.tip'), tools = $('.maptools'), zones = $('.zones'), leads = $('.leads'), popEl = $('.qpop'), coords = $('.coords'), field = $('.mapfind input'), fbox = $('.fbox');
  $('.credit').textContent = m.plain ? 'Positions: tarkov.dev, grid 50 m' : 'Map: tarkov.dev' + (m.svg ? ' / Shebuka' : '');

  const tiles = (tpl, dim) => {
    const z = 3, n = 2 ** z, t = (m.tile || 256) / n;
    for (let x = Math.max(0, Math.floor(box.x / t)); x * t < box.x + box.w; x++) for (let y = Math.max(0, Math.floor(box.y / t)); y * t < box.y + box.h; y++) {
      const i = new Image(); i.alt = ''; i.draggable = false; i.onerror = () => i.remove(); i.src = tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y);
      i.style.cssText = `left:${x * t * S}px;top:${y * t * S}px;width:${t * S}px;height:${t * S}px;opacity:${dim ? 0.3 : 1}`; layer.append(i);
    }
  };
  /** Karte ohne Zeichnung: Raster mit Linien alle 50 m, durch den Nullpunkt der Spielkoordinaten. */
  const grid = () => {
    const w = 50 * m.tf[0] * S, h = 50 * m.tf[2] * S, [ox, oy] = project(key, 0, 0).map(c => c * S), x0 = box.x * S, y0 = box.y * S, g = document.createElement('div'); g.className = 'grid';
    g.style.cssText = `left:${x0}px;top:${y0}px;width:${box.w * S}px;height:${box.h * S}px;background-size:${w}px ${h}px;background-position:${ox - x0}px ${oy - y0}px`; layer.replaceChildren(g);
  };
  const paint = async () => {
    if (m.plain) return grid();
    const want = mem.floor, f = floors.find(x => x.n === want), drawn = !!f && m.floors.includes(f.svg);
    if (!m.svg) { layer.innerHTML = ''; tiles(m.tiles, !!f); if (f) tiles(f.tiles); return; }
    try {
      const url = await svgUrl(key, drawn ? f.svg : null), i = new Image(); if (mem.floor !== want) return; layer.innerHTML = ''; i.src = url; i.alt = ''; i.draggable = false;
      i.style.cssText = `left:${box.x * S}px;top:${box.y * S}px;width:${box.w * S}px;height:${box.h * S}px;opacity:${f && !drawn ? 0.35 : 1}`; layer.append(i); if (f && !drawn) tiles(f.tiles);
    } catch { layer.innerHTML = ''; tip.hidden = false; tip.textContent = 'The map image could not be loaded. Objectives and route are still correct.'; }
  };

  let nodes = [];
  const say = t => { if (t) { tip.textContent = t; tip.hidden = false; } else tip.hidden = true; };
  const add = (cls, p, label, title, tag = 'span', color) => {
    const n = document.createElement(tag); n.className = cls; n.textContent = label;
    if (color) { n.style.background = color; n.style.color = ink(color); }
    if (title) { if (tag === 'button') n.setAttribute('aria-label', title); else n.title = title; n.onmouseenter = n.onfocus = () => say(title); n.onmouseleave = n.onblur = () => say(''); }
    pts.append(n); const [x, y] = project(key, p.x, p.z); nodes.push({ n, x, y, p, cls }); return n;
  };
  const need = e => exitText(M, e);
  const mark = (layerKey, p, name, title, tag) => { if (!p) return; const n = add('mark' + (prefs.names && name ? ' named' : ''), p, prefs.names ? name || '' : '', title || name, tag); n.style.setProperty('--c', LAYERS[layerKey][1]); return n; };
  const build = () => {
    pts.innerHTML = ''; nodes = [];
    for (const k of ['pmc', 'shared', 'scav']) if (on(k)) for (const e of info.extracts) if (e.faction === k) { const w = need(e); mark(k, e.position, M.exitName(e.name) + (w && k === 'pmc' ? ' *' : ''), `${M.exitName(e.name)} (${LAYERS[k][0]})${w ? ': ' + w : ''}`); }
    if (on('transit')) for (const t of info.transits) { const w = need(t); mark('transit', t.position, M.mapText(t.description) + (w ? ' *' : ''), M.mapText(t.description) + (w ? ': ' + w : '')); }
    if (on('spawnPmc')) for (const s of thin(info.spawns.filter(s => s.categories.includes('player') && (s.sides.includes('pmc') || s.sides.includes('all'))), 12)) mark('spawnPmc', s.position, '', 'PMC spawn');
    if (on('spawnScav')) for (const s of thin(info.spawns.filter(s => s.categories.includes('player') && s.sides.includes('scav')), 12)) mark('spawnScav', s.position, '', 'Scav spawn');
    if (on('boss')) for (const z of info.bossZones) for (const l of z.zones) mark('boss', l.p, `${M.mapText(z.mob)} ${Math.round(z.chance * 100)} %`, `${M.mapText(z.mob)}: ${Math.round(z.chance * 100)} % chance per raid, ${Math.round(l.chance * 100)} % of that here`);
    // Keycard-Raeume in der Farbe ihrer Karte, Standard an; ein Klick zeigt in der Suche, wo es die Karte gibt.
    if (on('cards')) for (const r of rooms) { const n = add('card', r.p, prefs.names ? r.short : '', `${r.card} keycard: ${r.name}` + (r.name.includes(r.short) ? '' : ` (${r.short})`), 'button', r.color); n.onclick = () => choose(r.key); }
    if (on('locks')) for (const l of info.locks) if (!on('cards') || !rooms.some(r => r.key === l.key)) mark('locks', l.position, '', 'Key: ' + M.item(l.key) + (l.needsPower ? ' (needs power)' : ''));
    if (on('switches')) for (const s of info.switches) mark('switches', s.position, 'Switch', 'Switch');
    if (on('guns')) for (const g of info.guns) mark('guns', g.position, 'MG/AGS', 'Stationary weapon: ' + M.item(g.stationaryWeapon));
    if (on('btr')) for (const x of btrStops) { const n = mark('btr', x, M.mapText(x.name), 'BTR stop: ' + M.mapText(x.name) + (info.btr.length ? '' : ' (approximate location)') + (btrLive ? '. Click if the BTR is standing here right now.' : ''), btrLive ? 'button' : 'span'); if (btrLive) n.onclick = () => { onBtr(x); drive(); }; }
    if (prefs.loot.length) for (const l of info.loot) { const kind = M.lootKind[l.lootContainer], x = LOOTOF[kind]; if (x && l.position && prefs.loot.includes(kind)) add('loot', l.position, x.sign, x.n, 'span', x.color); }
    if (prefs.docs.length) { const { season, spots } = docsOf(info); for (const s of spots) if (prefs.docs.includes(s.k)) { const [n, sign, color] = DOCS[s.k]; add('loot doc', s.p, sign, [n + ': can spawn here', floorAt(key, s.p), s.note, season < SEASON ? `season ${season} spot` : ''].filter(Boolean).join(' · '), 'span', color); } }
    for (const n of notes) add('pin story', n.p, '✦', n.title, 'button');
    for (const o of others) add('pin other', o.p, '', o.title, 'button', o.color);
    // Weitere moegliche Orte desselben Ziels tragen dieselbe Nummer, nur blasser.
    for (const g of seen()) for (const [i, p] of [...g.alts, g.p].entries()) { const main = i === g.alts.length, n = add(`pin num ${g.kind}${main ? '' : ' alt'}`, p, g.n, g.title, 'button', g.color); nodes[nodes.length - 1].g = main ? g : null; if (typeof g.n === 'number' && g.kind !== 'fig') nodes[nodes.length - 1].no = g.n; if (g.kind === 'kill') n.innerHTML = GUN; if (g.count > 1) n.dataset.count = '×' + g.count; if (g.ring) { n.style.setProperty('--ring', g.ring); n.classList.add('ring'); } n.onclick = () => openPop({ id: g.id, q: g.q?.id, n: g.n, p }); }
    // Suchtreffer: Tueren als Faehnchen ueber dem Ort, damit Nummern darunter lesbar bleiben, alles andere als Punkt.
    if (hit) hit.spots.forEach((s, i) => { const door = s.t === 'door' || s.t === 'trunk', n = add(`find ${s.t}${hit.spots.length > 80 ? ' tiny' : ''}`, s.p, '', [hit.n + ({ door: ': door', trunk: ': trunk', spawn: ': can spawn here' }[s.t] || ''), floorAt(key, s.p), s.note].filter(Boolean).join(' · '), 'button'); if (door) n.innerHTML = KEYSIGN; n.dataset.i = i; n.classList.toggle('sel', mem.spot === i); n.onclick = () => goSpot(i); });
    shade();
  };
  // Ziele auf anderen Etagen abblenden; bei bekannter Position hoeher oder tiefer anzeigen.
  const shade = () => { for (const { n, f } of crew) n.querySelector('.fl').textContent = floors.length && (floorOf(floors, f.me)?.n || null) !== mem.floor ? ' · ' + floorName(floorOf(floors, f.me)) : ''; for (const x of nodes) { if (!x.cls.startsWith('pin') && !x.cls.startsWith('loot') && !x.cls.startsWith('find') && x.cls !== 'card') continue; const f = floorOf(floors, x.p); x.n.classList.toggle('off', !x.g?.areas.length && !(x.g?.count > 1) && floors.length > 0 && (f?.n || null) !== mem.floor); const h = me ? x.p.y - me.y : 0; x.n.dataset.h = h >= 3 ? '▲' : h <= -3 ? '▼' : ''; } };

  const turn = p => { const [ax, ay] = project(key, p.x, p.z), [bx, by] = project(key, p.x + p.fx, p.z + p.fz); return `rotate(${Math.atan2(bx - ax, ay - by) * 180 / Math.PI}deg)`; };
  const crew = friends.map(f => {
    const n = document.createElement('div'), z = prefs.meSize * 0.85, a = document.createElement('div'), t = document.createElement('span'); n.className = 'friend' + (f.other ? ' faded' : ''); n.style.setProperty('--c', f.color);
    a.style.cssText = `width:${z}px;height:${z}px;margin:${-z / 2}px 0 0 ${-z / 2}px;transform:${turn(f.me)}`; a.innerHTML = '<svg viewBox="-20 -20 40 40"><path d="M0-19 13 15 0 8-13 15Z" stroke="#101314" stroke-width="2.5" stroke-linejoin="round"/></svg>';
    t.style.top = z / 2 + 'px'; const b = document.createElement('b'), g = document.createElement('span'); b.textContent = f.name; g.dataset.ago = f.me.t; g.textContent = f.age; const fl = document.createElement('span'); fl.className = 'fl'; t.append(b, ' ', g, fl); if (f.other) t.append(' · other raid'); n.append(a, t); el.append(n); return { n, f };
  });
  // Etage selbst waehlen: beim Oeffnen einer Markierung ihre, bei einem neuen Screenshot die eigene. Von Hand gewaehlte bleibt bis dahin.
  const level = p => { mem.floor = floorOf(floors, p)?.n || null; };
  if (pop && mem.pop !== pop.id) level(pop.p); mem.pop = pop?.id;
  let you = null;
  if (me) {
    you = document.createElement('div'); you.className = 'me'; you.setAttribute('role', 'img'); you.setAttribute('aria-label', 'Your position'); const z = prefs.meSize; you.style.cssText = `width:${z}px;height:${z}px;margin:${-z / 2}px 0 0 ${-z / 2}px`;
    you.innerHTML = prefs.meStyle === 'dot' ? '<svg viewBox="-20 -20 40 40"><circle r="11" fill="#7fd0f0" stroke="#101314" stroke-width="3"/><path d="M0-20 6-12H-6Z" fill="#7fd0f0"/></svg>' : '<svg viewBox="-20 -20 40 40"><path d="M0-19 13 15 0 8-13 15Z" fill="#7fd0f0" stroke="#101314" stroke-width="2.5" stroke-linejoin="round"/></svg>';
    you.style.transform = turn(me); el.append(you);
    if (mem.shot !== me.t) level(me);
  }
  const at = p => { const [x, y] = project(key, p.x, p.z); return [v.x + x * v.k, v.y + y * v.k]; };
  const fit = () => { const k = Math.min(el.clientWidth / box.w, el.clientHeight / box.h) * 0.97; return { k, x: (el.clientWidth - box.w * k) / 2 - box.x * k, y: (el.clientHeight - box.h * k) / 2 - box.y * k }; };
  let v = mem.view || fit(), lastK = 0;
  const center = () => { const k = v.k, [x, y] = project(key, me.x, me.z); v = { k, x: el.clientWidth / 2 - x * k, y: el.clientHeight / 2 - y * k }; mem.view = v; };
  if (me && mem.follow && mem.shot !== me.t) center(); // nur bei neuer Position springen, nicht bei jedem Klick
  if (me) mem.shot = me.t;
  // Fahrender BTR: je moeglichem Ort ein Zeichen, unwahrscheinlichere blasser. Laeuft ohne Neuzeichnen der Karte.
  const cars = [];
  const drive = () => {
    const l = btrLive && on('btr') ? btrLive() : [];
    while (cars.length < l.length) { const n = document.createElement('div'); n.className = 'btrcar'; n.innerHTML = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M-9-10 0-18 9-10V16H-9Z" fill="#ff7ac8" stroke="#101314" stroke-width="2.5" stroke-linejoin="round"/><circle r="5" fill="#101314"/><path d="M0 0V-13" stroke="#101314" stroke-width="2.5"/></svg><span></span>'; el.append(n); cars.push(n); }
    cars.forEach((n, i) => {
      const c = l[i]; n.hidden = !c; if (!c) return; const [x, y] = at(c), t = `BTR${c.p < 0.95 ? ` ${Math.round(c.p * 100)} %` : ''}: ${btrText(c)}`; n.style.left = x + 'px'; n.style.top = y + 'px'; n.classList.toggle('faded', i > 0);
      if (c.dx || c.dz) { const [x2, y2] = at({ x: c.x + c.dx, z: c.z + c.dz }); n.firstChild.style.transform = `rotate(${Math.atan2(x2 - x, y - y2) * 180 / Math.PI}deg)`; }
      if (n.lastChild.textContent !== t) n.lastChild.textContent = t;
    });
  };
  clearInterval(btrTimer); if (btrLive) btrTimer = setInterval(() => { if (el.isConnected) drive(); else clearInterval(btrTimer); }, 250);
  /** Nummern, die sich beim aktuellen Zoom ueberdecken, stehen zusammen in einer laenglichen Blase (2/3/4), alle anderen einzeln. Liefert je Blase und Einzelnummer den echten (x, y) und den gezeichneten Ort s in Pixeln. */
  let spots = [];
  const arrange = () => {
    for (const b of pts.querySelectorAll('.bundle')) b.replaceWith(...b.children);
    const nums = nodes.filter(n => n.cls.startsWith('pin num')), d = nums.some(n => n.n.classList.contains('ring')) ? 28 : 23, able = nums.filter(n => n.no); for (const n of nums) n.n.hidden = false;
    const list = nums.filter(n => !n.no).map(n => ({ x: n.x * v.k, y: n.y * v.k, l: [n] }));
    for (const l of bundle(able.map(n => [n.x * v.k, n.y * v.k]), d)) {
      const all = l.map(i => able[i]), mean = k => all.reduce((s, n) => s + n[k], 0) / all.length * v.k, c = { x: mean('x'), y: mean('y'), l: all }; list.push(c); if (all.length < 2) continue;
      // Jede Nummer nur einmal; der Hauptort geht vor weiteren moeglichen Orten.
      const show = all.filter(n => !all.some(o => o !== n && o.no === n.no && (o.g && !n.g || !!o.g === !!n.g && all.indexOf(o) < all.indexOf(n)))).sort((a, b) => a.no - b.no); for (const n of all) n.n.hidden = !show.includes(n);
      if (show.length > 1) { c.box = document.createElement('span'); c.box.className = 'bundle'; pts.append(c.box); for (const { n } of show) { n.style.left = n.style.top = 'auto'; c.box.append(n); } }
    }
    for (const c of list) c.w = c.box ? Math.max(0, c.box.offsetWidth - d + 2) / 2 : 0;
    spread(list.map(c => [c.x, c.y]), d, list.map(c => c.w)).forEach((s, i) => { const c = list[i]; c.s = s; for (const n of c.l) { n.s = s; n.w = c.w; } for (const e of c.box ? [c.box] : c.l.map(n => n.n)) { e.style.left = s[0] + 'px'; e.style.top = s[1] + 'px'; } });
    return list;
  };
  const draw = force => {
    layer.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k / S})`; pts.style.transform = `translate(${v.x}px,${v.y}px)`;
    if (force || lastK !== v.k) {
      for (const n of nodes) { n.s = null; n.w = 0; n.n.style.left = n.x * v.k + 'px'; n.n.style.top = n.y * v.k + 'px'; } lastK = v.k; spots = arrange();
    }
    // Verschobene Nummern zeigen mit einer Linie auf ihren echten Ort.
    leads.innerHTML = spots.filter(n => Math.hypot(n.s[0] - n.x, n.s[1] - n.y) > 5).map(n => { const x = v.x + n.x, y = v.y + n.y; return `<path d="M${x} ${y}L${v.x + n.s[0]} ${v.y + n.s[1]}"/><circle cx="${x}" cy="${y}" r="2.5"/>`; }).join('');
    drive(); if (you) { const [x, y] = at(me); you.style.left = x + 'px'; you.style.top = y + 'px'; }
    for (const { n, f } of crew) { const [x, y] = at(f.me); n.style.left = x + 'px'; n.style.top = y + 'px'; }
    $('.ftrails').innerHTML = crew.map(({ f }) => `<polyline fill="none" stroke="${f.color}" stroke-width="2" stroke-opacity=".6" points="${f.trail.map(p => at(p).join()).join(' ')}"/>`).join('');
    // Alle Strecken, die der BTR nehmen kann: dunkler Rand, damit die Linie auf den Strassen lesbar bleibt.
    const ways = on('btr') && btr ? btr.paths.map(l => l.map(p => at(p).join()).join(' ')) : [];
    $('.btr').innerHTML = [['#0a0d0e', 7, 0.55], [LAYERS.btr[1], 3.5, 0.9]].map(([c, w, o]) => `<g fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linejoin="round" stroke-linecap="round">${ways.map(w => `<polyline points="${w}"/>`).join('')}</g>`).join('');
    past.setAttribute('points', trail.map(p => at(p).join()).join(' '));
    // Figuren-Fundorte liegen auf der Route.
    const along = (k, exit) => nodes.filter(n => n.g && (n.g.kind === k || (k === 'main' && n.g.kind === 'fig')) && (exit === undefined || !!n.g.exit === exit)).map(n => `${v.x + n.x * v.k},${v.y + n.y * v.k}`), start = me ? [at(me).join()] : [], main = [...start, ...along('main')], opt = along('rest', false), out = [...along('main', true), ...along('rest', true)];
    // Die optionale Route zweigt vor dem Ausgang ab und fuehrt am Ende dorthin.
    const side = opt.length ? [...[...start, ...along('main', false)].slice(-1), ...opt, ...out.slice(0, 1)] : along('rest', true).length ? [...main.slice(-1), ...along('rest', true).slice(0, 1)] : [];
    line.setAttribute('points', main.join(' ')); el.querySelector('.opt').setAttribute('points', side.join(' '));
    el.querySelector('.keyline').innerHTML = (main.length ? '<span><i style="border-color:#e58a3c"></i>Route</span>' : '') + (side.length ? '<span><i style="border-color:#69b4d8;border-top-style:dotted"></i>Optional route</span>' : '') + (ways.length ? `<span title="All roads the BTR can take. Which route it drives differs per raid."><i style="border-color:${LAYERS.btr[1]};border-top-style:solid"></i>Possible BTR path${btr.chance ? ` (${btr.chance})` : ''}${btrLive ? ', position estimated' : ''}</span>` : '') + (groups.some(g => g.kind === 'fig') ? '<span><b class="fkey"></b>Figurine spot</span>' : '') + (groups.some(g => g.kind === 'kill') ? `<span class="kkey">${GUN}Fight in this area</span>` : '');
    zones.innerHTML = seen().flatMap(g => g.areas.map(a => `<polygon class="area" points="${a.map(p => at(p).join()).join(' ')}" style="--c:${g.color || { rest: '#69b4d8', kill: '#ee7a66' }[g.kind] || '#f0a24a'}"/>`)).join('') + (on('hazards') ? info.hazards.filter(h => h.outline?.length).map(h => `<polygon points="${h.outline.map(p => at(p).join()).join(' ')}" fill="#e0705f" fill-opacity="${prefs.zone}" stroke="#e0705f" stroke-opacity=".6" ${h.hazardType === 'sniper' ? 'stroke-dasharray="4 3"' : ''}/>`).join('') : '');
    placePop();
  };
  /* Vorschau zu einer Nummer */
  const placePop = () => {
    if (!pop) return; const n = nodes.find(x => x.g?.id === pop.id && x.p === pop.p), [px, py] = n?.s ? [v.x + n.s[0], v.y + n.s[1]] : at(pop.p), w = popEl.offsetWidth, h = popEl.offsetHeight, gap = 20 + (n?.w || 0);
    const left = px + gap + w < el.clientWidth - 8 ? px + gap : px - gap - w;
    popEl.style.left = Math.max(8, Math.min(el.clientWidth - w - 8, left)) + 'px'; popEl.style.top = Math.max(8, Math.min(el.clientHeight - h - 8, py - 30)) + 'px';
  };
  const showPop = () => { popEl.hidden = !pop; if (pop) { popEl.innerHTML = popHtml(pop); popEl.querySelector('[data-close]').onclick = () => openPop(null); placePop(); } };
  const openPop = p => { const old = mem.floor; pop = p; mem.pop = p?.id; if (p) level(p.p); onPop(p); if (mem.floor !== old) { paint(); shade(); buildTools(); } showPop(); };
  const zoom = (f, cx = el.clientWidth / 2, cy = el.clientHeight / 2) => {
    const lo = fit().k * 0.7, k = Math.min(lo * 25, Math.max(lo, v.k * f)); f = k / v.k;
    v = { k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f }; mem.view = v; draw();
  };
  const step = () => 1 + 0.4 * prefs.zoomSpeed; // nur Knoepfe und Tasten zoomen, das Mausrad scrollt die Seite
  const pan = (x, y) => { v = { ...v, x: v.x + x, y: v.y + y }; mem.view = v; draw(); };
  const whole = () => { v = fit(); mem.view = null; draw(); };
  /* Suche: Treffer bleiben je Karte stehen, bis sie geleert werden */
  let hit = find && mem.find ? find.get(mem.find) : null, mark1 = 0;
  // Was das Suchfeld verdeckt: neben der Karte ein Streifen links, auf dem Handy die obere Haelfte.
  const beside = () => (el.clientWidth > 528 ? 276 : 0), above = () => (el.clientWidth > 528 ? 40 : el.clientHeight * 0.5);
  /** Ausschnitt so waehlen, dass alle Orte frei neben Suchfeld und Knoepfen liegen. */
  const aim = list => {
    const ps = list.map(s => project(key, s.p.x, s.p.z)), xs = ps.map(p => p[0]), ys = ps.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0, lo = fit().k, left = beside(), w = el.clientWidth - left, top = above(), h = el.clientHeight - top;
    const k = Math.max(lo * 0.3, Math.min(lo * 4.5, (w - 90) / (dx || 1e-6), (h - 90) / (dy || 1e-6))); v = { k, x: left + w / 2 - (x0 + dx / 2) * k, y: top + h / 2 - (y0 + dy / 2) * k }; mem.view = v;
  };
  const showFind = () => {
    fbox.hidden = !mem.open && !hit; if (mem.open) { fbox.innerHTML = `<div class="fhits" role="listbox" aria-label="Search results">${find.hits(field.value)}</div>`; mark1 = field.value.trim() ? 0 : -1; light(); } else if (hit) { fbox.innerHTML = `<div class="fpanel">${find.panel(hit)}</div>`; find.load(hit, () => { if (el.isConnected && !mem.open) showFind(); }); }
  };
  const light = () => fbox.querySelectorAll('[role=option]').forEach((b, i) => { b.classList.toggle('on', i === mark1); b.setAttribute('aria-selected', i === mark1); if (i === mark1) b.scrollIntoView({ block: 'nearest' }); });
  const refresh = () => { build(); draw(true); buildTools(); };
  const goSpot = i => { const s = hit.spots[i], old = mem.floor; mem.spot = i; level(s.p); if (mem.floor !== old) paint(); const k = Math.max(v.k, fit().k * 3), [x, y] = project(key, s.p.x, s.p.z); v = { k, x: (el.clientWidth + beside()) / 2 - x * k, y: (el.clientHeight + above()) / 2 - y * k }; mem.view = v; refresh(); };
  const choose = (id, map) => {
    const e = map && map !== key ? null : find.get(id);
    if (!e) { const to = map || find.first(id); if (!to) return; mem.open = false; field.blur(); memory[to] = { ...(memory[to] || { floor: null, view: null, follow: false, shot: 0 }), find: id, spot: null, open: false, q: null, aim: true }; return onSeek(to); }
    hit = e; Object.assign(mem, { find: id, spot: null, open: false, q: e.n }); field.value = e.n; field.blur(); if (pop) openPop(null);
    see(); refresh(); showFind(); fbox.scrollTop = 0;
  };
  /** Etage des Treffers: die der Tuer, sonst die gemeinsame aller Orte. */
  const see = () => { const doors = hit.spots.filter(s => s.t === 'door' || s.t === 'trunk'), l = new Set((doors.length ? doors.slice(0, 1) : hit.spots).map(s => floorOf(floors, s.p)?.n || null)), old = mem.floor; if (l.size === 1) mem.floor = [...l][0]; if (mem.floor !== old) paint(); aim(hit.spots); };
  const clearFind = () => { hit = null; Object.assign(mem, { find: null, spot: null, open: false, q: '' }); field.value = ''; refresh(); showFind(); say(''); };
  field.value = mem.q ?? hit?.n ?? '';
  if (!find) field.hidden = true;
  field.onfocus = () => { mem.open = true; if (hit) field.select(); showFind(); };
  field.oninput = () => { if (!field.value && hit) clearFind(); mem.q = field.value; mem.open = true; showFind(); };
  field.onkeydown = e => {
    const all = [...fbox.querySelectorAll('[role=option]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!all.length) return; mark1 = (mark1 + (e.key === 'ArrowDown' ? 1 : mark1 < 0 ? 0 : -1) + all.length) % all.length; light(); }
    else if (e.key === 'Enter') { if (!field.value.trim() && mark1 < 0) return; all[Math.max(0, mark1)]?.click(); } else if (e.key === 'Escape') { if (hit) closeHits(); else clearFind(); field.blur(); } else return;
    e.preventDefault(); e.stopPropagation();
  };
  const closeHits = () => { mem.open = false; if (hit) { field.value = hit.n; mem.q = hit.n; } showFind(); };
  fbox.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.part) fbox.scrollTop = b.dataset.part === 'here' ? 0 : fbox.querySelector('[data-in=away]').offsetTop - b.offsetHeight * 2; else if (b.dataset.find) choose(b.dataset.find, b.dataset.map); else if (b.dataset.spot) goSpot(+b.dataset.spot); else if ('unfind' in b.dataset) clearFind(); };
  fbox.onpointerover = e => { const i = e.target.closest?.('[data-spot]')?.dataset.spot; pts.querySelectorAll('.find').forEach(n => n.classList.toggle('hot', i !== undefined && n.dataset.i === i)); };
  fbox.onpointerleave = () => pts.querySelectorAll('.find.hot').forEach(n => n.classList.remove('hot'));
  const spot = e => { const r = el.getBoundingClientRect(), ux = (e.clientX - r.left - v.x) / v.k, uy = (e.clientY - r.top - v.y) / v.k; return unproject(key, ux, uy); };
  let cursor = null;
  let drag = null;
  el.onpointerdown = e => { if (e.target.closest('button, .mapmenu, .qpop, .mapfind')) return; if (mem.open) { closeHits(); field.blur(); } drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => {
    if (prefs.cursor) { cursor = spot(e); coords.hidden = false; coords.textContent = `x ${cursor[0].toFixed(1)}  z ${cursor[1].toFixed(1)}  (C copies)`; }
    if (!drag) return; pan(e.clientX - drag.x, e.clientY - drag.y); drag = { ...drag, x: e.clientX, y: e.clientY };
  };
  el.onpointerup = el.onpointercancel = e => { if (drag && pop && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) openPop(null); drag = null; };
  el.onkeydown = e => {
    if (e.key === 'Escape' && pop) return openPop(null);
    if (e.target !== el || e.ctrlKey || e.metaKey || e.altKey) return; const s = 60 * prefs.panSpeed, k = { ArrowLeft: [s, 0], ArrowRight: [-s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
    if (k) pan(...k); else if (e.key === '+') zoom(step()); else if (e.key === '-') zoom(1 / step()); else if (e.key === '0') whole(); else if (e.key === 'c' && cursor) navigator.clipboard?.writeText(cursor.map(x => x.toFixed(2)).join(', ')); else return;
    e.preventDefault();
  };

  const tool = (label, title, active, fn, cls = '') => { const x = document.createElement('button'); x.textContent = label; x.title = title; x.className = (active ? 'on ' : '') + cls; x.onclick = () => { fn(); buildTools(); }; tools.append(x); return x; };
  const mhead = (d, text) => { const h = document.createElement('p'); h.className = 'mhead'; h.textContent = text; d.append(h); };
  /** Gruppe im Filter: alle an oder aus, darunter einzeln. pref: Einstellung mit den gewaehlten Arten, all: Art -> Name, n: Anzahl je Art auf dieser Karte. */
  const group = (d, pref, id, [name, sign, color, all], n) => {
    const kinds = Object.keys(all), here = kinds.filter(k => n[k]); if (!here.length) return;
    const row = (parent, label, count, sign, color) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; l.append(i); if (sign) { const s = document.createElement('b'); s.className = 'lsign'; s.style.background = color; s.textContent = sign; l.append(s); } l.append(`${label} (${count})`); parent.append(l); return i; };
    const set = (kinds, val) => { prefs[pref] = [...prefs[pref].filter(k => !kinds.includes(k)), ...(val ? kinds : [])]; onPref(pref, prefs[pref]); build(); draw(true); };
    const g = row(d, name, here.reduce((s, k) => s + n[k], 0), sign, color), subs = [];
    const sync = () => { const c = here.filter(k => prefs[pref].includes(k)).length; g.checked = c === here.length; g.indeterminate = c > 0 && c < here.length; subs.forEach(([k, i]) => { i.checked = prefs[pref].includes(k); }); };
    g.onchange = () => { set(kinds, g.checked); sync(); };
    if (here.length > 1) { const x = document.createElement('details'), s = document.createElement('summary'), key = pref + ':' + id; s.textContent = 'Pick individually'; x.append(s); x.open = !!mem[key]; x.ontoggle = () => { mem[key] = x.open; }; for (const k of here) { const i = row(x, all[k], n[k], ...(pref === 'docs' ? DOCS[k].slice(1, 3) : [])); i.onchange = () => { set([k], i.checked); sync(); }; subs.push([k, i]); } d.append(x); }
    sync();
  };
  /** Beute: je Gruppe an oder aus, darunter die einzelnen Behaelterarten dieser Karte. */
  const lootMenu = d => {
    const n = {}; for (const l of info.loot) { const k = M.lootKind[l.lootContainer]; n[k] = (n[k] || 0) + 1; }
    mhead(d, info.loot.length ? 'Loot' : 'Loot: no data for this map');
    for (const [id, g] of Object.entries(LOOT)) group(d, 'loot', id, g, n);
  };
  /** Battlepass-Dokumente dieser Karte. */
  const docMenu = d => {
    const { season, spots } = docsOf(info), n = {}; for (const s of spots) n[s.k] = (n[s.k] || 0) + 1;
    mhead(d, season ? 'Battle Pass' : M.noLoot ? 'Battle Pass: tarkov.dev has no spawn data right now, try again later' : 'Battle Pass: no known spots on this map');
    group(d, 'docs', 'all', ['Document spawns', 'D', '#f4efe0', Object.fromEntries(Object.entries(DOCS).map(([k, x]) => [k, x[0]]))], n);
    if (season && season < SEASON) { const p = document.createElement('p'); p.className = 'small dim mnote'; p.textContent = `Season ${season} spots. The game data has none for season ${SEASON} yet.`; d.append(p); }
  };
  const seen = () => groups.filter(g => (g.kind === 'story' ? prefs.story : g.kind === 'start' ? prefs.start : g.kind === 'rest' ? prefs.rest : true));
  let open = mem.menu || false;
  const buildTools = () => {
    tools.innerHTML = '';
    if (floors.length) tool('Main floor', 'Show main floor', !mem.floor, () => { mem.floor = null; paint(); shade(); });
    for (const f of floors) tool(FLOORNAME[f.n] || f.n, 'Show floor', mem.floor === f.n, () => { mem.floor = f.n; paint(); shade(); });
    if (me) tool('Follow me', 'Keep the map centered on you without zooming', mem.follow, () => { mem.follow = !mem.follow; if (mem.follow) { center(); draw(); } });
    tool('Filter', 'Choose what the map shows', open, () => { open = mem.menu = !open; }).setAttribute('aria-expanded', open);
    tool('+', 'Zoom in', false, () => zoom(step())); tool('−', 'Zoom out', false, () => zoom(1 / step())); tool('All', 'Show the whole map', false, whole);
    tool(document.fullscreenElement === el ? 'Exit fullscreen' : 'Fullscreen', 'Map in fullscreen', false, () => { document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.(); });
    if (!open) return;
    const d = document.createElement('div'); d.className = 'mapmenu';
    const box = (label, val, fn, c) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.checked = val; i.onchange = () => { fn(i.checked); build(); draw(true); }; l.append(i); if (c) { const s = document.createElement('i'); s.style.background = c; l.append(s); } l.append(label); d.append(l); };
    for (const [k, [n, c]] of Object.entries(LAYERS)) if (k === 'cards' ? rooms.length : k !== 'btr' || btr || btrStops.length) box(n, on(k), x => { prefs.layers = { ...prefs.layers, [k]: x }; onPref('layers', prefs.layers); }, c);
    for (const [k, n, c] of [['rest', 'Optional route', '#69b4d8'], ['story', 'Active story steps', '#c9a6e8'], ['start', 'Startable story chapters', '#c9a6e8']]) box(`${n} (${groups.filter(g => g.kind === k).length})`, prefs[k], x => { prefs[k] = x; if (!x && pop && (k === 'rest') === !!pop.q) openPop(null); onPref(k, x); }, c);
    lootMenu(d); docMenu(d);
    box('Show names', prefs.names, x => { prefs.names = x; onPref('names', x); });
    box('Coordinates at the cursor', prefs.cursor, x => { prefs.cursor = x; onPref('cursor', x); if (!x) coords.hidden = true; });
    tools.append(d);
  };
  if (mem.aim && hit) see(); mem.aim = false;
  build(); buildTools(); paint(); draw(true); showPop(); if (find) showFind();
  sizes?.disconnect(); sizes = new ResizeObserver(() => { if (!mem.view) v = fit(); draw(true); }); sizes.observe(el);
  el.onfullscreenchange = () => { buildTools(); };
}

function thin(list, d) { const out = []; for (const s of list) if (!out.some(o => Math.hypot(o.position.x - s.position.x, o.position.z - s.position.z) < d)) out.push(s); return out; }
/** Umkehrung von project(): aus drei Stuetzpunkten, da die Abbildung affin ist. */
export function unproject(key, u, v) {
  const o = project(key, 0, 0), x = project(key, 1, 0), z = project(key, 0, 1), a = x[0] - o[0], b = z[0] - o[0], c = x[1] - o[1], d = z[1] - o[1], det = a * d - b * c, p = u - o[0], q = v - o[1];
  return [(p * d - b * q) / det, (a * q - p * c) / det];
}
