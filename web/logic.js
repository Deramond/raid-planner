// Quest-Zustand und Raid-Optimierer. Kein DOM, damit alles in tests.html pruefbar ist.
import { squadHelp } from './squad.js';
import { MAPS, mapKey } from './maps.js';

const RAID_TYPES = new Set(['visit', 'extract', 'findQuestItem', 'plantItem', 'plantQuestItem', 'mark', 'shoot', 'useItem', 'experience']);
const ITEM_TYPES = new Set(['giveItem', 'findItem', 'sellItem']);
// Diese Ziele erledigen sich nicht durch einen Raid; der Mehr-Raid-Plan darf sie nicht als erledigt annehmen.
const HARD_TYPES = new Set(['traderLevel', 'traderStanding', 'skill', 'globalVariable', 'taskStatus', 'buildWeapon', 'sellItem']);
const ANYWHERE_FROM = 6; // ab so vielen Karten gilt ein Ziel als "ueberall machbar"

/** Fehler in den Quest-Daten, mit dem Wiki abgeglichen. maps: richtige Karten, keysOf: gleiche Schluessel wie dieses Ziel, say: Ersetzungen im englischen Text. */
const FIX = {
  '5b478f6886f774464201225a': { maps: ['factory'] }, // Vitamins: Behaelter liegt nur noch auf Factory
  '675c1cf4a757ddd00404f0a6': { maps: ['customs'] }, // Work Smarter
  '61a61c085d06a344766f3a29': { maps: ['lighthouse', 'ground-zero', 'reserve', 'shoreline', 'streets-of-tarkov'] }, // Counteraction: Reserve fehlt
  '64f5deac39e45b527a7c4235': { maps: ['streets-of-tarkov', 'shoreline', 'ground-zero'], say: [['20 PMCs', '10 PMCs'], ['Lighthouse, Customs, or Reserve', 'Streets of Tarkov, Shoreline, or Ground Zero']] }, // Job for a Patriot
  '684812156189183883f13947': { maps: ['the-lab', 'reserve'] }, // New Beginning 3: Raider
  '68481a8eda10b760b3b1a73f': { maps: ['lighthouse'] }, // New Beginning 4: Rogues
  '6848100b00afffa81f09e36b': { maps: ['the-lab'] }, '68481881f43abfdda205836f': { maps: ['the-lab'] }, '68483a05801f8d9e40ac05b1': { maps: ['streets-of-tarkov'] }, // Uebergaenge zaehlen nur dort, wo sie beginnen
  '5979ef7986f77431307dc514': { keysOf: '5979ef4586f77431307dc513' }, // Golden Swag: beide Ziele in Zimmer 303
};
/** Was ein Ausgang ausser dem in den Daten genannten Preis verlangt (Wiki): items je Gruppe eines, note als Hinweis. Schluessel ist der interne Name. */
const GREEN = { items: [['6217726288ed9f0845317459', '62389aaba63f32501b1b444f']], note: 'fire it inside the flare area' }, CLIMB = { items: [['5c0126f40db834002a125382'], ['5c12688486f77426843c7d32']], note: 'no body armor allowed' };
const EXIT_NEEDS = {
  ex_customs_pmc_flare: GREEN, wood_sniper_exit: GREEN, ex_interchange_pmc_sniper: GREEN, E9_sniper: GREEN, Sniper_exit: GREEN, Heli: GREEN,
  Alpinist: CLIMB, Alpinist_light: CLIMB, RedRebel_alp: CLIMB,
  ex_customs_pmc_zb1013: { items: [['6aa2f6565d82e97ee9076820']] }, ex_interchange_pmc_saferoom: { items: [['5e42c81886f7742a01529f57']] }, 'Gate m': { items: [['5448ba0b4bdc2d02308b456c']] }, Cellars: { items: [['5448ba0b4bdc2d02308b456c']] },
  'V-Ex_light': { name: 'Road to Military Base V-Ex', like: ['shoreline', 'Shorl_V-Ex'] }, // fehlt bei tarkov.dev; laut Wiki gleicher Preis wie auf Shoreline
};
const LABS = [['5c94bbff86f7747ee735c08f']], TRANSIT_NEEDS = { 5: LABS, 14: LABS, 43: [['679b9819a2f2dd4da9023512']], 51: [['6a8c4c7999baf8bd5802f7fe']] }; // Zugangskarten und Reparatursatz
const CASH = ['5449016a4bdc2d6f028b456f', '569668774bdc2da2298b4568'];
/** Gegenstaende fuer einen Ausgang oder Uebergang: [{ id, or, n, note, ext | transit | name }]. */
export function exitNeeds(e) {
  if (!e) return []; if (e.description) return (TRANSIT_NEEDS[e.id] || []).map(l => ({ id: l[0], or: l.slice(1), n: 1, note: '', transit: e.description }));
  const n = (e.name || '').trim(), x = EXIT_NEEDS[n] || {}, pay = e.transferItem && [e.transferItem.item, e.transferItem.count], to = x.name ? { name: x.name } : { ext: e.name };
  return [...(pay ? [{ id: pay[0], or: [], n: pay[1], note: /V-?Ex/i.test(n) || CASH[0] === pay[0] ? 'the price depends on your Scav karma' : '', ...to }] : []), ...(x.items || []).map(l => ({ id: l[0], or: l.slice(1), n: 1, note: x.note || '', ...to }))];
}
/** Ausgang (nicht die der Scavs) oder Uebergang an diesem Ort; bei mehreren der mit diesem Namen, sonst der naechste. */
export function exitAt(info, p, name) {
  const d = e => Math.hypot(e.position.x - p.x, e.position.z - p.z, (e.position.y - p.y) || 0), l = [...info.extracts || [], ...info.transits || []].filter(e => e.position && e.faction !== 'scav' && Math.hypot(e.position.x - p.x, e.position.z - p.z) < 5).sort((a, b) => d(a) - d(b));
  return (name && l.find(e => e.name?.trim() === name)) || l[0] || null;
}
/** Je Karte, was der verlangte Ausgang kostet. Ohne festen Ausgang nichts. */
function tolls(o, maps, at, info) {
  const out = {}; if (o.type !== 'extract') return out; const n = (o.exitName || '').trim();
  for (const k of maps) { const p = at[k]; if (!info[k]) continue; const l = exitNeeds(p?.length === 1 ? exitAt(info[k], p[0], n) : n && !p?.length ? { name: n, transferItem: info[EXIT_NEEDS[n]?.like?.[0]]?.extracts.find(e => e.name === EXIT_NEEDS[n].like[1])?.transferItem } : null); if (l.length) out[k] = l; }
  return out;
}
const KEY_NEAR = 100; // Meter; ein Schloss weiter weg gehoert nicht zu diesem Ziel
const keySets = l => (l || []).map(a => [a].flat().map(k => k?.id || k).filter(k => typeof k === 'string')).filter(a => a.length);

export function buildModel(raw, text, mapsRaw) {
  const mapById = {}, info = {}, loose = {};
  for (const m of Object.values(mapsRaw.maps)) {
    const k = mapKey(m.normalizedName);
    mapById[m.id] = { key: k, night: m.normalizedName === 'night-factory' };
    // Lose Beute auch der Varianten (Nacht, ab Level 21), v nennt sie.
    if (m.normalizedName !== 'ground-zero-tutorial') for (const l of m.lootLoose || []) if (l.position && l.items?.length) (loose[k] ||= []).push({ p: l.position, items: l.items, v: m.normalizedName });
    if (m.normalizedName === k) {
      const bosses = {};
      for (const b of m.bosses || []) {
        bosses[b.mob] = Math.max(bosses[b.mob] || 0, b.spawnChance);
        for (const e of b.escorts || []) bosses[e.mob] = Math.max(bosses[e.mob] || 0, b.spawnChance);
      }
      info[k] = {
        id: m.id, minutes: m.raidDuration, bosses, extracts: m.extracts || [], accessKeys: m.accessKeys || [], players: m.players || '',
        transits: m.transits || [], locks: m.locks || [], hazards: m.hazards || [], guns: m.stationaryWeapons || [], btr: m.btrStops || [], switches: m.switches || [], loot: m.lootContainers || [],
        spawns: m.spawns || [], bossZones: (m.bosses || []).filter(b => !/^pmc/i.test(b.mob)).map(b => ({ mob: b.mob, mobs: [b.mob, ...(b.escorts || []).map(e => e.mob)], chance: b.spawnChance, zones: (b.spawnLocations || []).map(l => ({ name: l.name, chance: l.chance, p: middle(l.positions) })) })),
      };
    }
  }
  for (const k in info) info[k].loose = loose[k] || [];
  // Welcher Schluessel auf welcher Karte welche Tuer oeffnet.
  const doors = {}; for (const k in info) for (const l of info[k].locks) if (l.key) ((doors[l.key] ||= {})[k] ||= []).push(l.position);
  const fits = (id, k, pts) => !doors[id] || !!doors[id][k] && (!pts?.length || doors[id][k].some(d => !d || pts.some(p => Math.hypot(p.x - d.x, p.z - d.z) < KEY_NEAR)));
  const quests = {};
  for (const t of Object.values(raw.tasks)) {
    const q = {
      id: t.id, name: text(t.id + ' name', t.normalizedName || t.id), trader: t.trader, wiki: t.wikiLink, level: t.minPlayerLevel || 0,
      faction: t.factionName || 'Any', kappa: !!t.kappaRequired, xp: t.experience || 0, delay: t.availableDelaySecondsMin || 0,
      reqs: (t.taskRequirements || []).map(r => ({ id: r.task, status: r.status || ['complete'] })),
      traderReqs: t.traderRequirements || [],
      dialogue: (t.otherRequirements || []).filter(Boolean).filter(r => r.type === 'dialogue').flatMap(r => r.traders || []),
      // Versteckte Zaehler des Spiels; ihr Stand steht in keiner Quelle und wird aus angenommenen Quests abgeleitet.
      gates: (t.otherRequirements || []).filter(r => r && r.type === 'globalVariable' && r.compareMethod === '>=').map(r => ({ id: r.variableId, v: r.value })),
      restartable: !!t.restartable, prestige: t.needPrestige ?? (t.requiredPrestige ? Object.values(raw.prestige || {}).find(p => p.id === t.requiredPrestige)?.prestigeLevel ?? null : t.normalizedName === 'new-beginning' ? 0 : null), slug: t.normalizedName || '', lk: !!t.lightkeeperRequired, fail: t.failureOutcome || {}, img: t.taskImageLink || null,
      failOn: (t.failConditions || []).filter(f => f.type === 'taskStatus').map(f => ({ id: f.task, status: f.status || ['complete'] })),
      keys: {}, objectives: [], start: t.startRewards || {}, finish: t.finishRewards || {},
    };
    // neededKeys wirft alle Schluessel einer Quest zusammen; genau sind nur die der einzelnen Ziele. Der Rest dient als Ersatz.
    const own = new Set((t.objectives || []).flatMap(o => keySets(o.requiredKeys).flat())), rest = (t.neededKeys || []).filter(k => !k.keys.some(i => own.has(i)));
    for (const o of t.objectives || []) {
      const ids = new Set(o.maps || []);
      if (!ids.size) for (const z of o.zones || []) ids.add(z.map);
      const fix = FIX[o.id] || {}, refs = fix.maps ? fix.maps.map(key => ({ key, night: false })) : [...ids].map(i => mapById[i]).filter(Boolean);
      const maps = [...new Set(refs.map(r => r.key))];
      const points = {};
      const add = (mid, p) => { const r = mapById[mid]; if (r && p) (points[r.key] ||= []).push({ x: p.x, y: p.y, z: p.z }); };
      for (const z of o.zones || []) add(z.map, z.position);
      for (const l of o.possibleLocations || []) for (const p of l.positions || []) add(l.map, p);
      for (const k in points) if (fix.maps && !maps.includes(k)) delete points[k]; else points[k] = dedupe(points[k]);
      // Je Karte: aus jeder Gruppe wird ein Schluessel gebraucht, [[A oder B], [C]].
      const need = {}, sets = keySets((fix.keysOf ? t.objectives.find(x => x.id === fix.keysOf) || o : o).requiredKeys);
      for (const k of maps) {
        const l = [...sets, ...(RAID_TYPES.has(o.type) ? rest.filter(r => mapById[r.map]?.key === k).map(r => r.keys) : [])].map(a => a.filter(i => fits(i, k, points[k]))).filter(a => a.length); if (!l.length) continue;
        need[k] = l; if (!o.optional) for (const a of l) if (!(q.keys[k] ||= []).some(b => b.join() === a.join())) q.keys[k].push(a);
      }
      // Grosse Flaechen (z. B. "schalte Gegner in diesem Lager aus") als Umriss behalten.
      const areas = {};
      for (const z of o.zones || []) {
        const r = mapById[z.map], l = z.outline || []; if (!r || l.length < 3) continue;
        const xs = l.map(p => p.x), zs = l.map(p => p.z); if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) < AREA_FROM && o.type !== 'shoot') continue;
        const a = areas[r.key] ||= []; if (!a.some(b => b[0].x === l[0].x && b[0].z === l[0].z)) a.push(l.map(p => ({ x: p.x, z: p.z })));
      }
      const extra = maps.length < ANYWHERE_FROM ? extraPoints(o, maps, points, info, mapById, text(o.id, '')) : {};
      const bring = o.type === 'mark' ? [o.markerItem || (o.items || [])[0]] : o.type === 'plantItem' ? o.items || [] : o.type === 'useItem' ? o.useAny || [] : [];
      q.objectives.push({
        id: o.id, type: o.type, text: (fix.say || []).reduce((s, [a, b]) => s.replace(a, b), text(o.id, o.type)), count: o.count > 0 ? o.count : 1, optional: !!o.optional, squad: squadHelp(o, t.wikiLink),
        raid: RAID_TYPES.has(o.type), item: ITEM_TYPES.has(o.type), hard: HARD_TYPES.has(o.type),
        areas, extra, toll: tolls(o, maps, { ...extra, ...points }, info), task: o.task || null, status: o.status || [], trader: o.trader || null, level: o.level || 0,
        need,
        maps, anywhere: RAID_TYPES.has(o.type) && (!maps.length || maps.length >= ANYWHERE_FROM),
        night: refs.length > 0 && refs.every(r => r.night), points, bring: bring.filter(Boolean),
        find: o.questItem?.id || o.questItem || null, items: o.items || [], fir: !!o.foundInRaid, targets: o.targetNames || [], weapons: o.usingWeapon || [],
        wear: wearParts(o.wearing, text(o.id, ''), o.id), mods: columns(o.usingWeaponMods),
        wearing: (o.wearing || []).flat().map(w => w.id || w).filter(w => typeof w === 'string'),
        distance: o.distance ? o.distance.value : 0, body: (o.bodyParts || []).length, hours: o.timeFromHour || o.timeUntilHour ? [o.timeFromHour, o.timeUntilHour] : null,
        exit: o.exitName || null, skill: o.skill ? { id: o.skill, v: o.level || o.skillLevel || 0 } : null,
      });
    }
    quests[q.id] = q;
  }
  const next = {};
  for (const q of Object.values(quests)) for (const r of q.reqs) if (quests[r.id]) (next[r.id] ||= []).push(q.id);
  const lastSeen = {}; for (const g of mapsRaw.goonReports || []) { const k = mapById[g.map]?.key; if (k) lastSeen[k] = Math.max(lastSeen[k] || 0, +g.timestamp); }
  // Behaelterart je ID; dieselbe Art kommt unter mehreren IDs vor.
  const lootKind = {}; for (const c of Object.values(mapsRaw.lootContainers || {})) lootKind[c.id] = c.normalizedName;
  return { quests, next, info, mapById, goons: lastSeen, lootKind };
}
const AREA_FROM = 25; // Meter
/** Ausruestung kommt als Liste erlaubter Zusammenstellungen. Daraus wird je Platz eine Auswahl: [[Helm A, Helm B], [Weste A]]. */
function columns(sets) {
  const l = (sets || []).map(s => [s].flat().map(x => x?.id || x).filter(x => typeof x === 'string')).filter(s => s.length); if (!l.length) return [];
  return Array.from({ length: Math.min(...l.map(s => s.length)) }, (_, i) => [...new Set(l.map(s => s[i]))]);
}
/** Manche Quests verlangen zwei Teile zusammen ("wearing A and B"), die Daten nennen sie aber wie Alternativen. */
const TOGETHER = ['65734c186dc1e402c80dc1a2', '666333e93962787efd64004a']; // Dandies, The Good Times - Part 1: gilt auch in anderen Quest-Sprachen
function wearParts(sets, text, id) {
  const c = columns(sets), tail = /\bwearing\b(.*)/is.exec(text)?.[1] || '';
  return c.length === 1 && sets.length === 2 && c[0].length === 2 && (TOGETHER.includes(id) || / and /i.test(tail)) ? c[0].map(i => [i]) : c;
}
/** Alles, was fuer ein Ziel getragen oder benutzt werden muss; je Eintrag genuegt eines der Teile. */
export const gearOf = o => [['weapon', o.weapons], ...(o.wear || (o.wearing?.length ? [o.wearing] : [])).map(l => ['item', l]), ...(o.mods || []).map(l => ['attachment', l])].filter(x => x[1]?.length).map(([kind, list]) => ({ kind, list }));
/** Abschuesse haben ein Gebiet, aber keinen Ort: Sie werden kein Wegpunkt, sondern bekommen eine Pistole. */
export const isStop = o => o.type !== 'shoot';
/** Ausgang oder Uebergang benutzen: beendet den Raid und steht deshalb immer am Ende. Einen Ausgang nur zu finden oder zu markieren zaehlt nicht dazu. */
export const isExit = o => o.type === 'extract';
const exitId = p => `${Math.round(p.x)},${Math.round(p.z)}`, atExit = (p, id) => { const [x, z] = id.split(',').map(Number); return Math.hypot(p.x - x, p.z - z) < 5; };
/** Ziele ohne Ort in den Daten: benannter Ausgang, Uebergang oder Gebiet des gesuchten Bosses. */
function extraPoints(o, maps, points, info, mapById, label) {
  const out = {};
  for (const k of maps) {
    const m = info[k]; if (!m || points[k]) continue; let ps = [];
    if (o.type === 'extract') {
      const n = (o.exitName || '').trim(), nr = /TRANSIT_(\d+)$/.exec(n)?.[1], low = label.toLowerCase();
      if (nr) ps = m.transits.filter(t => String(t.id) === nr); else if (n) ps = m.extracts.filter(e => e.name.trim() === n);
      else if (/transit/.test(low)) ps = m.transits.filter(t => { const to = MAPS[mapById[t.map]?.key]?.name; return to && low.includes('to ' + to.toLowerCase()); });
      ps = ps.map(e => e.position).slice(0, 1);
    } else if (o.type === 'shoot') ps = m.bossZones.filter(b => b.mobs.some(x => (o.targetNames || []).includes(x))).flatMap(b => b.zones.map(z => z.p));
    ps = dedupe(ps.filter(Boolean)).slice(0, 8); if (ps.length) out[k] = ps.map(p => ({ x: p.x, y: p.y, z: p.z }));
  }
  return out;
}
const middle = ps => { if (!ps?.length) return null; const m = k => ps.reduce((s, p) => s + p[k], 0) / ps.length, c = { x: m('x'), y: m('y'), z: m('z') }; return ps.slice().sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; };

function dedupe(ps) {
  const out = [];
  for (const p of ps) if (!out.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 3)) out.push(p);
  return out;
}

const satisfies = (s, list) => (s === 'done' && list.includes('complete')) || (s === 'active' && list.includes('active')) || (s === 'failed' && list.includes('failed'));


/** Gesicherter Stand aus Logs + Handeingaben, danach Rueckschluss auf Vorgaenger. */
export function resolveBase(model, events, manual, since = 0) {
  const base = {};
  const kind = { started: 'active', done: 'done', failed: 'failed' };
  let unknown = new Set();
  for (const e of events) {
    if (e.t < since) continue;
    if (!model.quests[e.q]) { unknown.add(e.q); continue; }
    base[e.q] = { s: kind[e.k], src: 'log', t: e.t };
  }
  for (const [id, m] of Object.entries(manual || {})) {
    if (!model.quests[id] || m.t < since || (base[id] && base[id].t > m.t)) continue;
    if (m.s === 'open' || m.s === 'avail') base[id] = { s: 'open', src: 'manual', t: m.t, avail: m.s === 'avail' };
    else base[id] = { s: m.s, src: 'manual', t: m.t };
  }
  const infer = (id, seen) => {
    if (seen.has(id)) return; seen.add(id);
    const q = model.quests[id]; if (!q) return;
    for (const r of q.reqs) {
      if (!model.quests[r.id]) continue;
      const cur = base[r.id];
      const want = r.status.includes('active') ? 'active' : r.status.includes('complete') ? 'done' : 'failed';
      // Ein Abschluss aus dem Log bleibt: Manche Folgequests verlangen den Vorgaenger nur "aktiv" und wuerden ihn sonst wieder oeffnen.
      if (!cur || (cur.src !== 'manual' && !(cur.src === 'log' && cur.s === 'done') && !satisfies(cur.s, r.status))) base[r.id] = { s: want, src: 'inferred', t: 0 };
      infer(r.id, seen);
    }
  };
  const seen = new Set();
  for (const id of Object.keys(base)) if (['active', 'done', 'failed'].includes(base[id].s)) infer(id, seen);
  applyExclusions(model, base);
  return { base, unknown: unknown.size };
}

function applyExclusions(model, base) {
  for (const q of Object.values(model.quests)) {
    const cur = base[q.id];
    if (cur && (cur.s === 'done' || cur.s === 'failed' || cur.src === 'manual')) continue;
    if (q.failOn.some(f => f.id !== q.id && base[f.id] && base[f.id].s === 'done' && f.status.includes('complete'))) base[q.id] = { s: 'failed', src: 'excluded', t: 0 };
  }
}

/** Ziele, die sich aus dem Stand ergeben: alles in fertigen Quests, "Quest X abschliessen", Haendlerstufe, Fertigkeit. */
export function autoProgress(model, base, prof, events, since = 0) {
  const out = {}, seen = {}; for (const e of events) if (e.t >= since) seen[e.q] = { started: 'active', done: 'done', failed: 'failed' }[e.k];
  for (const q of Object.values(model.quests)) {
    const all = base[q.id]?.s === 'done';
    for (const o of q.objectives) if (all || (o.type === 'taskStatus' && satisfies(base[o.task]?.s || seen[o.task], o.status)) || (o.type === 'traderLevel' && (prof.traders?.[o.trader] || 1) >= o.level) || (o.type === 'skill' && o.skill && (prof.skills?.[o.skill.id] || 0) >= o.skill.v)) out[o.id] = o.count;
  }
  return out;
}

/** Mindestwerte, die der Spieler laut angenommenen Quests schon haben muss. */
export function inferProfile(model, base) {
  let level = 1; const traders = {}, gates = {};
  for (const [id, b] of Object.entries(base)) {
    if (b.s !== 'active' && b.s !== 'done' && !b.avail) continue;
    const q = model.quests[id];
    level = Math.max(level, q.level);
    for (const g of q.gates) gates[g.id] = Math.max(gates[g.id] || 0, g.v);
    for (const r of q.traderReqs) if (r.requirementType === 'level') traders[r.trader] = Math.max(traders[r.trader] || 1, r.value);
  }
  return { level, traders, gates };
}

/** Status je Quest: done | active | failed | available | locked | hidden (andere Fraktion). */
export function deriveStatus(model, base, prof, now = Date.now()) {
  const out = {};
  for (const q of Object.values(model.quests)) {
    const b = base[q.id];
    if (b && b.s !== 'open') { out[q.id] = { s: b.s, src: b.src, why: [] }; continue; }
    if (b?.avail) { out[q.id] = { s: 'available', src: 'confirmed', why: [] }; continue; }
    if (q.faction !== 'Any' && prof.faction && q.faction.toUpperCase() !== prof.faction.toUpperCase()) { out[q.id] = { s: 'hidden', why: [] }; continue; }
    // Prestige-Quests bietet das Spiel nur im passenden Durchlauf an.
    if (q.prestige != null && prof.prestige != null && q.prestige !== prof.prestige) { out[q.id] = { s: 'hidden', why: [] }; continue; }
    const why = [];
    for (const r of q.reqs) {
      if (!model.quests[r.id]) continue;
      if (!satisfies((base[r.id] || {}).s, r.status)) why.push({ k: 'quest', id: r.id, status: r.status });
    }
    if (q.level > prof.level) why.push({ k: 'level', v: q.level });
    if (prof.gateTraders !== false) for (const r of q.traderReqs) {
      if (r.requirementType === 'level' && (prof.traders[r.trader] || 1) < r.value) why.push({ k: 'trader', id: r.trader, v: r.value });
      if (r.requirementType === 'reputation' && prof.rep) { const x = prof.rep[r.trader] || 0; if (r.compareMethod?.startsWith('<') ? x > r.value : x < r.value) why.push({ k: 'rep', id: r.trader, v: r.value, less: !!r.compareMethod?.startsWith('<') }); }
    }
    if (q.gates.some(g => (prof.gates?.[g.id] || 0) < g.v)) why.push({ k: 'gate', id: q.trader });
    // Ohne jede Angabe zur Freischaltung laesst sich mitten im Durchlauf nicht sagen, ob die Quest schon angeboten wird.
    if (!why.length && prof.advanced && q.prestige == null && !q.reqs.length && !q.traderReqs.length && !q.gates.length) why.push({ k: 'unknown' });
    if (!why.length && q.delay) {
      const last = Math.max(0, ...q.reqs.map(r => (base[r.id] || {}).t || 0));
      if (last && last + q.delay * 1000 > now) why.push({ k: 'delay', t: last + q.delay * 1000 });
    }
    out[q.id] = { s: why.length ? 'locked' : 'available', why };
  }
  return out;
}

export function ancestors(model, ids) {
  const s = new Set(), st = [...ids];
  while (st.length) { const id = st.pop(); if (s.has(id) || !model.quests[id]) continue; s.add(id); st.push(...model.quests[id].reqs.map(r => r.id)); }
  return s;
}
function openDescendants(model, id, st) {
  const s = new Set(), stack = [...(model.next[id] || [])];
  while (stack.length) { const n = stack.pop(); if (s.has(n)) continue; const x = st[n]; if (x && ['done', 'hidden', 'failed'].includes(x.s)) continue; s.add(n); stack.push(...(model.next[n] || [])); }
  return s.size;
}

/** Quests, die sich ohne die ignorierten Karten nicht abschliessen lassen. Ziele, die auch anderswo gehen, stoeren nicht. */
export function blockedQuests(model, st, prog, ignored) {
  const no = new Set(ignored), s = new Set(); if (!no.size) return s;
  for (const q of Object.values(model.quests)) if (stuck(q, st, prog, no).length) s.add(q.id);
  return s;
}
/** Offene Pflichtziele einer Quest, die nur auf ignorierten Karten gehen. */
const stuck = (q, st, prog, no) => (['done', 'failed', 'hidden'].includes(st[q.id].s) ? [] : q.objectives.filter(o => o.raid && !o.optional && !o.anywhere && o.maps.length && left(o, prog) > 0 && o.maps.every(k => no.has(k))));
/** Noetige Quests, an denen das naechste Prestige wegen ignorierter Karten scheitert: [{ q, maps }]. Angeheftete zaehlen mit, denn auch ihre Karte fehlt in der Rangliste. */
export function prestigeStops(model, st, prog, aim, ignored) {
  const no = new Set(ignored); if (!aim || !no.size) return [];
  return [...aim.set].map(id => model.quests[id]).filter(Boolean).map(q => ({ q, maps: [...new Set(stuck(q, st, prog, no).flatMap(o => o.maps))] })).filter(x => x.maps.length);
}

/** Was das naechste Prestige verlangt: { v, set: noetige Quests samt Vorgaengern, story: noetige Kapitel, conditions, level, short: Level fehlt noch }. Am Ende der Leiter null. */
export function prestigeAim(model, prestiges, v, level) {
  const p = (prestiges || []).find(x => x.prestigeLevel === v + 1); if (!p) return null;
  const ids = p.conditions.filter(c => c.type === 'taskStatus').map(c => c.task), need = p.conditions.find(c => c.type === 'playerLevel')?.playerLevel || 0;
  const story = []; for (const c of p.conditions) for (const n of c.need || []) if (!story.some(x => x.id === n.id)) story.push(n);
  return { v: v + 1, conditions: p.conditions, level: need, short: level < need, set: ancestors(model, ids), story };
}
/** Wert je Quest nach Zielsetzung. goal: unlock | xp | prestige; aim: Ergebnis von prestigeAim.
 *  Prestige: nur noetige und angeheftete Quests kommen auf die Route, der Rest (side) auf die optionale; solange das Level fehlt, ordnet ihn die Erfahrung. */
export function questValues(model, st, goal, pins = [], aim = null) {
  const toAim = goal === 'prestige' && aim, xp = goal === 'xp' || (toAim && aim.short);
  const kappa = ancestors(model, Object.values(model.quests).filter(q => q.kappa).map(q => q.id));
  const pinned = ancestors(model, pins);
  const v = {};
  for (const q of Object.values(model.quests)) {
    const s = st[q.id].s;
    if (s !== 'active' && s !== 'available') continue;
    const unlocks = openDescendants(model, q.id, st);
    let x = 1 + (xp ? 0.25 : 0.8) * Math.log2(1 + unlocks) + (xp ? q.xp / 8000 : Math.min(1, q.xp / 30000));
    if (toAim) x *= aim.set.has(q.id) ? 4 : 0.05;
    if (pinned.has(q.id)) x *= 3;
    if (s === 'available') x *= 0.85; // muss erst angenommen werden
    v[q.id] = { value: x, unlocks, pinned: pinned.has(q.id), kappa: kappa.has(q.id), side: !!toAim && !aim.set.has(q.id) && !pinned.has(q.id) };
  }
  return v;
}

const left = (o, prog) => Math.max(0, o.count - (prog[o.id] || 0));

/** Minuten pro Abschuss und Trefferchance im Raid (Bosse spawnen nicht immer). */
function killCost(o, info, mode) {
  const t = o.targets.map(x => x.toLowerCase());
  const has = re => t.some(x => re.test(x));
  let min, chance = 1;
  if (!t.length || has(/^any$/) || has(/savage|assaultgroup/)) min = 1.3;
  else if (has(/pmc|bear|usec|pmcbot/)) min = mode === 'pve' ? 2 : 4;
  else if (has(/marksman/)) min = 4;
  else {
    chance = Math.max(0, ...o.targets.map(x => info.bosses[x] || 0)) || 0.2;
    min = has(/exusec/) ? 2.5 : 7;
  }
  if (o.distance >= 50) min *= 1.5;
  if (o.weapons.length || o.wearing.length) min *= 1.3;
  if (o.body) min *= 1.4;
  return { min, chance };
}
const FIXED = { visit: 0.6, findQuestItem: 1.5, plantItem: 1.2, plantQuestItem: 1.2, mark: 1.2, useItem: 1.2, extract: 0.5, experience: 1 };

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const length = (order, from) => order.reduce((m, s, i) => m + (i ? dist(order[i - 1].p, s.p) : from ? dist(from, s.p) : 0), 0);
function twoOpt(order, from, to) {
  let improved = order.length < 60;
  while (improved) {
    improved = false;
    for (let i = 0; i < order.length - 1; i++) for (let j = i + 1; j < order.length; j++) {
      const a = i ? order[i - 1].p : from, b = order[i].p, c = order[j].p, d = order[j + 1]?.p || to;
      const delta = (a ? dist(a, c) - dist(a, b) : 0) + (d ? dist(b, d) - dist(c, d) : 0);
      if (delta < -0.01) { order.splice(i, j - i + 1, ...order.slice(i, j + 1).reverse()); improved = true; }
    }
  }
}
function nearestFirst(stops, from) {
  const rest = new Set(stops), order = []; let at = from;
  while (rest.size) {
    let b = null;
    for (const s of rest) for (const p of s.points) { const d = dist(at, p); if (!b || d < b.d) b = { d, s, p }; }
    rest.delete(b.s); order.push({ stop: b.s, p: b.p }); at = b.p;
  }
  return order;
}

/** Screenshot-Werte [x,y,z, qx,qy,qz,qw, Spielzeit] in Position und Blickrichtung umrechnen. */
export function parseShot(s) {
  const [x, y, z, qx, qy, qz, qw, clock] = s.v;
  const fx = 2 * (qx * qz + qw * qy), fz = 1 - 2 * (qx * qx + qy * qy), n = Math.hypot(fx, fz) || 1;
  const min = Math.floor((clock * 60) % 1440), two = v => String(v).padStart(2, '0');
  return { t: s.t, x, y, z, fx: fx / n, fz: fz / n, clock: two(Math.floor(min / 60)) + ':' + two(min % 60) };
}

/** Entfernung, Hoehenunterschied und Richtung aus Sicht des Spielers. */
export function bearing(me, p) {
  const dx = p.x - me.x, dz = p.z - me.z;
  const a = Math.atan2(dx * me.fz - dz * me.fx, dx * me.fx + dz * me.fz) * 180 / Math.PI; // positiv = rechts
  const names = ['straight ahead', 'front right', 'right', 'back right', 'behind you', 'back left', 'left', 'front left'];
  return { meters: Math.hypot(dx, dz), angle: a, dir: names[(Math.round(a / 45) + 8) % 8], up: (p.y ?? me.y) - me.y };
}

/** Offene Rundreise: naechster Nachbar, danach 2-opt. Bei mehreren moeglichen Orten zaehlt der naechste. Mit from ist der Start fest. Ausgaenge kommen zuletzt. */
export function route(stops, from) {
  if (!stops.length) return { order: [], meters: 0 };
  const exits = stops.filter(s => s.o && isExit(s.o));
  if (exits.length) {
    const rest = stops.filter(s => !exits.includes(s)); let best = null;
    for (const e of exits) for (const p of e.points) {
      // Ohne festen Start vom Ausgang aus rueckwaerts planen.
      const way = !rest.length ? [] : nearestFirst(rest, from || p); if (from) twoOpt(way, from, p); else { twoOpt(way, p); way.reverse(); }
      const order = [...way, { stop: e, p }, ...nearestFirst(exits.filter(x => x !== e), p)], meters = length(order, from);
      if (!best || meters < best.meters) best = { order, meters };
    }
    return best;
  }
  if (from) { const order = nearestFirst(stops, from); twoOpt(order, from); return { order, meters: length(order, from) }; }
  let best = null;
  const starts = stops.length <= 12 ? stops : stops.filter((_, i) => i % Math.ceil(stops.length / 12) === 0);
  for (const s0 of starts) {
    const order = [{ stop: s0, p: s0.points[0] }, ...nearestFirst(stops.filter(s => s !== s0), s0.points[0])];
    twoOpt(order);
    const m = length(order);
    if (!best || m < best.meters) best = { order, meters: m };
  }
  return best;
}

/** Weg zwischen zwei Orten; ein Stockwerk kostet extra, damit die Reihenfolge nicht zwischen Etagen springt. */
const stairs = (a, b) => dist(a, b) + 3 * Math.min(6, Math.abs((a.y || 0) - (b.y || 0)));
/** Figuren-Fundorte in einen fertigen Weg einweben; Ausgaenge bleiben am Ende. limit: hoechster Umweg je Ort in Metern, 0 = alle. pick sind die genommenen, extra die zusaetzlichen Meter. */
export function withFigures(way, figs, from, limit = 0) {
  const isEnd = s => s.stop.o && isExit(s.stop.o); let on = way.filter(s => !isEnd(s)); const end = way.filter(isEnd), pool = figs.map(f => ({ stop: f, p: f.points[0] })), pick = []; if (!pool.length) return { order: way, pick, extra: 0 };
  const free = !way.length, at = i => (i < 0 ? from : on[i]?.p || (i === on.length ? end[0]?.p : null)), leg = (a, b) => (a && b ? stairs(a, b) : 0);
  // Umweg, wenn p zwischen Station i-1 und i kommt.
  const cost = (p, i) => leg(at(i - 1), p) + leg(p, at(i)) - leg(at(i - 1), at(i));
  const best = p => { let b = null; for (let i = 0; i <= on.length; i++) { const d = cost(p, i); if (!b || d < b.d) b = { d, i }; } return b; };
  while (pool.length) {
    let b = null; for (const f of pool) { const x = best(f.p); if (!b || x.d < b.d) b = { ...x, f }; }
    if (limit && !free && b.d > limit) break; on.splice(b.i, 0, b.f); pick.push(b.f.stop); pool.splice(pool.indexOf(b.f), 1);
  }
  const polish = () => { for (let go = true, n = 0; go && n < 60; n++) {
    go = false;
    for (let i = 0; i < on.length - 1; i++) for (let j = i + 1; j < on.length; j++) if (leg(at(i - 1), at(j)) + leg(at(i), at(j + 1)) - leg(at(i - 1), at(i)) - leg(at(j), at(j + 1)) < -0.01) { on.splice(i, j - i + 1, ...on.slice(i, j + 1).reverse()); go = true; }
    // Kurze Stuecke an eine bessere Stelle verschieben, auch umgedreht.
    for (let k = 1; k <= 3; k++) for (let i = 0; i + k <= on.length; i++) {
      const a = at(i), z = at(i + k - 1), was = leg(at(i - 1), a) + leg(z, at(i + k)) - leg(at(i - 1), at(i + k)), part = on.splice(i, k); let b = { d: was - 0.01, i, r: false, same: true };
      for (let j = 0; j <= on.length; j++) for (const r of [false, true]) { const [h, t] = r ? [z, a] : [a, z], d = leg(at(j - 1), h) + leg(t, at(j)) - leg(at(j - 1), at(j)); if (d < b.d) b = { d, i: j, r }; }
      on.splice(b.i, 0, ...(b.r ? part.reverse() : part)); if (!b.same) go = true;
    }
  } };
  // Zwei Anfaenge verbessern und den kuerzeren Weg nehmen.
  const sum = () => on.reduce((m, s, i) => m + leg(at(i - 1), s.p), leg(at(on.length - 1), end[0]?.p)); polish(); const one = on, m1 = sum();
  on = route([...one.map(s => ({ ...s.stop, points: [s.p], src: s })), ...end.map(s => ({ ...s.stop, points: [s.p] }))], from).order.filter(s => s.stop.src).map(s => s.stop.src); polish(); if (m1 <= sum()) on = one;
  const order = [...on, ...end]; return { order, pick, extra: Math.max(0, length(order, from) - length(way, from)) };
}
/** Gegenstand, den der Spieler nicht mitnimmt und ohne den dieses Ziel hier nicht geht, sonst null. */
function lacks(o, key, info, without) {
  if (!without?.size) return null; if (without.has(info.accessKeys[0])) return info.accessKeys[0];
  for (const alt of o.need?.[key] || []) if (without.has(alt[0])) return alt[0];
  for (const t of o.toll?.[key] || []) if (without.has(t.id)) return t.id;
  for (const i of [o.bring?.[0], ...gearOf(o).map(g => g.list[0])]) if (i && without.has(i)) return i;
  return null;
}
/** Was eine Quest einem Spieler auf dieser Karte bringt; who ist leer fuer einen selbst. Ohne offene Ziele null. */
function candidate(q, value, prog, key, info, mode, budget, who, exit, without) {
  const open = q.objectives.filter(o => o.raid && !o.optional && left(o, prog) > 0); if (!open.length) return null;
  const here = open.filter(o => !o.anywhere && o.maps.includes(key)), any = open.filter(o => o.anywhere);
  if (!here.length) return { q, here, any };
  let share = 0, prob = 1; const fix = {}, kills = [], stops = [], parts = [], other = [], lack = [];
  for (const o of here) {
    let frac = 1, pts = o.points[key] || o.extra?.[key];
    const item = lacks(o, key, info, without); if (item) { lack.push({ o, item }); continue; }
    // Je Raid geht nur ein Ausgang: Ziele an einem anderen bleiben offen.
    if (exit && isExit(o) && pts?.length) { pts = pts.filter(p => atExit(p, exit)); if (!pts.length) { other.push(o); continue; } }
    if (o.type === 'shoot') {
      const c = killCost(o, info, mode), n = left(o, prog), can = Math.min(n, Math.max(1, Math.floor(budget * 0.6 / c.min)));
      frac = can / n * c.chance; kills.push({ who, cls: o.targets.join() || 'any', min: can * c.min });
      if (o.areas[key] || o.points[key] || o.extra?.[key]) fix[o.id] = 1.5; // Umweg in das Gebiet
    } else if (o.type === 'extract' && left(o, prog) > 1) frac = 1 / left(o, prog);
    else fix[o.id] = FIXED[o.type] || 1;
    if (isStop(o) && pts?.length) stops.push({ o, q, points: pts }); // extra: Ausgaenge
    share += frac / (1 + 0.15 * (o.maps.length - 1)); prob *= frac; parts.push({ o, frac });
  }
  const finishes = here.length === open.length && !other.length && !lack.length, items = q.objectives.some(o => (o.item || o.hard) && !o.optional && left(o, prog) > 0);
  const gain = value * (0.5 * share / open.length + (finishes ? 0.5 * prob * (items ? 0.5 : 1) : 0));
  return { q, here, gain, fix, kills, stops, parts, other, lack, any, finishes: finishes && prob === 1, needsItems: items, mine: true, mates: [] };
}

/** Gewicht je Spieler fuer die gemeinsame Planung. focus: { m: 'equal' | 'behind' | 'player', id }, players: [{ id, done }].
 *  behind: 20 Quests Rueckstand zaehlen doppelt, ab 40 dreifach. player: vierfach; ist er nicht dabei, zaehlen alle gleich. */
export function teamWeights(focus, players) {
  const top = Math.max(0, ...players.map(p => p.done ?? 0));
  return Object.fromEntries(players.map(p => [p.id, focus?.m === 'player' ? (p.id === focus.id ? 4 : 1) : focus?.m === 'behind' && Number.isFinite(p.done) ? Math.round(100 * (1 + Math.min(2, (top - p.done) / 20))) / 100 : 1]));
}

/** Alle Ausgaenge, die offene Quests auf dieser Karte verlangen: { id, p, quests, mates }. */
function exitsFor(ctx, key) {
  const out = [], info = ctx.model.info[key], add = (id, prog, who, without) => {
    const q = ctx.model.quests[id]; if (!q) return;
    for (const o of q.objectives) if (isExit(o) && o.raid && !o.optional && !o.anywhere && o.maps.includes(key) && left(o, prog) > 0 && !lacks(o, key, info, without)) for (const p of o.points[key] || o.extra?.[key] || []) {
      let e = out.find(x => atExit(p, x.id)); if (!e) out.push(e = { id: exitId(p), p, quests: [], mates: [] }); const l = who ? e.mates : e.quests; if (!l.includes(q)) l.push(q);
    }
  };
  for (const id in ctx.values) if (!ctx.live || ctx.st[id].s === 'active') add(id, ctx.prog, '', ctx.without);
  for (const m of ctx.mates || []) for (const id in m.q) if (!ctx.live || m.q[id][1]) add(id, m.prog, m.id, new Set(m.without));
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}
/** Bester Raid auf einer Karte. Verlangen die Quests verschiedene Ausgaenge, zaehlt nur einer: der gewaehlte (ctx.exit[Karte]) oder der lohnendste. */
export function planRaid(ctx, key) {
  if (!ctx.model.info[key] || !MAPS[key]) return null; // neue Karten ohne Eintrag in maps.js
  const exits = exitsFor(ctx, key), want = exits.find(e => atExit(e.p, ctx.exit?.[key] || 'x,x')); let best = null;
  for (const e of want ? [want] : exits.length ? exits : [null]) { const p = planWith(ctx, key, e?.id); if (!best || p.score > best.score) { best = p; best.exit = e; } }
  best.exits = exits; best.chosen = !!want; return best;
}
const TALE = { type: 'visit' }, TALEGAIN = 5, TALEMIN = 2; // Story-Schritt: Wert etwa wie eine Pflichtquest, Minuten vor Ort
/** ctx.story: { Karte: Pflichtschritte der Story }, siehe storyPlan; sie sind immer auf der Route. Raid mit festem Ausgang: waehlt Quests, solange sie pro Minute mehr bringen, als sie kosten.
 *  ctx.merge: auch alles, was sonst auf der optionalen Route stuende, kommt auf die Route; die Wertung der Karte bleibt die des besten Raids.
 *  ctx.mates: Mitspieler { id, q: { questId: [Wert, angenommen] }, prog, w }. Gemeinsame Ziele kosten nur einmal Weg. ctx.weight und w: Gewicht des Spielers. */
function planWith(ctx, key, exit) {
  const { model, st, prog, values, mode } = ctx, own = ctx.weight ?? 1;
  const info = model.info[key]; if (!info) return null;
  const overhead = (ctx.overhead ?? 6) + (info.accessKeys.length ? 5 : 0); // Zugangskarte besorgen kostet extra
  const budget = info.minutes * 0.75;
  const speed = mode === 'pve' ? 110 : 85; // Meter pro Minute inkl. Kaempfen, Looten und Vorsicht
  const [p1, p2] = MAPS[key].bounds, span = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]);
  const detour = 1.35; // Wege sind laenger als die Luftlinie
  const base = 4 + span * 0.5 * detour / speed; // Spawn zum ersten Ziel und vom letzten zum Ausgang
  const cands = [], passive = [], away = [], lack = [];
  for (const id in values) {
    const q = model.quests[id];
    if (ctx.live && st[id].s !== 'active') continue; // im Raid kann man nichts mehr annehmen
    const c = candidate(q, values[id].value * own, prog, key, info, mode, budget, '', exit, ctx.without);
    if (!c) continue; if (!c.here.length) { if (c.any.length) passive.push({ q, objs: c.any }); continue; }
    lack.push(...c.lack.map(x => ({ ...x, q })));
    if (!c.parts.length) { if (c.other.length) away.push({ q, objs: c.other }); continue; }
    cands.push(c);
  }
  for (const m of ctx.mates || []) for (const id in m.q) {
    const q = model.quests[id], no = new Set(m.without); if (!q || (ctx.live && !m.q[id][1])) continue;
    const c = candidate(q, m.q[id][0] * (m.w ?? 1), m.prog, key, info, mode, budget, m.id, exit, no); if (!c?.parts?.length) continue;
    let e = cands.find(x => x.q === q);
    if (!e) cands.push(e = { q, gain: 0, fix: {}, kills: [], stops: [], parts: [], other: [], lack: [], any: [], finishes: false, needsItems: false, mine: false, mates: [] });
    e.gain += c.gain; e.kills.push(...c.kills); Object.assign(e.fix, c.fix); e.mates.push({ id: m.id, parts: c.parts, finishes: c.finishes });
    e.stops.push(...c.stops.filter(s => !e.stops.some(x => x.o === s.o)));
  }
  for (const c of cands) c.fixed = Object.values(c.fix).reduce((a, b) => a + b, 0);
  const passiveGain = own * (passive.reduce((s, p) => s + values[p.q.id].value * 0.08, 0) + cands.reduce((s, c) => s + (c.any.length ? values[c.q.id].value * 0.04 : 0), 0));
  const mateGain = (ctx.mates || []).reduce((s, m) => s + (m.w ?? 1) * Object.keys(m.q).reduce((n, id) => {
    const q = model.quests[id], c = q && (!ctx.live || m.q[id][1]) && candidate(q, m.q[id][0], m.prog, key, info, mode, budget, m.id); return n + (c && c.any.length ? m.q[id][0] * (c.here.length ? 0.04 : 0.08) : 0);
  }, 0), 0);
  const tale = ctx.story?.[key] || [], taleStops = tale.filter(t => t.points.length).map(t => ({ o: TALE, q: null, story: t, points: t.points }));
  const cost = set => {
    const r = route([...taleStops, ...set.flatMap(c => c.stops)]);
    // Gleiche Ziele laufen parallel: ein Abschuss zaehlt fuer mehrere Quests, aber nur fuer den Schuetzen.
    const k = {}; for (const c of set) for (const x of c.kills) k[x.who + '|' + x.cls] = Math.max(k[x.who + '|' + x.cls] || 0, x.min);
    const walk = r.meters * detour / speed;
    const kill = Object.values(k).reduce((a, b) => a + b, 0);
    // Teil der Abschuesse passiert ohnehin unterwegs
    return { r, minutes: base + walk + tale.length * TALEMIN + set.reduce((s, c) => s + c.fixed, 0) + Math.max(kill * 0.3, kill - walk * 0.5) };
  };
  let set = [], cur = cost(set), gain = own * tale.length * TALEGAIN;
  const aside = c => c.mine && !c.mates.length && !!values[c.q.id].side, later = cands.filter(aside);
  let pool = cands.filter(c => !aside(c));
  if (ctx.live) { set = pool; pool = []; cur = cost(set); gain += set.reduce((s, c) => s + c.gain, 0); } // laufender Raid: alles zeigen, was hier geht
  while (pool.length) {
    let best = null;
    const now = set.length || tale.length ? gain / (overhead + cur.minutes) : 0;
    for (const c of pool) {
      const n = cost([...set, c]);
      if (n.minutes > budget && (set.length || tale.length)) continue;
      const rate = (gain + c.gain) / (overhead + n.minutes);
      if (!best || rate > best.rate) best = { c, n, rate };
    }
    if (!best || best.rate < now * 0.97) break; // kleiner Umweg ist ok, wenn dafuer mehr fertig wird
    set.push(best.c); pool = pool.filter(c => c !== best.c); gain += best.c.gain; cur = best.n;
  }
  const busy = set.length || tale.length, time = Math.min(info.minutes, cur.minutes);
  if (ctx.merge && (pool.length || later.length)) { set = [...set, ...pool, ...later]; pool = []; cur = cost(set); }
  if (ctx.me) cur.r = route([...taleStops, ...set.flatMap(c => c.stops)], ctx.me);
  // Nichts Noetiges hier: Dann ordnen die uebrigen Quests die Karten, weit hinter allen mit Pflichtzielen.
  const extra = busy ? 0 : later.map(c => c.gain).sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0);
  const minutes = Math.min(info.minutes, cur.minutes);
  return {
    key, picks: set, rest: ctx.merge ? [] : [...pool, ...later], story: tale, passive, away, lack, route: cur.r, minutes, gain,
    score: busy ? 60 * (gain + passiveGain + mateGain) / (overhead + time) : extra ? 60 * extra / (overhead + budget) : 0,
    finishes: set.filter(c => c.finishes), objectives: set.reduce((s, c) => s + c.parts.length, 0),
  };
}

export function rankMaps(ctx, keys) {
  return keys.map(k => planRaid(ctx, k)).filter(Boolean).sort((a, b) => b.score - a.score);
}

/** Steht die beste Karte nur wegen der Story vorn? Rechnet die Rangliste ohne Story nach. Liefert { steps, instead: Karte, die sonst vorn laege, oder '' } oder null. */
export function storyLead(ctx, keys, rank) {
  const top = rank[0]; if (!top?.score || !top.story.length) return null;
  const other = rankMaps({ ...ctx, story: null }, keys)[0], real = other.score > 0 && other.picks.length > 0;
  return real && other.key === top.key ? null : { steps: top.story, instead: real ? other.key : '' };
}

/** Mehrere Raids vorausplanen: Ergebnis anwenden, Folgequests freischalten, neu bewerten. */
export function planSeries(ctx, base, prof, goal, pins, keys, n) {
  const model = ctx.model;
  const b = { ...base }, prog = { ...ctx.prog }, out = [], mates = (ctx.mates || []).map(m => ({ ...m, q: { ...m.q }, prog: { ...m.prog } }));
  const advance = (o, frac, p) => { const l = left(o, p), won = frac >= 0.5 ? Math.max(1, Math.round(l * Math.min(1, frac))) : Math.max(1, Math.floor(l * frac)); p[o.id] = (p[o.id] || 0) + Math.min(l, won); };
  let st = ctx.st; const told = [];
  for (let i = 0; i < n; i++) {
    // Story: nach dem ersten Raid gelten Gespraeche und Abgaben dazwischen als erledigt.
    const story = ctx.storyAt && (i || !Object.keys(ctx.story || {}).length) ? ctx.storyAt(told) : ctx.story;
    // Auswahl fuer den naechsten Raid (Ausgang, ausgelassene Quests) gilt nur fuer den ersten; dauerhaft ausgeblendete fehlen immer.
    const values = i || !ctx.values ? questValues(model, st, goal, pins, ctx.aim) : ctx.values; if (i) for (const id of ctx.omit || []) delete values[id];
    const top = rankMaps({ ...ctx, st, prog, values, mates, story, exit: i ? null : ctx.exit }, keys)[0];
    if (!top || !top.score || !(top.picks.length || top.story.length)) break; told.push(...top.story);
    const done = [];
    for (const c of top.picks) {
      const q = c.q;
      for (const x of c.mates) { const m = mates.find(y => y.id === x.id); for (const { o, frac } of x.parts) advance(o, frac, m.prog); if (q.objectives.every(o => o.optional || !o.raid || !left(o, m.prog))) delete m.q[q.id]; }
      if (!c.mine) continue; for (const { o, frac } of c.parts) advance(o, frac, prog);
      if (q.objectives.every(o => o.optional || (o.raid ? left(o, prog) === 0 : !o.hard || left(o, prog) === 0))) { b[q.id] = { s: 'done', src: 'sim', t: 0 }; done.push(q); }
      else if (!b[q.id] || b[q.id].s !== 'active') b[q.id] = { s: 'active', src: 'sim', t: 0 };
    }
    applyExclusions(model, b);
    const before = st;
    st = deriveStatus(model, b, prof);
    out.push({ plan: top, done, unlocked: Object.keys(st).filter(id => st[id].s === 'available' && before[id].s === 'locked').map(id => model.quests[id]) });
  }
  return out;
}

/** Was vor dem Raid eingepackt werden muss. */
export function packList(plan, prog, without) {
  const bring = new Map(), keys = new Map(), gear = new Map(), exit = new Map();
  for (const c of plan.picks) {
    if (c.mine === false) continue; // Quests der Mitspieler: die packen selbst
    for (const { o } of c.parts) {
      if (o.bring.length) {
        const id = o.bring[0], e = bring.get(id) || { id, n: 0, alt: o.bring.length - 1, quests: new Set() };
        e.n += left(o, prog); e.quests.add(c.q.name); bring.set(id, e);
      }
      for (const g of gearOf(o)) { const k = g.list.join(), e = gear.get(k) || { ...g, id: g.list[0], uses: [] }; e.uses.push({ q: c.q, o }); gear.set(k, e); }
      // Den Ausgang nimmt man einmal, auch wenn ihn mehrere Quests verlangen.
      for (const t of o.toll?.[plan.key] || []) { const e = exit.get(t.id) || { ...t, quests: new Set() }; e.n = Math.max(e.n, t.n); e.quests.add(c.q.name); exit.set(t.id, e); }
      for (const alt of o.need?.[plan.key] || []) if (!without?.has(alt[0])) { const e = keys.get(alt[0]) || { id: alt[0], or: alt.slice(1), quests: new Set() }; e.quests.add(c.q.name); keys.set(alt[0], e); }
    }
  }
  return { bring: [...bring.values()], keys: [...keys.values()], gear: [...gear.values()], exit: [...exit.values()] };
}

/** Gegenstaende fuer optionale Ziele der Quests ids auf dieser Karte. Sie werden nie eingeplant; pack sind die mitgenommenen, lack die abgewaehlten. */
export function optionalNeeds(model, ids, prog, key, without) {
  const picks = [], lack = [], info = model.info[key];
  for (const id of new Set(ids)) for (const o of model.quests[id]?.objectives || []) {
    if (!o.optional || !o.raid || !o.maps.includes(key) || !left(o, prog)) continue;
    const q = { ...model.quests[id], name: `${model.quests[id].name}: ${o.text}` }, item = lacks(o, key, info, without);
    if (!item) picks.push({ q, parts: [{ o }] }); else if (item !== info.accessKeys[0]) lack.push({ q, o, item });
  }
  return { pack: packList({ key, picks }, prog, without), lack };
}

/** Was ein Mitspieler auf dieser Karte braucht: angenommene Quests und solche auf der Route (planned), auch Ziele, die ueberall gehen. */
export function mateNeeds(model, m, key, planned = new Set()) {
  const no = new Set(m.without), picks = [];
  for (const id in m.q) {
    const q = model.quests[id]; if (!q || !(m.q[id][1] || planned.has(id))) continue;
    const parts = q.objectives.filter(o => o.raid && !o.optional && left(o, m.prog) > 0 && (o.anywhere || o.maps.includes(key)) && !lacks(o, key, model.info[key], no)).map(o => ({ o }));
    if (parts.length) picks.push({ q, parts });
  }
  return packList({ key, picks }, m.prog, no);
}

/** Abzugebende Gegenstaende ueber alle passenden Quests. */
export function neededItems(model, st, prog, states) {
  const m = new Map();
  for (const q of Object.values(model.quests)) {
    if (!states.includes(st[q.id].s)) continue;
    for (const o of q.objectives) {
      if (o.type !== 'giveItem' || o.optional || !left(o, prog)) continue;
      const k = o.items.slice(0, 4).join() + o.items.length + o.fir;
      const e = m.get(k) || { items: o.items, fir: o.fir, n: 0, uses: [] };
      e.n += left(o, prog); e.uses.push({ q, o }); m.set(k, e);
    }
  }
  return [...m.values()].sort((a, b) => b.fir - a.fir || b.uses.length - a.uses.length);
}
export { left };
