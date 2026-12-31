// Zustand, Laden, Berechnen, Speichern, Rueckgaengig. Alle Ansichten greifen hierauf zu; kein HTML in dieser Datei.
import * as L from './logic.js';
import * as P from './progress.js';
import { api } from './api.js';
import { withPrestige } from './prestige.js';
import { ROUTES, readBtr, btrMarks, stopKey } from './btrlive.js';
import { MAPS, presetToMap } from './maps.js';

export const MODES = { regular: 'PvP', pve: 'PvE', 'pvp-season': 'PvP Season' };
export const PREFS = {
  privacy: false, wiki: 'fandom', start: 'raid',
  labels: true, xp: true, rewards: true, prev: true, next: true, collapsed: false, foldDone: true, fail: false, statusTabs: ['active', 'available', 'locked', 'done', 'failed'],
  gateTraders: true, hStations: true, hSkills: true, hTraders: true,
  autoMap: 'start', search: 'ctrl+k', undo: 'ctrl+z', gym: true, gymHours: '24',
};
export const MAPPREFS = { layers: { pmc: true, shared: true }, loot: [], docs: [], names: true, color: 'plan', palette: 'okabe', zoomSpeed: 1, panSpeed: 1, zone: 0.24, tips: 'normal', cursor: false, meSize: 40, meStyle: 'arrow', story: true, start: false, side: true, rest: true, figs: false, figsOff: [], figMax: 0, hide: [], colors: {}, team: false, mateItems: false, tall: 0, ownRing: true, ownColor: '#ff2d2d' };

/** Alles, was gespeichert wird. Felder mit {} sind je Spielmodus getrennt. */
export const S = {
  rev: 0, ui: 'en', goal: 'unlock', lang: 'en', faction: '', edition: 1, name: '', hidden: [], available: true, merge: false, mode: null, setup: false,
  level: {}, traders: {}, rep: {}, skills: {}, manual: {}, prog: {}, hide: {}, parts: {}, story: {}, skip: {},
  pins: {}, hiddenQ: {}, ach: {}, since: {}, run: {}, prestige: {}, prestigeAt: {}, archive: {}, journal: {},
  next: {}, without: {}, gym: {}, prefs: {}, map: {}, view: {}, presets: [], team: [], room: {}, perks: [], logPause: 0, logSkip: [], logAccount: '', clock: {}, past: {}, // past: Logs aus einer Sicherungsdatei, siehe P.mergeLogs
};
/** Gehoert zu einem Durchlauf und wird beim Prestige oder Neustart archiviert und geleert. */
export const RUNKEYS = ['manual', 'prog', 'traders', 'rep', 'skills', 'hide', 'parts', 'story', 'skip'];

export const ui = { tab: 'raid', map: null, limit: 60 };
/** Live-Mitspieler; gefuellt von team.js. up = verbundene Vermittler. */
export const squad = { list: [], up: 0 };
export const mateOf = id => squad.list.find(m => m.id === id);
/** Mitspieler mit bekannten Quests: aus Team-Dateien und live. */
export const teamList = () => [...S.team, ...squad.list.filter(m => m.on && m.q)].filter(t => t.mode === mode());
export const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** Sicher in einem anderen Raid auf derselben Karte? Nur sagbar, wenn beide den Server kennen. */
export const elsewhere = m => !!(D.live?.srv && m.srv && hash(D.live.srv) !== m.srv);
export let D = null, logs = { events: [], raids: [], prestiges: [], list: [], ok: false }, shots = { ok: false, dir: '', shots: [] };
export const flags = { saveFailed: false, checked: 0 };
let logRaw = '', shotRaw = '', own = logs;
/** Eigene Logs und mitgebrachte zusammensetzen. */
function joinLogs() {
  logs = P.mergeLogs(S.past, own);
  // Nach einem Absturz fehlt das Ende; ein Raid ist spaetestens vorbei, wenn der naechste laedt.
  logs.raids.forEach((r, i) => { const n = logs.raids[i + 1]; if (!r.end && n) r.end = Math.min(n.load, r.start + 36e5); });
}
const models = {};

export const get = async (u, soft) => { const r = await api(u); if (!r.ok) { if (soft) return null; throw new Error(u.replace('/api/data/', '') + ' could not be loaded'); } return r.json(); };
export const post = (u, body) => api(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
export const mode = () => S.mode || logs.mode || 'regular';
export const per = (k, d = {}) => (S[k][mode()] ??= d);
/** Auswahl fuer den naechsten Raid: skip { Quest: Zeit }, exit { Karte: [Ausgang, Zeit] }. */
export const nextRaid = () => { const n = per('next'); n.skip ??= {}; n.exit ??= {}; n.figs ??= {}; return n; };
export const pref = k => S.prefs[k] ?? PREFS[k];
/** Faellig, sobald der Muskelkater vom letzten Training vorbei ist. Das Spiel schreibt Training nicht in die Logs, daher zaehlt der eigene Klick. */
export const gymTimer = () => P.gymTimer(S.gym[mode()], +pref('gymHours'), D.prestigeTimes);
export const gymDue = (now = Date.now()) => !!pref('gym') && !D.live && now >= gymTimer().due;
export const mpref = k => S.map[k] ?? MAPPREFS[k];
export const left = L.left;

/* ---------- Speichern ---------- */
let saveT; const hooks = { status() {}, stale() {} };
export const onCore = h => Object.assign(hooks, h);
export function save(now) { if (flags.readonly) return; clearTimeout(saveT); if (now) return flush(); saveT = setTimeout(flush, 250); }
let chain = Promise.resolve();
// Nacheinander speichern: Jeder Schreibvorgang braucht die Versionsnummer des vorigen. Ein Fehler darf die folgenden nicht aufhalten.
const flush = () => (chain = chain.then(write, write));
async function write() {
  const r = await post('/api/state', { ...S, rev: S.rev + 1 }).catch(() => null); let fine = !!r?.ok;
  if (fine) S.rev++;
  else if (r?.status === 409) { // ein anderer Tab war schneller; ist dessen Stand nicht lesbar, bleibt der eigene
    const n = await get('/api/state', true).catch(() => null); if (n) { fine = true; replaceState(n); hooks.stale(); }
  }
  if (flags.saveFailed === fine) { flags.saveFailed = !fine; hooks.status(); }
}
const EMPTY = JSON.stringify(S);
export function replaceState(n) {
  // Staende aus der deutschen Fassung einmalig umstellen; alte Verlaufstexte ersetzt openModel.
  if (n.ui !== 'en') { n = { ...n, ui: 'en', lang: !n.lang || n.lang === 'de' ? 'en' : n.lang }; for (const j of Object.values(n.journal || {})) for (const e of j) e.old = 1; }
  if (n.goal === 'kappa') n = { ...n, goal: 'prestige' }; // frueherer Modus
  const e = JSON.parse(EMPTY); for (const k in S) if (!(k in e)) delete S[k];
  for (const k in e) { const v = n[k]; S[k] = v === undefined || (e[k] && typeof e[k] === 'object' && (typeof v !== 'object' || v === null || Array.isArray(v) !== Array.isArray(e[k]))) ? e[k] : v; }
  joinLogs();
}

/* ---------- Aendern mit Verlauf ---------- */
/** changes: [bereich, id, neuerWert]; undefined loescht. Alles landet im Verlauf und laesst sich rueckgaengig machen. */
export function edit(label, changes, count = true) {
  const md = mode(), old = [];
  for (const [k, id, v] of changes) {
    if (id === null) { old.push([k, null, S[k][md]]); if (v === undefined) delete S[k][md]; else S[k][md] = v; continue; }
    const o = (S[k][md] ??= {}); old.push([k, id, o[id]]);
    if (v === undefined) delete o[id]; else o[id] = v;
  }
  const j = (S.journal[md] ??= []); j.push({ t: Date.now(), l: label, c: old.map(([k, id, v]) => (v === undefined ? [k, id] : [k, id, v])), ...(count ? {} : { count: false }) });
  if (j.length > 300) j.splice(0, j.length - 300);
}
export function undo() {
  const j = S.journal[mode()] || [], e = j.pop(); if (!e) return null;
  const md = mode(); for (const [k, id, v] of e.c.reverse()) { if (id === null) { if (v === undefined) delete S[k][md]; else S[k][md] = v; } else { const o = (S[k][md] ??= {}); if (v === undefined) delete o[id]; else o[id] = v; } }
  return e.l;
}

/* ---------- Laden ---------- */
/** Letzte gute lose Beute, hoechstens einmal am Tag geschrieben. Liegt in beiden Ausgaben im Browser. */
const lootStore = m => {
  const url = '/last-loot/' + m, open = () => caches.open('raidplanner-data');
  return { get: async () => (await (await open()).match(url))?.json(), put: async make => { const box = await open(), old = await box.match(url); if (!old || Date.now() - old.headers.get('x-at') > 864e5) await box.put(url, new Response(JSON.stringify(make()), { headers: { 'x-at': String(Date.now()) } })); } };
};
export async function loadModel(m, force) {
  const id = m + S.lang; if (models[id] && !force) return models[id];
  const q = force ? '?force=1' : '', f = n => get(`/api/data/${m}/${n}${q}`), g = n => get(`/api/data/regular/${n}${q}`, true), tr = m === 'pvp-season' ? 'regular' : m;
  const [tasks, tl, te, maps0, ml, traders, trl, il, hd, hl, crafts, barters] = await Promise.all([f('tasks'), get(`/api/data/${m}/tasks_${S.lang}${q}`, true), get(`/api/data/${m}/tasks_en${q}`, true), f('maps'), g('maps_' + S.lang), f('traders'), g('traders_' + S.lang), g('items_' + S.lang), f('hideout'), g('hideout_' + S.lang), get(`/api/data/${m}/crafts${q}`, true), get(`/api/data/${tr}/barters${q}`, true)]);
  const maps = { data: await withLoot(maps0.data, force ? null : async () => (await get(`/api/data/${m}/maps?force=1`)).data, lootStore(m)) };
  const { raw, text: t3 } = withPrestige(tasks.data, m, maps.data), t1 = tl?.data || {}, t2 = te?.data || {}, text = (k, d) => t1[k] || t2[k] || t3[k] || d;
  const M = L.buildModel(raw, text, maps.data); M.text = text; M.noLoot = noLoot(maps.data.maps);
  M.mapText = n => ml?.data?.[n] || n; M.exitName = M.mapText;
  M.trader = {}; for (const t of Object.values(traders.data.traders || traders.data)) if (t && t.id) M.trader[t.id] = { id: t.id, key: t.normalizedName, name: trl?.data?.[t.id + ' Nickname'] || t.normalizedName, levels: (t.levels || []).length, tiers: t.levels || [], img: t.imageLink, reset: t.resetTime };
  M.names = il?.data || {}; M.item = i => M.names[i + ' Name'] || 'Unknown item ' + i.slice(-6); M.skill = s => M.names[s] || s;
  M.hideout = P.buildHideout(hd.data, (k, d) => hl?.data?.[k] || d);
  M.prestige = Object.values(raw.prestige || {}).sort((a, b) => a.prestigeLevel - b.prestigeLevel);
  M.achievements = Object.values(tasks.data.achievements || {});
  M.crafts = crafts?.data || []; M.barters = barters?.data || []; M.craft = P.craftIndex(M.crafts);
  const lkTrader = Object.values(M.trader).find(t => t.key === 'lightkeeper')?.id, all = Object.values(M.quests);
  M.kappaSet = L.ancestors(M, [P.COLLECTOR, ...all.filter(x => x.kappa).map(x => x.id)]);
  // Der Weg zum Leuchtturmwaerter: alles, was vor seinen eigenen Aufgaben liegt.
  M.lkSet = L.ancestors(M, [...all.filter(x => x.lk).map(x => x.id), ...all.filter(x => x.trader === lkTrader || x.slug === 'network-provider-part-1').map(x => x.id)]);
  for (const i of [...M.lkSet]) if (M.quests[i].trader === lkTrader) M.lkSet.delete(i);
  return models[id] = M;
}

/** Grosse Gegenstandsliste erst nach dem ersten Bild laden; behalten wird nur, was gebraucht wird. */
const BAGS = ['ItemPropertiesBackpack', 'ItemPropertiesChestRig'];
let itemJob = {};
export function loadItems(force) {
  const M = D.M, key = mode(); if (M.items && !force) return Promise.resolve(M.items); if (force) delete itemJob[key];
  return itemJob[key] ||= api(`/api/data/${key}/items${force ? '?force=1' : ''}`).then(r => {
    // x-stale: tarkov.dev war nicht erreichbar, es kam nur der alte Stand.
    if (!r.ok || (force && M.items && r.headers.get('x-stale'))) throw new Error('items could not be loaded'); return r.json();
  }).then(j => {
    const d = j.data, items = {};
    for (const i of Object.values(d.items)) {
      const best = (i.sellToTrader || []).reduce((a, b) => (b.priceRUB > (a?.priceRUB || 0) ? b : a), null);
      items[i.id] = { id: i.id, name: M.names[i.id + ' Name'] || i.normalizedName, short: M.names[i.id + ' ShortName'] || '', types: i.types || [], cat: (i.categories || [])[0], cats: i.categories || [], hb: (i.handbookCategories || [])[0], base: i.basePrice, avg: i.avg24hPrice || 0, low: i.lastLowPrice || 0, offers: i.lastOfferCount || 0, flea: i.minLevelForFlea || 0, slots: (i.width || 1) * (i.height || 1), wiki: i.wikiLink, buy: (i.buyFromTrader || []).map(b => ({ t: b.trader, p: b.priceRUB, l: b.minTraderLevel, q: b.taskUnlock })), sell: best ? { t: best.trader, p: best.priceRUB } : null, w: i.width || 1, h: i.height || 1, kg: i.weight || 0, grids: BAGS.includes(i.properties?.propertiesType) ? i.properties.grids || [] : null, gun: i.properties?.propertiesType === 'ItemPropertiesWeapon' ? { w: i.properties.defaultWidth || i.width, h: i.properties.defaultHeight || i.height, img: i.properties.defaultPreset || i.id } : null, p: i.properties?.propertiesType === 'ItemPropertiesAmmo' || (i.types || []).includes('armorPlate') ? i.properties : null };
    }
    M.itemsAt = Object.values(d.items).reduce((m, i) => Math.max(m, Date.parse(i.lastScan) || 0, Date.parse(i.updated) || 0), 0) || Date.now(); if (force) M.itemsChecked = Date.now();
    M.levels = d.playerLevels || []; M.skills = (d.skills || []).map(s => ({ id: s.id, img: s.imageLink, wiki: s.wikiLink })); M.flea = d.fleaMarket; M.materials = d.armorMaterials || {}; M.special = new Set(d.specialItems || []); M.cats = d.itemCategories || {};
    return M.items = items;
  }).catch(e => { delete itemJob[key]; throw e; });
}

import { noLoot, withLoot } from './lootgap.js';
import { locate } from './storymap.js';
import { fastRoute } from './ticket.js';
export const story = { list: null, endings: [], error: '' };
let storyJob = null;
export function loadStory() {
  if (story.list) return Promise.resolve(story.list);
  const byName = {}; for (const [k, m] of Object.entries(MAPS)) byName[m.name.toLowerCase()] = k; byName['the lab'] = 'the-lab';
  const page = async t => { const j = await get('/api/wiki/' + encodeURIComponent(t)); if (!j.parse) throw new Error(t); return j.parse.text; };
  return storyJob ||= (async () => {
    const list = await Promise.all(P.CHAPTERS.map(async ([page_, name]) => { const c = { id: P.slug(name), name, page: page_, url: 'https://escapefromtarkov.fandom.com/wiki/' + encodeURIComponent(page_.replace(/ /g, '_')) }; try { return { ...c, ...P.parseStory(await page(page_), t => byName[t.toLowerCase()] || null) }; } catch { return { ...c, steps: [], groups: [], req: '', failed: true }; } }));
    story.endings = await page('Endings').then(P.parseEndings).catch(() => ['Savior', 'Debtor', 'Fallen', 'Survivor']);
    story.error = list.some(c => c.failed) ? 'Some chapters could not be loaded.' : ''; storyJob = null;
    if (list.every(c => c.failed)) { story.error = 'The wiki is currently unreachable.'; return []; }
    story.list = locate(list); if (S.goal === 'prestige' && D?.st) compute(); return story.list;
  })();
}

/* ---------- Berechnen ---------- */
/** Log-Ereignisse nach den Einstellungen: Modus, Konto, Spielversion, Pause. */
export function eventsFor(md, raw) {
  const skip = new Set(S.logSkip), ses = logs.list || [];
  return logs.events.filter(e => e.m === md && (raw || !S.logPause || e.t <= S.logPause) && !skip.has(ses[e.s]?.v) && (!S.logAccount || !ses[e.s]?.a || ses[e.s].a === S.logAccount));
}
export const prestigeTimes = md => P.mergeTimes((logs.prestiges || []).filter(p => p.m === md && (!S.logPause || p.t <= S.logPause)).map(p => p.t), S.prestigeAt[md] || []);

/** Gewaehlte Story-Wege samt Vorgabe (schnellster Weg durch The Ticket). Nur zum Lesen, gespeichert wird per('skip'). */
export const routes = (v = D.prestige?.v) => fastRoute(story.list, per('story'), per('skip'), lastRun(v));
/** Letzter Durchlauf vor Prestige 6: keine Vorgabe in The Ticket, nur die Uebersicht aller Wege. */
export const lastRun = (v = D.prestige?.v) => v >= 5;

export function compute() {
  const M = D.M, md = mode(), ev = eventsFor(md), pt = prestigeTimes(md);
  const cuts = pt.map(t => ({ t, why: 'prestige' })); if (S.since[md]) cuts.push({ t: S.since[md], why: 'manual' });
  const runs = P.findRuns(M, ev, cuts), run = runs[runs.length - 1].start;
  if (logs.ok) startRun(md, run, runs);
  const { base, unknown } = L.resolveBase(M, ev, per('manual'), run);
  const inf = L.inferProfile(M, base), xp = Object.entries(base).reduce((s, [q, b]) => s + (b.s === 'done' && b.src !== 'inferred' ? M.quests[q].xp : 0), 0);
  inf.xp = xp; inf.level = Math.max(inf.level, P.levelFromXp(xp, M.levels));
  const fac = S.faction || Object.entries(base).filter(([, b]) => b.s === 'done' || b.s === 'active').map(([i]) => M.quests[i].faction).find(f => f !== 'Any') || '';
  const level = Math.max(inf.level, S.level[md] || 1), auto = P.traderRep(M, base), rep = { ...auto };
  for (const [t, v] of Object.entries(per('rep'))) rep[t] = Math.round(((rep[t] || 0) + v) * 1000) / 1000;
  const traders = {}, calc = {};
  for (const t of Object.values(M.trader)) { calc[t.id] = P.loyalty(t, level, rep[t.id] || 0); traders[t.id] = Math.max(calc[t.id], inf.traders[t.id] || 1, per('traders')[t.id] || 1); }
  const skills = {}; for (const [q, b] of Object.entries(base)) if (b.s === 'done') for (const r of M.quests[q].finish.skillLevelReward || []) skills[r.skill] = (skills[r.skill] || 0) + r.level;
  const questSkills = { ...skills }; Object.assign(skills, per('skills'));
  const prestige = P.prestigeLevel(S.prestige[md], pt, M.prestige.length || 6);
  const prof = { level, traders, faction: fac, gates: inf.gates, rep, skills, edition: S.edition, prestige: prestige.v, gateTraders: pref('gateTraders'), advanced: Object.values(base).filter(b => b.s === 'done').length >= 10 };
  const prog = { ...per('prog') }; for (const [i, n] of Object.entries(L.autoProgress(M, base, prof, ev, run))) prog[i] = Math.max(prog[i] || 0, n);
  const st = L.deriveStatus(M, base, prof), aim = L.prestigeAim(M, M.prestige, prestige.v, level), values = L.questValues(M, st, S.goal, per('pins', []), aim);
  // Auswahl nur fuer einen Raid: gilt, bis nach ihr ein Raid zu Ende geht.
  const next = nextRaid(), over = Math.max(0, ...logs.raids.filter(r => r.m === md).map(r => r.end || 0)); let old = false;
  for (const [l, at] of [[next.skip, x => x], [next.figs, x => x], [next.exit, x => x[1]]]) for (const k in l) if (at(l[k]) < over) { delete l[k]; old = true; } if (old) save();
  const raids = logs.raids.filter(r => r.m === md).map(r => ({ ...r, key: presetToMap(r.p) }));
  const last = raids[raids.length - 1], live = last && !last.end && Date.now() - last.start < 55 * 60000 ? last : null;
  // Ignorierte Karten: Was ohne sie nicht fertig wird, faellt aus der Planung. Angeheftetes bleibt, und im laufenden Raid zaehlt dessen Karte.
  const hiddenQ = new Set(per('hiddenQ', [])), blocked = L.blockedQuests(M, st, prog, S.hidden.filter(k => k !== live?.key)); for (const id of L.ancestors(M, per('pins', []))) blocked.delete(id);
  for (const id in values) if (hiddenQ.has(id) || blocked.has(id) || next.skip[id] || (!S.available && st[id].s === 'available' && !(S.goal === 'prestige' && M.quests[id].prestige != null))) delete values[id]; // die Annahme der Prestige-Quest ist in PvE nicht aus den Logs erkennbar
  // Grosser Hinweis im Modus "Prestige". Hier zaehlt auch die Karte des laufenden Raids: Danach fehlt sie wieder.
  const stops = S.goal === 'prestige' && aim ? { quests: L.prestigeStops(M, st, prog, aim, S.hidden), story: P.storyStops(story.list, aim.story, per('story'), routes(prestige.v), S.hidden) } : { quests: [], story: [] };
  const caseAsk = S.goal === 'prestige' && aim ? P.caseChoice(story.list, aim.story, per('story'), per('skip')) : '';
  const loads = raids.map(r => (r.start - r.load) / 60000).filter(x => x > 0 && x < 10).sort((a, b) => a - b);
  // Im Team rechnen alle mit denselben Werten, damit jeder dieselbe Reihenfolge der Karten sieht.
  const crew = S.room.code && S.room.plan !== false && S.room.quests ? squad.list.filter(m => m.on && m.q && m.mode === md) : [];
  const done = Object.values(base).filter(b => b.s === 'done').length, focus = S.room.focus, weights = crew.length ? L.teamWeights(focus, [{ id: S.room.id, done }, ...crew]) : {}, heavy = crew.map(m => ({ ...m, w: weights[m.id] }));
  // Prestige: die Pflichtschritte der Story gehoeren zur Route. told: im Vorausplanen schon erledigte Schritte.
  const way = routes(prestige.v), tale = (told, ahead) => { const m = { ...per('story') }; for (const t of told) m[t.c.id] = { ...m[t.c.id], [t.s ? t.s.key : '_start']: 1 }; return P.storyPlan(story.list, aim.story, m, way, ahead); }, onAim = S.goal === 'prestige' && aim && story.list, storyNow = onAim ? tale([]) : { maps: {}, now: [] };
  const ctx = { model: M, st, prog, values, aim, merge: S.merge, story: storyNow.maps, storyAt: onAim ? told => tale(told, true).maps : null, mates: heavy, without: new Set(Object.keys(per('without'))), omit: new Set([...hiddenQ, ...blocked]), exit: Object.fromEntries(Object.entries(next.exit).map(([k, x]) => [k, x[0]])), weight: weights[S.room.id] ?? 1, mode: md === 'pve' ? 'pve' : 'regular', overhead: crew.length ? 6 : 4 + (loads[loads.length >> 1] || 2) };
  // Nur Screenshots aus dem laufenden Raid zaehlen, sonst laege der Punkt auf der falschen Karte.
  const trail = live ? shots.shots.filter(s => s.t >= live.load).map(L.parseShot) : [], me = trail[trail.length - 1] || null;
  const keys = Object.keys(MAPS).filter(k => M.info[k] && !S.hidden.includes(k));
  const hideout = P.hideoutState(M.hideout, per('hide'), per('parts'), prof, { stations: pref('hStations'), skills: pref('hSkills'), traders: pref('hTraders') });
  const shot = [...shots.shots].reverse().find(s => raids.some(r => s.t >= r.load && (!r.end || s.t <= r.end) && !/factory|lab/.test(r.key || 'lab')));
  if (shot) { const o = P.clockOffset(shot.t, shot.v[7]); if (o !== null) (S.clock ??= {})[md] = o; }
  Object.assign(D, { storyNow: storyNow.now, crew, done, weights, clock: S.clock[md] ?? 3 * 36e5, base, inf, prof, run, runs, ev, st, values, raids, ctx, keys, unknown, live, me, trail, hiddenQ, blocked, stops, caseAsk, prestige, prestigeTimes: pt, calc, autoRep: auto, questSkills, hideout, prog, parts: per('parts'), kappa: M.kappaSet, lk: M.lkSet, rank: L.rankMaps(ctx, keys), series: null, needsAll: null });
  D.storyLead = L.storyLead(ctx, keys, D.rank);
  // Laufender Raid: eigener Plan ab der letzten Position; Rangliste und Vorschau gelten weiter dem naechsten Raid.
  D.livePlan = live && M.info[live.key] ? L.planRaid({ ...ctx, live: true, me, mates: heavy.filter(m => m.map === live.key && (!live.srv || !m.srv || hash(live.srv) === m.srv)) }, live.key) : null;
}

/** Neuer Durchlauf (Prestige, Wipe): bisherige Handeingaben archivieren und mit leerem Stand beginnen. */
function startRun(md, run, runs) {
  const had = S.run[md];
  if (had !== undefined && run > had + 36e5) {
    const snap = {}; let any = false; for (const k of RUNKEYS) { if (S[k][md] && Object.keys(S[k][md]).length) { snap[k] = S[k][md]; any = true; } S[k][md] = {}; }
    if (S.level[md]) snap.level = S.level[md]; delete S.level[md];
    if (any || snap.level) (S.archive[md] ??= []).push({ start: had, end: run, at: Date.now(), why: runs[runs.length - 1].why, snap });
    S.journal[md] = [];
  }
  if (had !== run && (had === undefined || run > had || had - run < 36e5)) { S.run[md] = run; save(); }
}
export const needsAll = () => D.needsAll ||= P.itemNeeds(D, S, { scope: 'all' });

function relabel() {
  for (const e of S.journal[mode()] || []) {
    if (!e.old) continue; delete e.old;
    const [k, id] = e.c[0] || [], st = D.M.hideout.find(s => s.id === id), q = k === 'prog' ? findObj(id)?.q : D.M.quests[id];
    e.l = k === 'prog' && q ? `${q.name}: ${e.count === false ? 'objective reopened' : 'objective done'}` : q ? `${q.name}: status changed` : st ? `${st.name}: level changed` : 'Earlier entry';
  }
}
export async function openModel(force) { D = { M: await loadModel(mode(), force) }; relabel(); compute(); if (D.M.items) return; }

/* ---------- Abfragen ---------- */
/** Liefert 'mode' (Modus gewechselt), 'data' (neue Ereignisse) oder ''. */
export async function pollLogs(force) {
  if (force) logRaw = '';
  try {
    const t = await (await api('/api/logs')).text(); flags.checked = Date.now(); if (t === logRaw) return '';
    const before = mode(); own = JSON.parse(t); logRaw = t; joinLogs();
    return before !== mode() ? 'mode' : 'data';
  } catch { const was = logs.ok; logs.ok = own.ok = false; logRaw = ''; return was ? 'lost' : ''; }
}
export async function pollShots(force) {
  if (force) shotRaw = '';
  try { const t = await (await api('/api/pos')).text(); if (t === shotRaw) return false; shotRaw = t; shots = JSON.parse(t); return true; } catch { shotRaw = ''; return false; }
}
/** Abfahrten des BTR aus dem Log; nur gefragt, wenn die Karte ihn gerade zeigt. */
let btrTimes = [], btrMemo = {};
export async function pollBtr() {
  if (!D?.live || !ROUTES[D.live.key] || !mpref('layers').btr) return;
  try { const r = await api('/api/btr'); if (r.ok) btrTimes = (await r.json()).t; } catch { /* naechstes Mal */ }
}
/** Wo der BTR im laufenden Raid gerade sein duerfte; siehe btrMarks. */
export function btrNow(now = Date.now()) {
  const l = D.live; if (!l || !ROUTES[l.key]) return []; const sec = t => (t - l.start) / 1000, deps = btrTimes.filter(t => t > l.start).map(sec), seen = (nextRaid().btr || []).filter(o => o.t > l.start).map(o => ({ s: sec(o.t), key: o.key })), id = [l.start, deps, seen.map(o => o.s)].join('|');
  if (btrMemo.id !== id) btrMemo = { id, list: readBtr(l.key, deps, seen) };
  return btrMarks(l.key, btrMemo.list, deps, sec(now));
}
/** BTR steht gerade an diesem Halt. Ein zweiter Klick auf denselben Halt nimmt die letzte Angabe zurueck. */
export function sawBtr(p) {
  const l = D.live, n = nextRaid(), key = stopKey(l.key, p), old = (n.btr || []).filter(o => o.t > l.start), back = old.length > 0 && old[old.length - 1].key === key;
  n.btr = back ? old.slice(0, -1) : [...old, { t: Date.now(), key }]; save(); return !back;
}
export const findObj = id => { for (const q of Object.values(D.M.quests)) for (const o of q.objectives) if (o.id === id) return { q, o }; };
export const setD = x => { D = x; };
