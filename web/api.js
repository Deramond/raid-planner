// Zugriff auf Logs, Screenshots, Speicher und Spieldaten.
// Lokale Ausgabe: alles geht an server/Server.cs. Web-Ausgabe: dieselben Adressen beantwortet diese Datei im Browser.
import { parseLogs, departures, sessionTime, SHOT } from './logparse.js';

const q = new URLSearchParams(location.search);
export const WEB = location.hostname !== 'localhost' || q.has('web');
export const canPick = 'showDirectoryPicker' in window;
/** Zustand der Ordner: none = nie gewaehlt, ask = Browser verlangt erneute Freigabe, ok = lesbar. */
export const folders = { logs: 'none', shots: 'none' };
/** Aufraeumen der Positions-Screenshots im Browser: ask = wartet auf die Schreibfreigabe, on, off = abgelehnt. */
export const cleanup = { state: 'ask' };

/* ---------- Speicher im Browser ---------- */
let dbJob;
const db = () => (dbJob ||= new Promise((ok, no) => { const r = indexedDB.open('raidplanner', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('backups'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbJob = null; no(r.error); }; }));
const ask = async (store, mode, fn) => { const t = (await db()).transaction(store, mode), o = t.objectStore(store); return new Promise((ok, no) => { const r = fn(o); let v; r.onsuccess = () => { v = r.result; }; t.oncomplete = () => ok(v); t.onerror = t.onabort = () => no(t.error); }); };
const get = k => ask('kv', 'readonly', o => o.get(k)), put = (k, v) => ask('kv', 'readwrite', o => o.put(v, k));
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };

const names = () => ask('backups', 'readonly', o => o.getAllKeys());
async function backup(reason) { const s = await get('state'); if (s) await ask('backups', 'readwrite', o => o.put(s, `${stamp()}_${reason}.json`)); }
/** Einmal am Tag sichern; nur die automatischen Kopien werden auf 30 begrenzt. */
async function autoBackup() {
  const l = (await names()).filter(n => n.endsWith('_auto.json')).sort(); if (l.some(n => n.startsWith(stamp().slice(0, 8)))) return;
  await backup('auto'); for (const n of l.slice(0, Math.max(0, l.length - 29))) await ask('backups', 'readwrite', o => o.delete(n));
}
const revOf = s => +(/"rev":(\d+)/.exec(s)?.[1] ?? NaN);
async function saveState(text) {
  await autoBackup();
  // Pruefen und Schreiben in einem Vorgang, damit sich zwei offene Tabs nicht ueberschreiben.
  const t = (await db()).transaction('kv', 'readwrite'), o = t.objectStore('kv');
  return new Promise((ok, no) => { let fine = true; const r = o.get('state'); r.onsuccess = () => { if (r.result && !Number.isNaN(revOf(r.result)) && revOf(text) !== revOf(r.result) + 1) fine = false; else o.put(text, 'state'); }; t.oncomplete = () => ok(fine); t.onerror = t.onabort = () => no(t.error); });
}

/* ---------- Ordner ---------- */
const handles = {}; let loaded;
const load = () => (loaded ||= (async () => { for (const k of ['logs', 'shots']) { const h = await get('dir:' + k).catch(() => null); if (h) { handles[k] = h; await check(k); } } })());
const check = async k => (folders[k] = !handles[k] ? 'none' : !handles[k].queryPermission || await handles[k].queryPermission({ mode: 'read' }) === 'granted' ? 'ok' : 'ask');
const child = async (h, ...path) => { try { for (const p of path) h = await h.getDirectoryHandle(p); return h; } catch { return null; } };
const has = async (h, test) => { for await (const [n, x] of h.entries()) if (test(n, x)) return true; return false; };
/** Auch wer den Spielordner statt "Logs" waehlt, kommt ans Ziel. */
async function resolve(kind, h) {
  const tries = kind === 'logs' ? [[], ['Logs'], ['build', 'Logs'], ['EFT', 'Logs']] : [[], ['Screenshots'], ['Escape from Tarkov', 'Screenshots']];
  for (const p of tries) { const x = await child(h, ...p); if (x && (kind === 'logs' ? await has(x, (n, y) => y.kind === 'directory' && n.startsWith('log_')) : x.name === 'Screenshots' || await has(x, n => SHOT.test(n)))) return x; }
  return null;
}
/** Muss direkt aus einem Klick kommen. Liefert '' oder eine Meldung. */
export async function pickFolder(kind) {
  if (!canPick) return 'This browser cannot read folders. Please use Chrome or Edge on your PC.';
  let h; try { h = await window.showDirectoryPicker({ id: 'eft-' + kind, mode: 'read' }); } catch (e) { return e.name === 'AbortError' ? 'No folder was chosen. If the browser refused it, the game is probably installed under “Program Files”, which browsers do not open.' : 'The folder could not be opened.'; }
  return useFolder(kind, h);
}
export async function useFolder(kind, h) {
  const x = await resolve(kind, h); if (!x) return kind === 'logs' ? 'No Tarkov logs in this folder. Choose the “Logs” folder in the game directory.' : 'This is not the screenshot folder. Choose “Documents\\Escape from Tarkov\\Screenshots”.';
  handles[kind] = x; folders[kind] = 'ok'; if (kind === 'logs') { sessions = null; await put('sessions', {}); } else { shots.clear(); await put('gone', []); if ((await get('shotclean'))?.since) await put('shotclean', { since: Date.now() }); } // was dort schon liegt, bleibt
  await put('dir:' + kind, x); navigator.storage?.persist?.(); return '';
}
/** Nach einem Neustart des Browsers die Freigabe erneuern; ebenfalls nur aus einem Klick. */
export async function regrant() { for (const k of ['logs', 'shots']) if (folders[k] === 'ask') { for (const mode of k === 'shots' && rule?.since ? ['readwrite', 'read'] : ['read']) if (folders[k] === 'ask') { try { await handles[k].requestPermission({ mode }); } catch { /* bleibt auf ask */ } await check(k); } } return folders.logs !== 'ask' && folders.shots !== 'ask'; }

/* ---------- Logs ---------- */
let sessions = null, lastLogs = null, checked = false;
const KINDS = [/application_.*\.log$/, /push-notifications_.*\.log$/, /backend_.*\.log$/];
async function readLogs() {
  await load(); if (folders.logs === 'ok') await check('logs');
  // Bis zur erneuten Freigabe gilt der letzte bekannte Stand.
  if (folders.logs !== 'ok') return folders.logs === 'ask' && (lastLogs ||= await get('logs')) || JSON.stringify({ ok: false, dir: '', sessions: 0, events: [], raids: [], prestiges: [], list: [] });
  sessions ||= await get('sessions') || {}; const dirs = []; let dirty = false;
  for await (const [n, h] of handles.logs.entries()) if (h.kind === 'directory' && n.startsWith('log_')) dirs.push([n, h]);
  dirs.sort((a, b) => sessionTime(b[0]) - sessionTime(a[0]));
  for (const [i, [n, h]] of dirs.entries()) {
    // Nur die juengsten Ordner wachsen noch. Beim ersten Lesen alle pruefen: Einer koennte seit dem letzten Besuch weitergewachsen sein.
    if (sessions[n] && i >= 3 && checked) continue;
    try {
      const files = [[], [], []]; for await (const [f, x] of h.entries()) { const k = KINDS.findIndex(r => r.test(f)); if (k >= 0 && x.kind === 'file') files[k].push([f, await x.getFile()]); }
      files.forEach(l => l.sort((a, b) => (a[0] < b[0] ? -1 : 1))); const mark = files.flat().map(x => x[1].size).join(); if (sessions[n]?.mark === mark) continue;
      const [app, push, back] = await Promise.all(files.map(async l => (await Promise.all(l.map(x => x[1].text()))).join('\n') + '\n'));
      sessions[n] = { ...parseLogs(app, push, back), v: n.split('_').pop(), mark }; dirty = true;
    } catch (e) { if (e.name === 'NotAllowedError') { await check('logs'); return readLogs(); } } // Datei gerade gesperrt: naechstes Mal
  }
  checked = true; const list = dirs.map(d => sessions[d[0]]).filter(Boolean).reverse(), by = (k, t) => list.flatMap(s => s[k]).sort((a, b) => a[t] - b[t]);
  const out = JSON.stringify({ ok: true, dir: handles.logs.name, sessions: list.length, mode: list.map(s => s.mode).filter(Boolean).pop() || null, events: list.flatMap((s, i) => s.events.map(e => ({ ...e, s: i }))).sort((a, b) => a.t - b.t), raids: by('raids', 'load'), prestiges: by('prestiges', 't'), list: list.map(s => ({ v: s.v, a: s.account, n: s.events.length })) });
  if (dirty) { await put('sessions', sessions); await put('logs', out); } return lastLogs = out;
}

/* ---------- BTR ---------- */
const btr = { dir: '', at: {}, t: new Set() }, PART = 4 << 20;
/** Abfahrten aus dem output-Log der laufenden Sitzung. Die Datei wird gross, deshalb nur das Neue lesen. */
async function readBtr() {
  await load(); if (folders.logs !== 'ok') return JSON.stringify({ ok: false, t: [] });
  let dir = null; for await (const [n, h] of handles.logs.entries()) if (h.kind === 'directory' && n.startsWith('log_') && (!dir || sessionTime(n) > sessionTime(dir[0]))) dir = [n, h];
  if (dir && dir[0] !== btr.dir) { btr.dir = dir[0]; btr.at = {}; btr.t = new Set(); }
  if (dir) for await (const [n, h] of dir[1].entries()) if (h.kind === 'file' && /output_\d+\.log$/.test(n)) try {
    const f = await h.getFile(); let p = btr.at[n] || 0; if (p > f.size) p = 0;
    // Ein Byte je Zeichen, damit Textstelle und Dateistelle uebereinstimmen.
    while (p < f.size) { const b = await f.slice(p, p + PART).arrayBuffer(), d = departures(new TextDecoder('latin1').decode(b)); d.t.forEach(x => btr.t.add(x)); const full = b.byteLength === PART; p += d.next || (full ? PART : 0); btr.at[n] = p; if (!full) break; }
  } catch { /* gerade gesperrt: naechstes Mal */ }
  return JSON.stringify({ ok: true, t: [...btr.t].sort((a, b) => a - b) });
}

/* ---------- Screenshots ---------- */
const shots = new Map(); // Name -> Eintrag; der Name aendert sich nie
// Aufraeumen: kv "shotclean" ist { since } (erlaubt) oder { off }, "gone" sind die Positionen schon geloeschter Dateien.
// Der Browser loescht endgueltig, ohne Papierkorb. Deshalb erst nach einem Klick und nie, was vor der Erlaubnis entstand.
let rule = null;
const writable = async h => !!h && (!h.queryPermission || await h.queryPermission({ mode: 'readwrite' }) === 'granted');
async function checkClean() { rule = await get('shotclean') || null; cleanup.state = rule?.off ? 'off' : rule?.since && await writable(handles.shots) ? 'on' : 'ask'; }
export const mayClean = (t, since, now) => since > 0 && t >= since && now - t >= 6e4;
/** Einschalten muss direkt aus einem Klick kommen. Liefert, ob der gewuenschte Zustand gilt. */
async function setClean(on) {
  if (!on) await put('shotclean', { off: true });
  else {
    try { await handles.shots?.requestPermission?.({ mode: 'readwrite' }); } catch { /* abgelehnt */ }
    if (!await writable(handles.shots)) return false; await put('shotclean', { since: (await get('shotclean'))?.since || Date.now() });
  }
  await checkClean(); return true;
}
async function readShots() {
  await load(); if (folders.shots === 'ok') await check('shots'); await checkClean(); if (folders.shots !== 'ok') return JSON.stringify({ ok: false, dir: '', shots: [] });
  const list = []; for await (const [n, h] of handles.shots.entries()) if (h.kind === 'file' && SHOT.test(n)) list.push([n, h]);
  list.sort((a, b) => (a[0] < b[0] ? 1 : -1)); const now = list.slice(0, 200);
  let gone = await get('gone') || []; for (const [n, x] of gone) shots.set(n, x);
  for (const [n, h] of now) if (!shots.has(n)) try { shots.set(n, { t: (await h.getFile()).lastModified, v: SHOT.exec(n).slice(1, 9).map(Number) }); } catch { /* wird gerade geschrieben */ }
  const old = cleanup.state === 'on' ? now.filter(([n]) => mayClean(shots.get(n)?.t, rule.since, Date.now())) : [];
  if (old.length) { // erst die Position merken, dann loeschen
    const known = new Map(gone); for (const [n] of old) known.set(n, shots.get(n)); gone = [...known].sort((a, b) => b[1].t - a[1].t).slice(0, 200); await put('gone', gone);
    for (const [n] of old) try { await handles.shots.removeEntry(n); } catch { /* gerade gesperrt: naechstes Mal */ }
  }
  const all = [...new Set([...now, ...gone].map(x => x[0]))].map(n => shots.get(n));
  return JSON.stringify({ ok: true, clean: cleanup.state === 'on', dir: handles.shots.name, shots: all.filter(x => x && x.v.every(Number.isFinite)).sort((a, b) => a.t - b.t).slice(-200) });
}

/* ---------- Spieldaten ---------- */
async function cached(url, force, hours) {
  const box = await caches.open('raidplanner-data').catch(() => null), old = await box?.match(url), at = +(old?.headers.get('x-at') || 0);
  if (old && !force && Date.now() - at < hours * 36e5) return old;
  try {
    // tarkov.dev erlaubt dem Browser 8 Tage Zwischenspeicher; no-cache fragt trotzdem nach, ob es Neueres gibt.
    const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); const b = await r.blob(); if (b.size < 50 || (await b.slice(0, 9).text()) === '{"error":') throw new Error('No usable response');
    await box?.put(url, new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/json', 'x-at': String(Date.now()) } })).catch(() => {}); return new Response(b);
  } catch (e) { if (old) return new Response(old.body, { headers: { 'content-type': old.headers.get('content-type') || 'application/json', 'x-stale': '1' } }); throw e; }
}

const json = (x, status = 200) => new Response(typeof x === 'string' ? x : JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } });
async function inBrowser(url, opt) {
  const [path, query] = url.split('?'), p = decodeURIComponent(path), rest = n => p.slice(n.length), force = /force=1/.test(query || '');
  if (opt?.method === 'POST') {
    if (p === '/api/state') return await saveState(opt.body) ? json({ ok: true }) : json({ error: 'stale' }, 409); const b = JSON.parse(opt.body);
    if (p === '/api/backup') { await backup(String(b).replace(/[^a-z]/g, '')); return json({ ok: true }); }
    if (p === '/api/backup-delete') { await ask('backups', 'readwrite', o => o.delete(b)); return json({ ok: true }); }
    if (p === '/api/shotclean') return json({ ok: await setClean(b === true) });
    return json({}, 404);
  }
  if (p === '/api/state') return json(await get('state') || '{}'); if (p === '/api/logs') return json(await readLogs()); if (p === '/api/btr') return json(await readBtr()); if (p === '/api/pos') return json(await readShots());
  if (p === '/api/backups') { const l = (await names()).sort().reverse(); return json(await Promise.all(l.map(async n => ({ n, b: (await ask('backups', 'readonly', o => o.get(n))).length })))); }
  if (p.startsWith('/api/backup/')) { const s = await ask('backups', 'readonly', o => o.get(rest('/api/backup/'))); return s ? json(s) : json({}, 404); }
  if (p.startsWith('/api/data/')) return cached('https://json.tarkov.dev/' + rest('/api/data/'), force, 24);
  if (p.startsWith('/api/svg/')) return cached('https://assets.tarkov.dev/maps/svg/' + rest('/api/svg/'), force, 24);
  if (p.startsWith('/api/wiki/')) return cached('https://escapefromtarkov.fandom.com/api.php?action=parse&prop=text&redirects=1&format=json&formatversion=2&origin=*&page=' + encodeURIComponent(rest('/api/wiki/')), force, 168);
  if (p.startsWith('/api/player/')) return fetch('https://players.tarkov.dev/' + rest('/api/player/').replace('regular/', 'profile/') + '.json', { cache: 'no-cache' });
  return json({}, 404);
}
export const api = (url, opt) => (WEB ? inBrowser(url, opt) : fetch(url, opt));
