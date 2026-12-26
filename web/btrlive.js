// Wo faehrt der BTR gerade? Das Spiel schreibt bei (fast) jeder Abfahrt von einem Haltepunkt eine Zeile ins Log, ohne Ort.
// Die Abstaende dieser Abfahrten passen nur zu einer der Routen; daraus folgen Route, letzter Halt und laufende Position.
// Kein DOM-Zugriff.
import { BTR } from './btr.js';

/** Routen: Einfahrt, dann die Halte im Kreis. from: Einfahrt. Quelle der Reihenfolge und Zeitfenster: TarkovQuestie (2. Dezember 2026).
 *  out: Sekunden nach Raid-Beginn, in denen er losfaehrt; wait: Haltezeit; speed (m/s) und stop (Sekunden je Fahrt fuer Anfahren und Bremsen) an Abfahrten echter Raids geeicht. */
export const ROUTES = {
  woods: { out: [180, 360], wait: [90, 150], speed: 7, stop: 0, at: { usec: ['USEC Checkpoint', 240, -65], saw: ['Sawmill', -2, -139], bunker: ['Scav Bunker', 178, -718], sunk: ['Sunken Village', -176, -667], old: ['Old Sawmill', -495, -263], depot: ['Train Depot', -633, 142], junc: ['Junction', -94, -389], em: ['Emercom Base', -139, 243] },
    routes: { R1: { from: [614, -95], stops: 'usec saw bunker sunk old depot' }, R2: { from: [614, -95], stops: 'usec saw junc old depot em' }, R3: { from: [614, -95], stops: 'usec saw bunker sunk depot old junc em' }, R4: { from: [-684, -70], stops: 'old depot sunk bunker usec saw junc' } } },
  'streets-of-tarkov': { out: [300, 600], wait: [90, 150], speed: 7, stop: 10, at: { cin: ['Rodina Cinema', -146.5, 402.8], tram: ['Tram', -225, 236], hotel: ['Pinewood Hotel', -125, 72], scav: ['Old Scav Checkpoint', 126, 35], crane: ['Collapsed Crane', 207, 249], mid: ['City Center', -4, 203] },
    routes: { R1: { from: [-268, 443], stops: 'cin tram hotel scav crane mid' }, R2: { from: [-267, 65], stops: 'hotel tram cin mid crane scav' }, R3: { from: [277, 246], stops: 'crane mid cin tram hotel scav' }, R4: { from: [277, 6], stops: 'scav hotel tram cin crane' } } },
  lighthouse: { out: [30, 60], wait: [60, 80], speed: 7.3, stop: 3, at: { nc: ['Northern Checkpoint', 98, -942], w1: ['WTP Building 1 Parking', 78, -568], cs: ['Construction Site', 8, -114], un: ['UN Checkpoint', 1, 154], rl: ['Road to Lighthouse', -14, 488], sr: ['Southern Road', -238, 426], vc: ['Village Crossroads', -210, -231], w2: ['WTP Building 2 Parking', -178, -746] },
    routes: { R1: { from: [114, -987], stops: 'nc w1 cs un rl sr vc w2' }, R2: { from: [114, -987], stops: 'nc w2 vc cs un rl sr w1' }, R3: { from: [-398, -768], stops: 'w2 nc w1 cs un rl sr vc' }, R4: { from: [-398, -768], stops: 'w2 vc cs un rl sr w1 nc' } } },
};
const STEP = 5, WARN = 15; // Meter je Stuetzpunkt; Sekunden zwischen Hupen (= Logzeile) und Losfahren

/* ---------- Wegenetz ---------- */
const nets = {};
function net(map) {
  if (nets[map]) return nets[map];
  const pts = [], next = [];
  const join = (a, b) => { const d = Math.hypot(pts[a].x - pts[b].x, pts[a].z - pts[b].z); next[a].push([b, d]); next[b].push([a, d]); };
  BTR[map].paths.forEach((l, li) => { let last = -1; l.forEach((p, i) => {
    const q = l[i - 1], n = q ? Math.max(1, Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / STEP)) : 1;
    for (let k = 1; k <= n; k++) { const t = q ? k / n : 1; pts.push({ x: q ? q.x + (p.x - q.x) * t : p.x, z: q ? q.z + (p.z - q.z) * t : p.z, l: li }); next.push([]); const me = pts.length - 1; if (last >= 0) join(last, me); last = me; }
  }); });
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) if (pts[a].l !== pts[b].l && Math.hypot(pts[a].x - pts[b].x, pts[a].z - pts[b].z) < STEP * 1.3) join(a, b);
  return nets[map] = { pts, next };
}
const near = (n, x, z) => { let b = 0, bd = Infinity; n.pts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = i; } }); return b; };
/** Kuerzester Weg auf den BTR-Strecken: { pts, at: Meter bis zu jedem Punkt, len }. */
function drive(n, a, b) {
  const dist = new Float64Array(n.pts.length).fill(Infinity), prev = new Int32Array(n.pts.length).fill(-1), open = new Set([a]); dist[a] = 0;
  while (open.size) { let i = -1; for (const o of open) if (i < 0 || dist[o] < dist[i]) i = o; if (i === b) break; open.delete(i); for (const [j, d] of n.next[i]) if (dist[i] + d < dist[j]) { dist[j] = dist[i] + d; prev[j] = i; open.add(j); } }
  const l = []; for (let i = b; i >= 0; i = prev[i]) l.unshift(i); return { pts: l.map(i => n.pts[i]), at: l.map(i => dist[i]), len: dist[b] };
}
const tours = {};
/** Alle Routen einer Karte mit Fahrzeiten: { id: { stops, legs } }; legs[0] ist die Einfahrt, legs[i] fuehrt zu Halt i, die letzte zurueck zum ersten. */
export function tourOf(map) {
  if (tours[map]) return tours[map]; const c = ROUTES[map]; if (!c) return null; const n = net(map), at = {}, out = {}, seen = {};
  for (const k in c.at) at[k] = near(n, c.at[k][1], c.at[k][2]);
  const leg = (a, b) => { const l = seen[a + '>' + b] ||= drive(n, a, b); return { ...l, sec: l.len / c.speed + c.stop }; };
  for (const id in c.routes) { const r = c.routes[id], s = r.stops.split(' '), legs = [leg(near(n, ...r.from), at[s[0]])]; for (let i = 1; i <= s.length; i++) legs.push(leg(at[s[i - 1]], at[s[i % s.length]])); out[id] = { id, stops: s.map(k => ({ key: k, name: c.at[k][0], x: c.at[k][1], z: c.at[k][2] })), legs }; }
  return tours[map] = out;
}
/** Fahrt zum Halt Nummer i (fortlaufend ueber die Runden gezaehlt). */
const legTo = (r, i) => r.legs[i === 0 ? 0 : ((i - 1) % r.stops.length) + 1];
const stopAt = (r, i) => r.stops[i % r.stops.length];

/* ---------- Abgleich mit den Abfahrten ---------- */
/** Wie gut passt eine Dauer in ein Fenster (Log-Wahrscheinlichkeit, innen 0). */
const fits = (x, [lo, hi], soft) => { const d = x < lo ? lo - x : x > hi ? x - hi : 0; return -(d * d) / (2 * soft * soft); };
const MISS = -4; // eine Abfahrt fehlt im Log (z. B. direkt neben dem BTR)
/** Beste Deutung je Route. deps: Sekunden nach Raid-Beginn; seen: [{ s, key }] Sichtungen am Halt. Liefert [{ id, r, p, last, held }] nach Wahrscheinlichkeit; last: Nummer des zuletzt verlassenen Halts, -1 vor dem ersten; held: am naechsten Halt gesehen (von, bis). */
export function readBtr(map, deps, seen = []) {
  const c = ROUTES[map], T = tourOf(map); if (!T) return []; const list = [];
  const span = (r, i, n) => { let lo = 0, hi = 0; for (let k = i + 1; k <= i + n; k++) { const t = legTo(r, k).sec; lo += t + c.wait[0]; hi += t + c.wait[1]; } return [lo, hi]; };
  for (const r of Object.values(T)) {
    // cand: [Bewertung, Nummer des Halts] nach jeder Abfahrt
    let cand = null;
    for (let k = 0; k < deps.length; k++) {
      const next = {};
      if (!k) for (let i = 0; i < 3; i++) { const [lo, hi] = span(r, -1, i + 1); next[i] = [fits(deps[0], [c.out[0] + lo - WARN, c.out[1] + hi - WARN], 15) + i * MISS, [i]]; }
      else for (const i in cand) for (let n = 1; n <= 3; n++) { const v = cand[i][0] + fits(deps[k] - deps[k - 1], span(r, +i, n), 8) + (n - 1) * MISS, j = +i + n; if (!next[j] || v > next[j][0]) next[j] = [v, [...cand[i][1], j]]; }
      // Sichtungen: Er stand dort zwischen der vorigen und dieser Abfahrt.
      for (const o of seen) if (o.s <= deps[k] + WARN + 5 && (!k || o.s > deps[k - 1] + WARN)) for (const j in next) if (stopAt(r, +j).key !== o.key) next[j] = [next[j][0] - 6, next[j][1]];
      cand = next;
    }
    const best = cand ? Object.values(cand).reduce((a, b) => (b[0] > a[0] ? b : a)) : [0, []], left = best[1].length ? best[1][best[1].length - 1] : -1;
    // Sichtungen seit der letzten Abfahrt: am naechsten Halt oder, wenn Zeilen fehlen, ein bis zwei weiter.
    let score = best[0], held = null, j = left + 1;
    for (const o of seen) {
      if (deps.length && o.s <= deps[deps.length - 1] + WARN + 5) continue;
      const n = [0, 1, 2].find(n => stopAt(r, j + n).key === o.key); if (n === undefined) { score -= 6; continue; }
      score += n * MISS; j += n; held = held && !n ? { ...held, till: o.s } : { from: o.s, till: o.s };
    }
    list.push({ id: r.id, r, score, last: j - 1, path: best[1], held, exact: deps.length > 0 && j === left + 1 });
  }
  const top = Math.max(...list.map(x => x.score)), sum = list.reduce((s, x) => s + Math.exp(x.score - top), 0);
  for (const x of list) x.p = Math.exp(x.score - top) / sum;
  return list.sort((a, b) => b.p - a.p || (a.id < b.id ? -1 : 1));
}
/** Stand eines Kandidaten zur Sekunde s: { x, z, state: 'soon' | 'drive' | 'stop', from, to, eta (Sekunden bis Ankunft bzw. Abfahrt) }. */
export function btrAt(map, c, deps, s) {
  const conf = ROUTES[map], wait = (conf.wait[0] + conf.wait[1]) / 2; let i = c.last, go = deps.length ? deps[deps.length - 1] + WARN : (conf.out[0] + conf.out[1]) / 2;
  // Gesehen: Ankunft spaetestens dann; ohne Logzeile zur Abfahrt davor auch nicht viel frueher.
  if (c.held) { const t = legTo(c.r, i + 1).sec; if (!c.exact) go = Math.max(go, c.held.till - t - wait); go = Math.min(go, c.held.from - t); }
  if (s < go) return i < 0 ? { ...legTo(c.r, 0).pts[0], state: 'soon', from: null, to: stopAt(c.r, 0), eta: go - s } : { x: stopAt(c.r, i).x, z: stopAt(c.r, i).z, state: 'stop', from: null, to: stopAt(c.r, i), eta: go - s };
  for (let n = 0; n < 40; n++) {
    const leg = legTo(c.r, i + 1), to = stopAt(c.r, i + 1), from = i < 0 ? null : stopAt(c.r, i);
    if (s < go + leg.sec) { const m = leg.len * Math.max(0, (s - go) / leg.sec), k = Math.max(1, leg.at.findIndex(a => a >= m)), a = leg.pts[k - 1], b = leg.pts[k] || a, t = (m - leg.at[k - 1]) / ((leg.at[k] - leg.at[k - 1]) || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: b.x - a.x, dz: b.z - a.z, state: 'drive', from, to, eta: go + leg.sec - s, guess: n > 0 }; }
    // Ohne neue Abfahrt im Log bleibt er am Halt stehen, bis das laengste Warten sicher vorbei ist; dann fehlt die Zeile.
    const hold = n || !c.exact ? wait : conf.wait[1] + 20; go += leg.sec; if (s < go + hold) return { x: to.x, z: to.z, state: 'stop', from, to, eta: Math.max(0, go + wait - s), guess: n > 0 }; go += wait; i++;
  }
  return null;
}
/** Anzeige zur Sekunde s: ein Eintrag je moeglichem Ort mit Wahrscheinlichkeit p, der wahrscheinlichste zuerst. Routen am selben Ort zaehlen zusammen; goals: ihre naechsten Halte. */
export function btrMarks(map, list, deps, s) {
  const out = []; if (BTR[map].chance && !deps.length && !list[0]?.held && s > 240) return out; // nicht in jedem Raid da: Ohne Abfahrt bis hierher faehrt er heute nicht
  for (const c of list) { if (c.p < 0.05) continue; const a = btrAt(map, c, deps, s); if (!a) continue; const o = out.find(o => o.state === a.state && Math.hypot(o.x - a.x, o.z - a.z) < 25); if (o) { o.p += c.p; o.ids.push(c.id); if (!o.goals.includes(a.to.name)) o.goals.push(a.to.name); } else out.push({ ...a, p: c.p, ids: [c.id], goals: [a.to.name] }); }
  return out.sort((a, b) => b.p - a.p);
}
/** Halt, der einem Ort am naechsten liegt. */
export const stopKey = (map, p) => Object.entries(ROUTES[map].at).map(([k, a]) => [Math.hypot(a[1] - p.x, a[2] - p.z), k]).sort((a, b) => a[0] - b[0])[0][1];
