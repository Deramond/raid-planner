// Live-Team: eigenen Stand senden, Stand der Mitspieler pruefen und in core.squad ablegen. Kein HTML.
import { S, D, squad, mode, flags, hash, save, MODES } from './core.js';
import { MAPS } from './maps.js';
import { join } from './relay.js';

export const COLORS = ['#8fd18c', '#f08bb4', '#f0d75a', '#b7b0ff', '#5fd6c0', '#ff8a5c'];
const BEAT = 25000, GONE = 75000, MAX = 9;
let conn = null, key = '', sent = '', sentAt = 0, was = 0, told = () => {}, gone = {};
export const onTeam = f => { told = f; };
const roomKey = () => (S.room.code ? `${S.room.code}|${S.room.relay || ''}|${S.room.id}` : '');
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

/** Was die anderen sehen. Kontonummer, Ordner und Logs gehoeren nicht dazu. */
export function snapshot() {
  const o = { v: 1, id: S.room.id, n: S.name || 'Teammate', c: S.room.color || 0, m: mode(), l: D.prof.level, map: D.live && MAPS[D.live.key] ? D.live.key : null, srv: D.live?.srv ? hash(D.live.srv) : 0 };
  if (D.me) { o.me = [D.me.x, D.me.y, D.me.z, D.me.fx, D.me.fz].map(r2); o.at = D.me.t; o.way = D.trail.slice(-40).map(p => [r1(p.x), r1(p.z)]); }
  const f = S.room.focus; if (f) o.f = [f.m, f.id || '', f.n, f.by];
  if (S.room.quests) {
    o.q = {}; o.p = {}; o.d = D.done; const no = [...D.ctx.without]; if (no.length) o.w = no.slice(0, 200);
    for (const id in D.values) { o.q[id] = [r2(D.values[id].value), D.st[id].s === 'active' ? 1 : 0]; for (const x of D.M.quests[id].objectives) if (D.prog[x.id]) o.p[x.id] = D.prog[x.id]; }
  }
  return o;
}

/** Wer beim Planen mehr zaehlt, gilt fuers ganze Team: Die Einstellung mit der hoechsten Nummer gewinnt, Uhrzeiten spielen keine Rolle. */
export const newer = (a, b) => !!a && (!b || a.n > b.n || (a.n === b.n && a.by > b.by));
export function setFocus(m, id = '') { S.room.focus = { m, id, n: (S.room.focus?.n || 0) + 1, by: S.room.id }; }

/** Fremde Daten nie ungeprueft uebernehmen. */
export function clean(o, now = Date.now()) {
  if (!o || o.v !== 1 || !/^[0-9a-f]{16}$/.test(o.id)) return null;
  const n = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a), hex = /^[0-9a-f]{24}$/, nums = (l, k) => Array.isArray(l) && l.length === k && l.every(Number.isFinite);
  const m = { id: o.id, name: (String(o.n || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim() || 'Teammate').slice(0, 24), color: COLORS[n(o.c, 0, COLORS.length - 1) | 0], mode: Object.hasOwn(MODES, String(o.m)) ? o.m : 'regular', level: n(o.l, 1, 100) | 0, map: typeof o.map === 'string' && Object.hasOwn(MAPS, o.map) ? o.map : null, srv: n(o.srv, 0, 2 ** 32), me: null, trail: [], q: null, prog: {}, active: [], seen: now, t: now, on: true };
  // Uhren gehen verschieden: gesendet wird das Alter der Position, nicht ihre Uhrzeit.
  if (m.map && nums(o.me, 5)) { const [x, y, z, fx, fz] = o.me; m.me = { x, y, z, fx, fz, t: now - n(o.age, 0, 36e5) }; m.trail = (Array.isArray(o.way) ? o.way : []).slice(-40).filter(p => nums(p, 2)).map(([x, z]) => ({ x, z })); }
  if (o.q && typeof o.q === 'object') {
    m.q = {}; for (const [k, v] of Object.entries(o.q).slice(0, 600)) if (hex.test(k) && nums(v, 2)) m.q[k] = [n(v[0], 0, 200), v[1] ? 1 : 0];
    for (const [k, v] of Object.entries(o.p || {}).slice(0, 2000)) if (/^\w{1,40}$/.test(k) && Number.isFinite(v) && v > 0) m.prog[k] = v;
    m.active = Object.keys(m.q).filter(k => m.q[k][1]); if (Number.isFinite(o.d)) m.done = n(o.d, 0, 2000) | 0; m.without = (Array.isArray(o.w) ? o.w : []).slice(0, 200).filter(x => hex.test(x));
  }
  const f = o.f, uid = /^[0-9a-f]{16}$/;
  if (Array.isArray(f) && ['equal', 'behind', 'player'].includes(f[0]) && (f[0] === 'player' ? uid.test(f[1]) : f[1] === '') && Number.isInteger(f[2]) && f[2] > 0 && f[2] < 1e9 && uid.test(f[3])) m.focus = { m: f[0], id: f[1], n: f[2], by: f[3] };
  return m;
}
const planPart = m => JSON.stringify([m.on, m.mode, m.map, m.srv, m.q, m.prog, m.done, m.without]);

function receive(o) {
  if (!o || o.id === S.room.id || !Number.isFinite(o.s)) return;
  const i = squad.list.findIndex(m => m.id === o.id), old = squad.list[i]; if (o.s <= Math.max(old?.s || 0, gone[o.id] || 0)) return; // derselbe Stand kommt ueber zwei Vermittler
  if (o.bye) { gone[o.id] = o.s; if (old) { squad.list.splice(i, 1); told('calc'); } return; }
  const m = clean(o); if (!m) return; m.s = o.s; if (o.hello) sentAt = 0; // Neue sofort begruessen
  if (old?.me && m.me && Math.abs(old.me.t - m.me.t) < 3000) m.me.t = old.me.t;
  if (!old) { if (squad.list.length >= MAX) return; squad.list.push(m); squad.list.sort((a, b) => a.name.localeCompare(b.name)); } else squad.list[i] = m;
  const turn = newer(m.focus, S.room.focus); if (turn) { S.room.focus = m.focus; save(); }
  const look = x => JSON.stringify([x.name, x.color, x.level, x.me, x.trail]);
  if (!old || turn || planPart(old) !== planPart(m)) told('calc'); else if (look(old) !== look(m)) told('draw');
}

async function send(extra) { const o = { ...snapshot(), ...extra, s: Date.now() }; if (o.at) { o.age = o.s - o.at; delete o.at; } await conn?.send(o); }

/** Alle 1,5 Sekunden: Verbindung passend zum Raum halten, Aenderungen und Lebenszeichen senden. */
export async function tick() {
  if (!D?.st) return;
  if (roomKey() !== key) {
    const now = key = roomKey(); conn?.close(); conn = null; squad.list = []; squad.up = 0; sent = ''; was = 0; gone = {}; told('calc');
    if (!now) return; const c = await join(S.room, m => { if (key === now) receive(m); }, up => { if (key === now) { squad.up = up; told('draw'); } });
    if (key !== now) return c.close(); conn = c;
  }
  if (!conn) return; const t = Date.now(); let left = false;
  for (const m of squad.list) if (m.on && t - m.seen > GONE) { m.on = false; left = true; } if (left) told('calc');
  const up = conn.up, sig = JSON.stringify(snapshot());
  if (up && (up > was || sig !== sent || t - sentAt > BEAT)) { const hello = up > was; sent = sig; sentAt = t; await send(hello ? { hello: 1 } : {}); }
  was = up;
}
export async function leave() { const c = conn; if (c) { await c.send({ v: 1, id: S.room.id, bye: 1, s: Date.now() }); setTimeout(() => c.close(), 400); conn = null; } S.room = {}; await tick(); }
