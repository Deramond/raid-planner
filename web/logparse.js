// Tarkov-Logs auswerten (Web-Ausgabe). Muss dasselbe Ergebnis liefern wie LogParser in server/Server.cs.
const T = String.raw`^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+)\|`;
const NOTE = new RegExp(T + String.raw`[^\n]*Got notification \| ChatMessageReceived\r?\n(\{[\s\S]*?\n\})`, 'gm');
const TYPE = /"message": \{[\s\S]*?"type": (\d+)/, TPL = /"templateId": "([0-9a-f]{24}) /;
const APP = new RegExp(T + String.raw`[^\n]*?\|application\|(?:Session mode: (\w+)|scene preset path:maps/(\w+)\.bundle|(GameStarted:)|(PrepareSelectedProfileLocally)(?: ProfileId:\w+ AccountId:(\d+))?)`, 'gm');
const SERVER = new RegExp(T + String.raw`[^\n]*?Ip: ([\d.]+), Port: (\d+), Location: \w+, Sid: ([\w.-]+)`, 'gm');
const PRESTIGE = new RegExp(T + String.raw`[^\n]*<--- Response[^\n]*https?://[\w.-]+/client/prestige/obtain`, 'gm');
/** Position, Blickrichtung und Spielzeit im Namen des Screenshots. */
export const SHOT = /^\d{4}-\d\d-\d\d\[\d\d-\d\d\]_(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)_(-?[\d.]+), (-?[\d.]+), (-?[\d.]+), (-?[\d.]+)_([\d.]+).*\.png$/i;

const time = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(14, 16), +s.slice(17, 19)).getTime();
const modeKey = s => { s = s.toLowerCase(); return s === 'pve' ? 'pve' : s.includes('season') ? 'pvp-season' : 'regular'; };
/** log_2026.12.25_9-05-03_1.0.0.1 -> vergleichbare Zahl */
export const sessionTime = n => { const m = /^log_(\d+)\.(\d+)\.(\d+)_(\d+)-(\d+)-(\d+)/.exec(n); return m ? Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]) : 0; };

/** Abfahrten des BTR in einem Stueck des output-Logs. next: Anfang des letzten Eintrags, dort geht es beim naechsten Mal weiter. */
export function departures(text) {
  const t = []; for (let i = -1; (i = text.indexOf('OnReadyToDeparture', i + 1)) >= 0;) { const s = text.substr(text.lastIndexOf('\n20', i) + 1, 19); if (/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(s)) t.push(time(s)); }
  return { t, next: Math.max(0, text.lastIndexOf('\n20')) };
}

export function parseLogs(app, push, backend) {
  const s = { events: [], raids: [], prestiges: [], account: '', mode: null }, modes = []; let mode = 'regular', cur = null;
  for (const m of app.matchAll(APP)) {
    const t = time(m[1]);
    if (m[2]) { mode = modeKey(m[2]); modes.push([t, mode]); s.mode = mode; }
    else if (m[3]) cur = { load: t, start: 0, end: 0, p: m[3].toLowerCase(), m: mode, srv: '' };
    else if (m[4]) { if (cur && !cur.start) { cur.start = t; s.raids.push(cur); } }
    else { if (m[6]) s.account = m[6]; if (cur?.start) { cur.end = t; cur = null; } }
  }
  for (const m of app.matchAll(SERVER)) { const t = time(m[1]), r = s.raids.find(z => z.start >= t && Math.abs(z.load - t) < 600000); if (r) r.srv = `${m[4]} ${m[2]}:${m[3]}`; }
  const at = t => { let x = modes[0]?.[1] || 'regular'; for (const [k, v] of modes) if (k <= t) x = v; return x; };
  for (const m of push.matchAll(NOTE)) { const k = { 10: 'started', 11: 'failed', 12: 'done' }[TYPE.exec(m[2])?.[1]], id = TPL.exec(m[2])?.[1]; if (k && id) { const t = time(m[1]); s.events.push({ t, k, q: id, m: at(t) }); } }
  for (const m of backend.matchAll(PRESTIGE)) { const t = time(m[1]); s.prestiges.push({ t, m: at(t) }); }
  return s;
}
