// Fortschritt jenseits einzelner Quests: Durchlaeufe, Prestige, Haendler, Hideout, Gegenstaende, Story. Kein DOM-Zugriff ausser parseStory.
import { left } from './logic.js';

export const COLLECTOR = '5c51aac186f77432ea65c552';
export const ROUBLES = '5449016a4bdc2d6f028b456f';
export const DAY = 864e5;

/* ---------- Durchlaeufe ---------- */
/** Zeitraeume zwischen Prestige und Neustart. cuts = [{t, why}] sind sichere Grenzen aus Logs oder Eingabe. */
export function findRuns(model, events, cuts = []) {
  const ev = events.filter(e => model.quests[e.q] && !model.quests[e.q].restartable);
  const marks = [...cuts].sort((a, b) => a.t - b.t);
  const runs = [{ start: 0, why: 'start' }]; let done = new Set(), c = 0;
  const cut = (t, why) => { runs.push({ start: t, why }); done = new Set(); };
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    while (c < marks.length && marks[c].t <= e.t) { cut(marks[c].t, marks[c].why); c++; }
    if (e.k === 'started' && done.has(e.q)) {
      // Mehrere bereits abgeschlossene Quests kurz nacheinander erneut angenommen: Profil wurde zurueckgesetzt.
      const again = new Set();
      for (let j = i; j < ev.length && ev[j].t - e.t < 15 * 60000; j++) if (ev[j].k === 'started' && done.has(ev[j].q)) again.add(ev[j].q);
      if (again.size >= 2) {
        let s = i; const from = runs[runs.length - 1].start;
        while (s > 0 && ev[s - 1].k === 'started' && ev[s].t - ev[s - 1].t < 5 * 60000 && ev[s - 1].t >= from) s--;
        cut(ev[s].t, 'reset');
      }
    }
    if (e.k === 'done') done.add(e.q);
  }
  while (c < marks.length) { cut(marks[c].t, marks[c].why); c++; }
  const out = [];
  for (const r of runs) { const p = out[out.length - 1]; if (p && r.start - p.start < 60000) { if (r.why !== 'reset') p.why = r.why; continue; } out.push(r); }
  out.forEach((r, i) => { r.end = out[i + 1]?.start || 0; });
  return out;
}

export function runStats(model, run, events, raids) {
  const inside = t => t >= run.start && (!run.end || t < run.end);
  const last = {}, ev = events.filter(e => inside(e.t)); let other = 0;
  for (const e of ev) { if (!model.quests[e.q]) { if (e.k === 'done') other++; continue; } last[e.q] = e.k; }
  const done = Object.keys(last).filter(q => last[q] === 'done'), rs = raids.filter(r => inside(r.start)), maps = {};
  let minutes = 0; for (const r of rs) { maps[r.key] = (maps[r.key] || 0) + 1; if (r.end) minutes += Math.min(60, (r.end - r.start) / 60000); }
  const t = [...ev.map(e => e.t), ...rs.map(r => r.start)];
  return {
    done: done.length, failed: Object.values(last).filter(k => k === 'failed').length, started: Object.keys(last).length, other,
    xp: done.reduce((s, q) => s + model.quests[q].xp, 0), raids: rs.length, minutes: Math.round(minutes), maps,
    first: t.length ? Math.min(...t) : 0, last: t.length ? Math.max(...t) : 0,
  };
}

/** Prestige-Stand: letzter bekannter Wert plus alle spaeteren Prestige-Aufrufe aus den Logs. */
export function prestigeLevel(anchor, times, max = 6) {
  const a = anchor || { v: 0, t: 0 };
  return { v: Math.min(max, a.v + times.filter(t => t > a.t).length), sure: !!anchor };
}

/** Prestige aus Logs und Handeingabe; dieselbe Aktion innerhalb eines Tages zaehlt einmal. */
export function mergeTimes(auto, manual) {
  const out = [...auto]; for (const t of manual) if (!out.some(x => Math.abs(x - t) < DAY)) out.push(t);
  return out.sort((a, b) => a - b);
}

/** Gym-Timer: t letztes Training, due naechste Erinnerung. Was vor dem letzten Prestige liegt, zaehlt nicht mehr, denn der neue Charakter hat keinen Muskelkater. */
export const GYMLATER = 2 * 36e5;
export function gymTimer(g, hours, prestiges) {
  const p = Math.max(0, ...(prestiges || [])), t = g?.t > p ? g.t : 0, later = g?.later - GYMLATER > p ? g.later : 0;
  return { t, due: Math.max(t && t + hours * 36e5, later) };
}

/* ---------- Level und Haendler ---------- */
export function levelFromXp(xp, levels) {
  let sum = 0, lv = 1; for (const l of levels || []) { sum += l.exp; if (xp >= sum) lv = l.level; else break; } return lv;
}
export function traderRep(model, base) {
  const rep = {};
  const add = list => { for (const s of list || []) rep[s.trader] = (rep[s.trader] || 0) + s.standing; };
  for (const [id, b] of Object.entries(base)) {
    const q = model.quests[id]; if (!q) continue;
    if (b.s === 'done') { add(q.finish.traderStanding); add(q.start.traderStanding); } else if (b.s === 'active') add(q.start.traderStanding);
    else if (b.s === 'failed' && b.src === 'log') add(q.fail?.traderStanding);
  }
  for (const k in rep) rep[k] = Math.round(rep[k] * 1000) / 1000;
  return rep;
}
export function loyalty(trader, level, rep) {
  let v = 0; for (const l of trader.tiers || []) if (level >= l.requiredPlayerLevel && rep >= l.requiredReputation - 1e-9 && l.level > v) v = l.level; return v || 1;
}

/* ---------- Hideout ---------- */
export const EDITIONS = { 1: 'Standard', 2: 'Left Behind', 3: 'Prepare for Escape', 4: 'Edge of Darkness', 5: 'The Unheard' };
export function buildHideout(raw, text) {
  return Object.values(raw).map(s => ({
    id: s.id, key: s.normalizedName, name: text(s.name, s.normalizedName), img: s.imageLink, max: s.levels.length,
    levels: s.levels.slice().sort((a, b) => a.level - b.level).map(l => ({
      level: l.level, time: l.constructionTime, text: text(l.description, ''),
      items: l.itemRequirements.map(r => ({ id: r.id, item: r.item, n: r.count, fir: !!r.attributes?.foundInRaid })),
      stations: l.stationLevelRequirements.map(r => ({ id: r.station, v: r.level })),
      skills: l.skillRequirements.map(r => ({ id: r.skill, v: r.level })), traders: l.traderRequirements.map(r => ({ id: r.trader, v: r.value ?? r.level, type: r.requirementType || 'level' })),
    })),
  })).sort((a, b) => a.name.localeCompare(b.name, 'en'));
}
export function stationLevel(s, saved, edition) {
  const base = s.key === 'stash' ? { 1: 1, 2: 2, 3: 3, 4: 4, 5: 4 }[edition] || 1 : s.key === 'cultist-circle' && +edition === 5 ? 1 : 0;
  return Math.min(s.max, Math.max(base, saved?.[s.id] || 0));
}
const openSkills = (l, prof) => l.skills.filter(r => (prof.skills?.[r.id] || 0) < r.v).map(r => ({ k: 'skill', id: r.id, v: r.v }));
const openTraders = (l, prof) => l.traders.filter(r => (r.type === 'reputation' ? prof.rep?.[r.id] || 0 : prof.traders?.[r.id] || 1) < r.v).map(r => ({ k: 'trader', id: r.id, v: r.v }));
/** Zustand je Station: ready | items | locked | maxed, mit offenen Voraussetzungen. */
export function hideoutState(stations, saved, parts, prof, opt = {}) {
  const lv = Object.fromEntries(stations.map(s => [s.id, stationLevel(s, saved, prof.edition)])), out = {};
  for (const s of stations) {
    const cur = lv[s.id], next = s.levels.find(l => l.level === cur + 1);
    if (!next) { out[s.id] = { level: cur, s: 'maxed', why: [], miss: [] }; continue; }
    const why = [];
    if (opt.stations !== false) for (const r of next.stations) if (r.id !== s.id && (lv[r.id] || 0) < r.v) why.push({ k: 'station', id: r.id, v: r.v });
    if (opt.skills !== false) why.push(...openSkills(next, prof));
    if (opt.traders !== false) why.push(...openTraders(next, prof));
    const miss = next.items.filter(i => (parts[i.id] || 0) < i.n);
    out[s.id] = { level: cur, next, s: why.length ? 'locked' : miss.length ? 'items' : 'ready', why, miss };
  }
  return out;
}

/** Alle offenen Ausbauten fuer die Ziele [{ id, v }], jeder nur einmal, in baubarer Reihenfolge. state: Ergebnis von hideoutState. */
export function hideoutPlan(stations, state, goals, prof = {}, opt = {}) {
  const by = Object.fromEntries(stations.map(s => [s.id, s])), seen = new Set(), steps = [];
  const visit = (sid, v) => {
    const s = by[sid]; if (!s) return;
    for (const l of s.levels) {
      const k = `${sid}:${l.level}`; if (l.level > v || l.level <= state[sid].level || seen.has(k)) continue;
      seen.add(k); for (const r of l.stations) visit(r.id, r.v);
      steps.push({ s, l, why: [...(opt.skills === false ? [] : openSkills(l, prof)), ...(opt.traders === false ? [] : openTraders(l, prof))] });
    }
  };
  for (const g of goals) visit(g.id, g.v); return steps;
}

/* ---------- Gegenstaende ---------- */
/** Ein Bauteil als Bedarf; cur: jetzige Stufe der Station. */
export const partNeed = (s, l, i, cur, parts) => ({ kind: 'hideout', id: i.id, station: s, level: l.level, items: [i.item], n: i.n, have: Math.min(i.n, parts[i.id] || 0), fir: i.fir, st: l.level === cur + 1 ? 'active' : 'locked' });
/** Bedarf aus Quests und Hideout, je Eintrag mit Quelle und Stand. */
export function itemNeeds(D, S, { scope = 'active', src = 'all', next = false } = {}) {
  const out = [], M = D.M;
  const states = scope === 'active' ? ['active'] : scope === 'soon' ? ['active', 'available'] : ['active', 'available', 'locked'];
  if (src !== 'hideout') for (const q of Object.values(M.quests)) {
    const st = D.st[q.id].s; if (!states.includes(st)) continue;
    for (const o of q.objectives) {
      const place = o.type === 'plantItem' || o.type === 'mark';
      if ((o.type !== 'giveItem' && !place) || o.optional) continue;
      const items = place ? o.bring : o.items; if (!items.length) continue;
      out.push({ kind: 'quest', id: o.id, q, o, items, n: o.count, have: Math.min(o.count, D.prog[o.id] || 0), fir: o.fir, kappa: D.kappa.has(q.id), place, st });
    }
  }
  if (src !== 'quest') for (const s of M.hideout) {
    const cur = D.hideout[s.id].level;
    for (const l of s.levels) if (l.level > cur && (!next || l.level === cur + 1)) for (const i of l.items) out.push(partNeed(s, l, i, cur, D.parts));
  }
  return out;
}
export function groupNeeds(list, perItem = true) {
  const m = new Map();
  for (const n of list) {
    const k = perItem ? n.items.slice(0, 4).join() + n.items.length : n.id;
    const e = m.get(k) || { key: k, items: n.items, n: 0, have: 0, firLeft: 0, anyLeft: 0, uses: [] };
    e.n += n.n; e.have += n.have; e[n.fir ? 'firLeft' : 'anyLeft'] += n.n - n.have; e.uses.push(n); m.set(k, e);
  }
  return [...m.values()];
}
/** Einen Fund auf den naechsten offenen Bedarf buchen: aktive zuerst, "im Raid gefunden" zuerst. */
export function nextOpenNeed(uses, back) {
  const l = uses.slice().sort((a, b) => (a.st === 'active' ? 0 : 1) - (b.st === 'active' ? 0 : 1) || b.fir - a.fir);
  return back ? l.reverse().find(u => u.have > 0) : l.find(u => u.have < u.n);
}
export function keepVerdict(id, needs) {
  const mine = needs.filter(n => n.items.includes(id) && n.have < n.n), sum = f => mine.filter(n => n.items.length === 1 && n.fir === f).reduce((s, n) => s + n.n - n.have, 0);
  return { mine, fir: sum(true), any: sum(false), alt: mine.filter(n => n.items.length > 1) };
}
export function craftIndex(crafts) { const m = {}; for (const c of crafts || []) (m[c.productItem?.item] ||= []).push({ station: c.station, level: c.level, n: c.productItem.count, time: c.duration, needs: c.requiredItems }); return m; }

/* ---------- Als Naechstes, Kappa ---------- */
export function unlockSources(model) {
  const m = {}; for (const q of Object.values(model.quests)) for (const u of q.finish.traderUnlock || []) { const t = typeof u === 'string' ? u : u.trader || u.id; if (t) (m[t] ||= []).push(q.id); } return m;
}
export function upNext(D, limit = 5) {
  const src = unlockSources(D.M), out = [];
  for (const id in D.values) {
    const q = D.M.quests[id], v = D.values[id], must = q.objectives.filter(o => !o.optional), open = must.filter(o => left(o, D.prog) > 0).length;
    const trader = Object.keys(src).find(t => src[t].includes(id) && !src[t].some(x => D.st[x].s === 'done'));
    // Folgequests, denen nur noch diese eine Quest fehlt.
    const opens = (D.M.next[id] || []).filter(n => D.st[n].s === 'locked' && D.st[n].why.length === 1 && D.st[n].why[0].id === id).length;
    const why = trader ? `unlocks ${D.M.trader[trader]?.name || 'a trader'}` : !open && D.st[id].s === 'active' ? 'just hand in' : opens ? `opens ${opens} ${opens === 1 ? 'quest' : 'quests'}` : v.kappa ? 'for Kappa' : open === 1 && must.length > 1 ? 'almost done' : open < must.length ? 'in progress' : D.st[id].s === 'active' ? 'active' : 'can be accepted';
    out.push({ q, why, open, total: must.length, score: (trader ? 1000 : 0) + (!open ? 200 : 0) + v.value * 40 + opens * 30 + 60 * (1 - open / Math.max(1, must.length)) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
/** Voraussichtliches Kappa-Datum aus dem bisherigen Tempo dieses Durchlaufs. */
export function kappaForecast(D, now = Date.now()) {
  const all = [...D.kappa].filter(q => D.st[q].s !== 'hidden'), done = all.filter(q => D.st[q].s === 'done');
  const t = done.map(q => D.base[q]?.t || 0).filter(x => x > 0).sort((a, b) => a - b);
  const r = { total: all.length, done: done.length, days: null };
  if (r.total && r.done === r.total) return { ...r, days: 0 };
  if (t.length >= 5) { const span = Math.max(0.5, (now - Math.max(D.run || 0, t[0])) / DAY); r.rate = t.length / span; r.days = (r.total - r.done) / r.rate; r.sample = t.length; }
  return r;
}

/* ---------- Aktivitaet ---------- */
export function dayKey(t) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function activity(events, journal, days, now = Date.now()) {
  const m = {}; for (const e of events) if (e.k === 'done') m[dayKey(e.t)] = (m[dayKey(e.t)] || 0) + 1;
  for (const j of journal) if (j.count !== false) m[dayKey(j.t)] = (m[dayKey(j.t)] || 0) + 1;
  const out = [], d = new Date(now); d.setHours(12, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); out.push({ t: x.getTime(), k: dayKey(x), n: m[dayKey(x)] || 0 }); }
  return out;
}

/* ---------- Story aus dem Wiki ---------- */
/* ---------- Mitgebrachte Logs ---------- */
/** Was eine Sicherungsdatei aus den Logs mitnimmt. Prueft zugleich den Inhalt fremder Dateien. Ein noch laufender Raid bleibt weg. */
export function packLogs(l) {
  const arr = x => (Array.isArray(x) ? x : []), md = x => /^(regular|pve|pvp-season)$/.test(x), num = Number.isFinite, txt = x => String(x ?? '').slice(0, 80), list = arr(l?.list).map(x => ({ v: txt(x?.v), a: txt(x?.a).replace(/\D/g, ''), n: +x?.n || 0 }));
  return {
    mode: md(l?.mode) ? l.mode : null, list,
    events: arr(l?.events).filter(e => e && num(e.t) && /^(started|done|failed)$/.test(e.k) && /^[0-9a-f]{24}$/.test(e.q) && md(e.m) && list[e.s]).map(e => ({ t: e.t, k: e.k, q: e.q, m: e.m, s: e.s })),
    raids: arr(l?.raids).filter(r => r && num(r.load) && num(r.start) && num(r.end) && r.end > 0 && md(r.m) && /^\w+$/.test(r.p)).map(r => ({ load: r.load, start: r.start, end: r.end, p: r.p, m: r.m, srv: txt(r.srv) })),
    prestiges: arr(l?.prestiges).filter(x => x && num(x.t) && md(x.m)).map(x => ({ t: x.t, m: x.m })),
  };
}
/** Mitgebrachte und eigene Logs zusammen. Was in beiden steht, zaehlt einmal; es gilt der eigene Eintrag. */
export function mergeLogs(past, own) {
  if (!past?.events) return own;
  const sec = t => Math.floor(t / 1000), ek = e => [sec(e.t), e.k, e.q, e.m].join(), rk = r => sec(r.start) + r.m, pk = p => sec(p.t) + p.m, only = (a, b, key) => { const s = new Set((b || []).map(key)); return (a || []).filter(x => !s.has(key(x))); };
  const ev = only(past.events, own.events, ek), rd = only(past.raids, own.raids, rk), used = [...new Set(ev.map(e => e.s))].sort((a, b) => a - b), at = new Map(used.map((s, i) => [s, i])), cnt = {}; for (const e of ev) cnt[e.s] = (cnt[e.s] || 0) + 1;
  return {
    ...own, mode: own.mode || past.mode, sessions: (own.sessions || 0) + used.length, past: { events: ev.length, raids: rd.length },
    list: [...used.map(s => ({ ...past.list[s], n: cnt[s] })), ...(own.list || [])],
    events: [...ev.map(e => ({ ...e, s: at.get(e.s) })), ...own.events.map(e => ({ ...e, s: e.s + used.length }))].sort((a, b) => a.t - b.t),
    raids: [...rd.map(r => ({ ...r })), ...own.raids].sort((a, b) => a.load - b.load),
    prestiges: [...only(past.prestiges, own.prestiges, pk), ...(own.prestiges || [])].sort((a, b) => a.t - b.t),
  };
}

export const CHAPTERS = [['Tour', 'Tour'], ['Falling Skies', 'Falling Skies'], ['The Ticket', 'The Ticket'], ['Batya', 'Batya'], ['The Unheard', 'The Unheard'], ['Blue Fire', 'Blue Fire'], ['They Are Already Here', 'They Are Already Here'], ['Accidental Witness', 'Accidental Witness'], ['The Labyrinth (story chapter)', 'The Labyrinth'], ['Boreas', 'Boreas']];
const clean = s => s.replace(/\[\s*edit\s*\]/gi, '').replace(/\s+/g, ' ').trim();
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);

/** Ziele eines Kapitels als flache Liste; Gruppen sind Wege, die von einer Entscheidung abhaengen. */
export function parseStory(html, mapOf = () => null) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), root = doc.querySelector('.mw-parser-output') || doc.body;
  root.querySelectorAll('script,style,.mw-editsection,.navbox,.toc,#toc,.gallery,table,figure,sup.reference').forEach(n => n.remove());
  const section = id => { const h = root.querySelector('#' + id)?.closest('h2'), out = []; let e = h?.nextElementSibling; while (e && e.tagName !== 'H2') { out.push(e); e = e.nextElementSibling; } return out; };
  const steps = [], groups = []; let group = null, cluster = 0, lastKind = ''; const seen = {};
  const own = li => { const c = li.cloneNode(true); c.querySelectorAll('ul,ol').forEach(x => x.remove()); return c; };
  const walk = (ul, depth) => {
    for (const li of ul.children) {
      if (li.tagName !== 'LI') continue;
      const c = own(li), full = clean(c.textContent);
      if (full) {
        const opt = /\(\s*optional\s*\)/i.test(full), text = clean(full.replace(/\(\s*optional\s*\)/i, ''));
        let key = (group ? group.pre + '/' : '') + slug(text); seen[key] = (seen[key] || 0) + 1; if (seen[key] > 1) key += '~' + seen[key];
        const maps = [...new Set([...c.querySelectorAll('a')].map(a => mapOf(clean(a.getAttribute('title') || a.textContent))).filter(Boolean))];
        steps.push({ key, text, opt, depth, group: group?.key || null, maps });
      }
      for (const u of li.children) if (u.tagName === 'UL' || u.tagName === 'OL') walk(u, depth + 1);
    }
  };
  const scan = els => {
    for (const e of els) {
      const t = clean(e.textContent), head = /^H[3-6]$/.test(e.tagName) || (['P', 'B'].includes(e.tagName) && /^((only )?if |once |after .* or if )/i.test(t));
      if (head && t) {
        const own = /^((only )?if |after )/i.test(t);
        if (own) { if (lastKind !== 'if') cluster++; const pre = 'g' + slug(t), n = groups.filter(g => g.pre === pre).length; group = { key: pre + (n ? '~' + (n + 1) : ''), pre, text: t, cluster, choice: true }; /* dieselbe Bedingung steht in mehreren Enden */ groups.push(group); lastKind = 'if'; }
        else { group = null; lastKind = ''; }
      } else if (e.tagName === 'HR') { group = null; lastKind = ''; cluster++; }
      else if (e.tagName === 'UL' || e.tagName === 'OL') walk(e, 0);
      else if (e.tagName === 'DIV') scan([...e.children]);
    }
  };
  scan(section('Objectives'));
  // Eine Bedingung ohne Gegenstueck ist keine Wahl, bleibt aber abwaehlbar.
  const req = section('Requirements').filter(e => ['P', 'UL', 'DIV'].includes(e.tagName)).map(e => clean(e.textContent)).filter(Boolean).slice(0, 6).join('\n').slice(0, 900);
  return { steps, groups: groups.filter(g => steps.some(s => s.group === g.key)), req };
}
export function parseEndings(html) {
  const root = new DOMParser().parseFromString(html, 'text/html');
  return [...root.querySelectorAll('h2 .mw-headline')].map(h => clean(h.textContent)).filter(t => !/guide|contents|trivia|see also|reference|gallery|patch/i.test(t));
}
/** Bedingter Abschnitt: yes (gilt), no (gilt nicht) oder open (noch nicht entschieden, zaehlt nicht mit). skip: 1 und 'y' gewaehlt, 'dn' und 'dy' Vorgabe aus fastRoute. */
export const branchState = (ch, marks, skip, key) => (skip[key] === 1 || skip[key] === 'dn' ? 'no' : skip[key] === 'y' || skip[key] === 'dy' || ch.steps.some(s => s.group === key && marks[s.key]) ? 'yes' : 'open');
export function chapterState(ch, marks = {}, skip = {}) {
  const br = Object.fromEntries(ch.groups.map(g => [g.key, branchState(ch, marks, skip, g.key)])), undecided = Object.values(br).filter(x => x === 'open').length;
  const act = ch.steps.filter(s => !s.group || br[s.group] === 'yes'), must = act.filter(s => !s.opt), done = must.filter(s => marks[s.key]);
  const known = new Set(ch.steps.map(s => s.key));
  return { total: must.length, done: done.length, undecided, complete: !!marks._done || (must.length > 0 && done.length === must.length && !undecided), next: must.find(s => !marks[s.key]) || null, stale: Object.keys(marks).filter(k => k[0] !== '_' && !known.has(k)) };
}
/** done, active (begonnen), start (kann begonnen werden) oder locked. marks und skips: alle Kapitel. */
export function chapterPhase(c, list, marks = {}, skips = {}) {
  const m = marks[c.id] || {}, full = x => !!x && chapterState(x, marks[x.id], skips[x.id]).complete, tour = marks.tour || {};
  if (full(c)) return 'done';
  if (c.id === 'tour' || Object.keys(m).length || Object.values(skips[c.id] || {}).some(v => v === 1 || v === 'y')) return 'active';
  if (c.id === 'falling-skies' && !tour._done && !tour['talk-to-mechanic']) return 'locked';
  if (c.id === 'the-ticket' && !full(list.find(x => x.id === 'falling-skies'))) return 'locked';
  return 'start';
}
/** Was jetzt dran ist: das naechste Pflichtziel, sein erstes offenes Unterziel und die optionalen Ziele dazu. Wer ausser der Reihe abhakt, sieht auch das Ziel nach dem letzten Haken. ask: Bedingungen, die vorher zu klaeren sind. */
export function activeSteps(c, marks = {}, skip = {}) {
  const steps = [], ask = []; if (marks._done) return { steps, ask };
  const st = c.groups.map(g => branchState(c, marks, skip, g.key)), at = k => c.groups.findIndex(g => g.key === k), state = s => (s.group ? st[at(s.group)] : 'yes');
  const passed = i => c.groups.some((g, j) => j > i && g.cluster === c.groups[i].cluster && st[j] === 'yes');
  const last = c.steps.reduce((n, s, i) => (!s.opt && marks[s.key] ? i : n), -1); let from = 0;
  for (const [i, s] of c.steps.entries()) {
    const x = state(s); if (i < from || x === 'no') continue;
    if (x === 'open') { const n = at(s.group), g = c.groups[n]; if (passed(n) || ask.includes(g)) continue; if (ask.length && ask[0].cluster !== g.cluster) break; ask.push(g); continue; }
    if (ask.length) break;
    if (s.opt || marks[s.key]) continue;
    const pos = steps.length; for (let j = i - 1; !s.depth && j >= 0 && c.steps[j].opt && !c.steps[j].depth && c.steps[j].group === s.group; j--) if (!marks[c.steps[j].key]) steps.splice(pos, 0, c.steps[j]);
    steps.push(s); let sub = s.depth ? 0 : 1;
    for (const y of c.steps.slice(i + 1)) { if (!y.depth || y.group !== s.group) break; if (marks[y.key]) continue; if (!y.opt && sub-- < 1) break; steps.push(y); }
    if (from || last < i || (s.depth === 0 && !c.steps.slice(i + 1, last + 1).some(y => !y.depth))) break; from = last + 1;
  }
  return { steps, ask };
}

/** Ist ein verlangtes Kapitel ({ id, until }) weit genug? */
export const storyDone = (list, { id, until }, marks = {}, skips = {}) => { const c = (list || []).find(x => x.id === id); return !!c && (chapterPhase(c, list, marks, skips) === 'done' || !!(until && marks[id]?.[until])); };
/** Pflichtschritte der verlangten Kapitel: { maps: { Karte: [{ c, s, points }] }, now: [{ c, s }] }; ohne s ist das Kapitel erst zu beginnen, mit ask eine Bedingung zu klaeren.
 *  ahead: Schritte ohne Karte (Haendler, Abgabe) als erledigt annehmen und den naechsten Raid-Schritt suchen. */
export function storyPlan(list, need, marks = {}, skips = {}, ahead = false) {
  const maps = {}, now = [], m = { ...marks }, add = (k, x) => { (maps[k] ||= []).push(x); };
  for (const want of need) {
    const c = (list || []).find(x => x.id === want.id); if (!c?.steps.length) continue; const end = want.until ? c.steps.findIndex(s => s.key === want.until) : -1;
    for (let n = 0; n <= c.steps.length; n++) {
      const ph = chapterPhase(c, list, m, skips); if (ph === 'locked' || storyDone(list, want, m, skips)) break;
      if (ph === 'start' && c.starts?.length) { now.push({ c }); for (const k of new Set(c.starts.map(p => p.map))) add(k, { c, points: c.starts.filter(p => p.map === k).map(p => p.p) }); break; }
      const { steps, ask } = activeSteps(c, m[c.id], skips[c.id]), must = steps.filter(s => !s.opt && (end < 0 || c.steps.indexOf(s) <= end));
      if (ahead && must.length && !must.some(s => s.maps.length)) { m[c.id] = { ...m[c.id], ...Object.fromEntries(must.map(s => [s.key, 1])) }; continue; }
      now.push(...must.map(s => ({ c, s }))); if (!must.length && ask.length) now.push({ c, ask });
      for (const s of must) for (const k of s.maps) add(k, { c, s, points: (s.spots || []).filter(p => p.map === k).map(p => p.p) });
      break;
    }
  }
  return { maps, now };
}

/** Verlangte Kapitel, die ohne die ignorierten Karten nicht fertig werden: [{ c, maps }]. Zaehlt auch spaetere Pflichtschritte, aber keine Wege, die noch nicht gewaehlt sind. */
export function storyStops(list, need, marks = {}, skips = {}, ignored = []) {
  const no = new Set(ignored), out = []; if (!no.size) return out;
  const shut = l => l.length > 0 && l.every(k => no.has(k));
  for (const want of need) {
    const c = (list || []).find(x => x.id === want.id); if (!c?.steps.length || storyDone(list, want, marks, skips)) continue;
    const m = marks[c.id] || {}, skip = skips[c.id] || {}, end = want.until ? c.steps.findIndex(s => s.key === want.until) : -1, begin = (c.starts || []).map(p => p.map);
    const must = c.steps.filter((s, i) => !s.opt && !m[s.key] && (end < 0 || i <= end) && (!s.group || branchState(c, m, skip, s.group) === 'yes'));
    const maps = [...new Set([...(chapterPhase(c, list, marks, skips) !== 'active' && shut(begin) ? begin : []), ...must.filter(s => shut(s.maps)).flatMap(s => s.maps)])];
    if (maps.length) out.push({ c, maps });
  }
  return out;
}

/** Wege in The Ticket, die davon abhaengen, ob Prapor den gepanzerten Koffer bekam. */
const CASE = /armou?red case/i;
export const given = c => c.groups.filter(g => CASE.test(g.text) && !/^after /i.test(g.text) && /\b(given|gave)\b/i.test(g.text)), kept = c => c.groups.filter(g => CASE.test(g.text) && /\bkept\b/i.test(g.text));
/** Hinweis zum gepanzerten Koffer, nur wenn das naechste Prestige das Ticket verlangt: 'decide' ab dem Schritt, der ihn holt, bis Falling Skies fertig ist; 'ask', solange danach offen ist, wie die Entscheidung ausfiel. Sonst ''. */
export function caseChoice(list, need, marks = {}, skips = {}) {
  const at = id => (list || []).find(x => x.id === id), c = at('falling-skies'), t = at('the-ticket'), want = need.find(x => x.id === 'the-ticket');
  if (!want || !c || !t || storyDone(list, want, marks, skips)) return '';
  const ph = chapterPhase(c, list, marks, skips), from = c.steps.findIndex(s => CASE.test(s.text)), g = given(t)[0];
  if (ph === 'done') return g && branchState(t, marks[t.id] || {}, skips[t.id] || {}, g.key) === 'open' ? 'ask' : '';
  return ph === 'active' && from >= 0 && activeSteps(c, marks[c.id], skips[c.id]).steps.some(s => c.steps.indexOf(s) >= from) ? 'decide' : '';
}
/** Entscheidung eintragen: Falling Skies ist damit fertig, in The Ticket bleibt nur der passende Weg. Liefert { marks, skip } fuer die beiden Kapitel. */
export function caseRoute(list, keep, marks = {}, skips = {}, now = Date.now()) {
  const c = list.find(x => x.id === 'falling-skies'), t = list.find(x => x.id === 'the-ticket'), m = { ...marks[c.id] }, skip = { ...skips[t.id] };
  if (chapterPhase(c, list, marks, skips) !== 'done') for (const s of c.steps) if (!s.opt && !s.group) m[s.key] ||= now;
  // Der abgelehnte Weg faellt weg. Gewaehlt wird nur der erste: Spaetere Wege haengen noch an Mr. Kermans Angebot.
  for (const g of given(t)) if (keep) skip[g.key] = 1; else delete skip[g.key];
  for (const g of kept(t)) if (keep) delete skip[g.key]; else skip[g.key] = 1;
  if (!keep && given(t)[0]) skip[given(t)[0].key] = 'y';
  return { marks: m, skip };
}

/* ---------- Import ---------- */
/** Spielerprofil von tarkov.dev: Level aus Erfahrung, Prestige, Fraktion, Fertigkeiten, Erfolge. */
export function parsePlayer(j, levels) {
  if (!j || typeof j !== 'object' || !j.info || !Number.isFinite(j.info.experience)) return null;
  const skills = {}; for (const s of j.skills?.Common || []) if (s && !/^Bot/.test(s.Id) && s.Progress >= 100) skills[s.Id] = Math.min(51, Math.floor(s.Progress / 100));
  const mc = Math.trunc(j.info.memberCategory || 0), edition = mc & 1024 ? 5 : mc & 2 ? 4 : mc & 8 ? 3 : mc & 4 ? 2 : 1;
  const ach = {}; for (const [k, t] of Object.entries(j.achievements || {})) if (/^[0-9a-f]{24}$/.test(k) && t > 0) ach[k] = t * 1000;
  return { level: levelFromXp(j.info.experience, levels), prestige: Math.max(0, Math.min(6, Math.floor(j.info.prestigeLevel || 0))), faction: /bear/i.test(j.info.side) ? 'BEAR' : /usec/i.test(j.info.side) ? 'USEC' : '', skills, ach, edition, updated: j.updated || 0 };
}
/** Sicherungsdatei von TarkovTracker in unseren Aufbau uebersetzen. */
export function parseTrackerBackup(j, model) {
  const find = o => { if (!o || typeof o !== 'object') return null; if (o.pvp || o.pve) return o; for (const k of ['data', 'progress', 'state', 'tarkov']) { const r = find(o[k]); if (r) return r; } return null; };
  const root = find(j); if (!root) return null;
  const parts = {}, mods = {}; for (const s of model.hideout) for (const l of s.levels) { mods[`${s.id}-${l.level}`] = { s: s.id, v: l.level }; for (const i of l.items) parts[i.id] = i.n; }
  const one = p => {
    const r = { level: +p.level || 1, faction: p.pmcFaction || '', prestige: +p.prestigeLevel || 0, manual: {}, prog: {}, hide: {}, parts: {} };
    for (const [id, c] of Object.entries(p.taskCompletions || {})) { if (!c || !model.quests[id]) continue; const s = c.failed ? 'failed' : c.complete ? 'done' : c.active ? 'active' : null; if (s) r.manual[id] = { s, t: c.timestamp || 1 }; }
    for (const [id, c] of Object.entries(p.taskObjectives || {})) if (c) r.prog[id] = c.complete ? 1e9 : +c.count || 0;
    for (const [id, c] of Object.entries(p.hideoutModules || {})) if (c?.complete && mods[id]) r.hide[mods[id].s] = Math.max(r.hide[mods[id].s] || 0, mods[id].v);
    for (const [id, c] of Object.entries(p.hideoutParts || {})) if (c && id in parts) r.parts[id] = c.complete ? parts[id] : +c.count || 0;
    return r;
  };
  const out = {}; if (root.pvp) out.regular = one(root.pvp); if (root.pve) out.pve = one(root.pve); if (root.seasonal) out['pvp-season'] = one(root.seasonal);
  return out;
}

/** Spielzeit: laeuft siebenmal so schnell, zwei Zeitzonen mit 12 Stunden Abstand. */
export function gameClock(now = Date.now(), offset = 3 * 36e5) {
  const m = Math.floor(((now * 7 + offset) % DAY) / 60000), two = v => String(v).padStart(2, '0'), f = x => `${two(Math.floor(x / 60) % 24)}:${two(x % 60)}`;
  return [f(m), f(m + 720)];
}
/** Versatz der Raid-Uhr aus einem eigenen Screenshot messen; null, wenn der Wert nicht zu einer vollen Stunde passt (Karten mit fester Zeit). */
export function clockOffset(t, hour) {
  const h = (((hour - (t * 7 % DAY) / 36e5) % 24) + 24) % 24, full = Math.round(h); return Math.abs(h - full) < 0.05 ? (full % 24) * 36e5 : null;
}
/** Etage eines Punktes aus Hoehe und Umrissen; null = Hauptebene. */
export function floorOf(list, p) {
  for (const f of list || []) for (const e of f.ext) if (p.y >= e.h[0] && p.y < e.h[1] && (!e.b.length || e.b.some(([a, b]) => p.x >= Math.min(a[0], b[0]) && p.x <= Math.max(a[0], b[0]) && p.z >= Math.min(a[1], b[1]) && p.z <= Math.max(a[1], b[1])))) return f;
  return null;
}
