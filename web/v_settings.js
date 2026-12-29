// Einstellungen, Log-Pruefung, Sicherungen, Import, Team.
import * as C from './core.js';
import { S, D, ui, logs, shots, mode, per, edit, pref, mpref, get, post, MODES } from './core.js';
import * as P from './progress.js';
import { MAPS } from './maps.js';
import { viewStops } from './v_profile.js';
import { api, WEB, folders, pickFolder } from './api.js';
import { $, esc, num, keyName, many, day, when, opt, prefBox, toast, download, STATUS } from './ui.js';

const sel = (k, l, o) => `<label>${l}<select data-a="prefs" data-k="${k}">${o.map(([a, b]) => opt(a, b, pref(k))).join('')}</select></label>`;
const range = (k, l, a, b, st) => `<label>${l}<input type="range" data-a="mpref" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${mpref(k) || (k === 'tall' ? 600 : a)}"></label>`;
const key = (k, l) => `<label>${l}<input class="key" data-key="${k}" readonly value="${esc(keyName(pref(k)) || 'off')}" aria-label="${l}: press a shortcut, Delete turns it off"></label>`;

export function view() {
  const md = mode(), sec = (id, t, b) => `<section class="panel" id="set-${id}" data-find="${esc(t)}"><h2>${t}</h2>${b}</section>`;
  return `<div class="setwrap"><nav class="panel setnav" aria-label="Settings"><input type="search" id="setfind" placeholder="Search settings" aria-label="Search settings">${[['charakter', 'Character'], ['anzeige', 'Display'], ['questkarten', 'Quests'], ['karten', 'Maps'], ['logs', 'Log check'], ['live', 'Live position'], ['tasten', 'Shortcuts'], ['team', 'Team'], ['import', 'Import'], ['sicherung', 'Backups'], ['reset', 'Reset'], ['daten', 'Data and help']].map(([k, n]) => `<button data-a="sec" data-s="${k}">${n}</button>`).join('')}</nav><div class="set">
  ${sec('charakter', `Character (${MODES[md]})`, `<p class="small dim">Your level is not in the logs. Your quests imply at least level ${D.inf.level}${D.inf.xp ? ` (${num(D.inf.xp)} XP from quests alone)` : ''}.</p><label>Level <input type="number" min="1" max="100" data-a="level" value="${D.prof.level}"></label><label>Faction <select data-a="faction">${opt('', D.prof.faction && !S.faction ? `Automatic: ${D.prof.faction}` : 'Automatic', S.faction)}${opt('USEC', 'USEC', S.faction)}${opt('BEAR', 'BEAR', S.faction)}</select></label><label>Game edition <select data-a="top" data-k="edition">${Object.entries(P.EDITIONS).map(([k, n]) => opt(k, n, S.edition)).join('')}</select></label><label>Name for image and team <input data-a="top" data-k="name" maxlength="30" value="${esc(S.name)}"></label><p class="acts"><button data-a="tab" data-t="traders">Traders</button><button data-a="tab" data-t="hideout">Hideout</button><button data-a="tab" data-t="profile">Skills and prestige</button><button data-a="wizard">Open setup</button></p>`)}
  ${sec('anzeige', 'Display', `${prefBox('privacy', 'Privacy mode', 'Hides name, account and folders, e.g. while streaming')}${prefBox('gym', 'Gym reminder', 'Orange bar above the map under “Next raid” when you can train in the hideout gym again. The game does not log workouts, so click “I trained” after each one.')}${sel('gymHours', 'Remind me again after a workout', [['12', '12 hours'], ['24', '24 hours'], ['36', '36 hours'], ['48', '48 hours']])}${sel('start', 'Start page', Object.entries(ui.TABS))}${sel('wiki', 'Open wiki links in', [['fandom', 'Fandom'], ['antifandom', 'Antifandom']])}`)}
  ${sec('questkarten', 'Quests', `${prefBox('labels', 'Labels for Kappa, Lightkeeper and faction')}${prefBox('xp', 'Show experience')}${prefBox('rewards', 'Show rewards')}${prefBox('prev', 'Show previous quests')}${prefBox('next', 'Show follow-up quests')}${prefBox('collapsed', 'Show quest cards collapsed')}${prefBox('foldDone', 'Collapse objectives of completed quests')}${prefBox('fail', 'Offer a “Failed” button')}${prefBox('gateTraders', 'Check loyalty levels as a requirement')}<h3>Status tabs</h3><div class="cols">${Object.entries(STATUS).map(([k, n]) => `<label class="row"><input type="checkbox" data-a="stab" data-k="${k}" ${pref('statusTabs').includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</div>`)}
  ${sec('karten', 'Maps', `<h3>Ignore maps</h3><p class="small dim">Ticked maps disappear from the ranking, the preview, the searches and the map lists. Quests that cannot be completed without them are not planned and move to the end of the quest list${D.blocked.size ? ` (currently ${D.blocked.size})` : ''}. A raid you are in is always shown, and items for these quests stay on the keep list.</p><div class="cols">${Object.entries(MAPS).filter(([k]) => D.M.info[k]).map(([k, m]) => `<label class="row"><input type="checkbox" data-a="hide" data-m="${k}" ${S.hidden.includes(k) ? 'checked' : ''}> ${m.name}</label>`).join('')}</div>${viewStops()}${sel('autoMap', 'Show the raid map automatically on every screenshot', [['start', 'Yes'], ['off', 'No']])}<label>Position marker <select data-a="mpref" data-k="meStyle">${opt('arrow', 'Arrow', mpref('meStyle'))}${opt('dot', 'Dot', mpref('meStyle'))}</select></label><label class="row"><input type="checkbox" data-a="mprefc" data-k="ownRing" ${mpref('ownRing') ? 'checked' : ''}><span>Highlight my own quests on the map<span class="small dim block">Thick ring around the number markers of your quests. Quests only teammates have keep the ring in the teammate’s color.</span></span></label>${mpref('ownRing') ? `<label>Highlight color <input type="color" data-a="mpref" data-k="ownColor" value="${mpref('ownColor')}"></label>` : ''}${range('meSize', 'Position marker size', 20, 80, 4)}${range('zoomSpeed', 'Zoom speed', 0.3, 3, 0.1)}${range('panSpeed', 'Pan speed with arrow keys', 0.3, 3, 0.1)}${range('zone', 'Hazard zone opacity', 0.05, 0.6, 0.05)}${range('tall', 'Map height', 360, 3000, 20)}<p class="acts"><button data-a="mapreset">Reset map options</button></p>`)}
  ${sec('logs', 'Log check', logCheck())}
  ${sec('live', 'Live position', `<p class="small dim">${shots.ok ? 'The position comes from the file names of your screenshots. Every screenshot in raid updates it.' : 'No screenshot folder was found.'}</p>${folder('shotdir', shots.dir)}${WEB && folders.shots !== 'ok' ? '' : `<label class="row"><input type="checkbox" data-a="clean" ${shots.clean ? 'checked' : ''}><span>Clean up position screenshots<span class="small dim block">${WEB ? 'Deletes new screenshots with a position one minute after you take them. The browser deletes them for good, not into the Recycle Bin, and asks for your permission first.' : 'On by default. Moves new screenshots with a position to the Recycle Bin after one minute.'} Your position stays on the map. Screenshots from before you turned this on and all other files are left alone.</span></span></label>`}`)}
  ${sec('tasten', 'Shortcuts', `${key('search', 'Open search')}${key('undo', 'Undo last entry')}<p class="small dim">Click a field and press the keys, Delete turns the shortcut off. On the map: arrow keys pan, + and − zoom, 0 shows everything.</p>`)}
  ${sec('team', 'Team', `<p>Live positions and shared planning are on the Team page.</p><p class="acts"><button data-a="tab" data-t="team">Open team page</button></p><h3>Without a live connection</h3><p class="small dim">Everyone saves their team file and sends it to the others. It contains name, level and open quests.</p><p class="acts"><button data-a="teamout">Save my team file</button><label class="btn">Load team file<input type="file" accept=".json" data-a="file" hidden></label></p>${S.team.map((t, i) => `<div class="lrow"><span>${esc(t.name)} <span class="small dim">${MODES[t.mode] || ''}, Level ${num(t.level)}, as of ${when(t.t)}, ${many(t.active.length, 'active quest', 'active quests')}, ${t.active.filter(q => D.st[q]?.s === 'active').length} in common</span></span><button data-a="teamdel" data-i="${i}">Remove</button></div>`).join('')}`)}
  ${sec('import', 'Import', `<h3>From tarkov.dev</h3><p class="small dim">Fetches level, prestige, skills, game edition and achievements from your public profile. This sends your account number to tarkov.dev. It only happens when you click here.${WEB ? ' tarkov.dev does not let websites read profiles directly: the button opens the data in a new tab. Save it there with Ctrl+S and load it below under “From file”.' : ''}</p><label>Account number <input id="aid" inputmode="numeric" type="${pref('privacy') ? 'password' : 'text'}" value="${esc([...logs.list].reverse().find(x => x.a)?.a || '')}"><button data-a="player">Fetch profile</button></label><p id="playermsg" class="small" role="status"></p><h3>From file</h3><p class="small dim">Recognizes backups of this tool, team files, tarkov.dev profiles and TarkovTracker backups.</p><p class="acts"><label class="btn">Choose file<input type="file" accept=".json" data-a="file" hidden></label></p>`)}
  ${sec('sicherung', 'Backups', `<p class="small dim">A copy is made automatically once a day, the last 30 are kept.${WEB ? ' They are stored in this browser only. Clearing the browser data deletes them, so save a file from time to time.' : ''}</p><p class="small dim">The saved file also contains the quests and raids read from your logs. To move to another PC, save it here and load it there under “Import”. Keep it private, it includes your team access.</p><p class="acts"><button data-a="bknow">Back up now</button><button data-a="export">Save as file</button></p><div id="backups"><p class="dim small">Loading …</p></div>`)}
  ${sec('reset', 'Reset', `<p class="small dim">A backup is made first. Quests from the logs will reappear afterwards.</p><p class="acts"><button data-a="wipe" data-w="mode">Delete entries for ${MODES[md]}</button><button data-a="wipe" data-w="prefs">Reset display</button><button data-a="wipe" data-w="all">Delete everything</button></p>`)}
  ${sec('daten', 'Data and help', `<label>Game data language <select data-a="lang">${[['en', 'English'], ['de', 'German'], ['cs', 'Czech'], ['es', 'Spanish'], ['fr', 'French'], ['hu', 'Hungarian'], ['it', 'Italian'], ['ja', 'Japanese'], ['ko', 'Korean'], ['pl', 'Polish'], ['pt', 'Portuguese'], ['ro', 'Romanian'], ['ru', 'Russian'], ['sk', 'Slovak'], ['tr', 'Turkish'], ['zh', 'Chinese']].map(([k, n]) => opt(k, n, S.lang)).join('')}</select></label><p class="acts"><button data-a="refresh">Reload game data</button><button data-a="diag">Save diagnostics file</button></p><p class="small dim">Game data and maps: tarkov.dev, otherwise refreshed every 24 hours. Guides and story: Escape from Tarkov Wiki (CC BY-SA). Map drawings: Shebuka and tarkov.dev. Not an official Battlestate Games product.</p>`)}
  </div></div>`;
}
const folder = (id, dir) => (WEB ? `<div class="lrow"><span>Folder: <b>${esc(dir) || 'not chosen'}</b><span class="small dim block">${id === 'logdir' ? 'Choose “Logs” in the game directory, usually C:\\Battlestate Games\\EFT\\Logs' : 'Choose Documents\\Escape from Tarkov\\Screenshots'}. ${id === 'shotdir' && shots.clean ? 'Nothing is uploaded.' : 'The site can only read it, and nothing is uploaded.'}</span></span><button data-a="fpick" data-k="${id === 'logdir' ? 'logs' : 'shots'}">Choose folder</button></div>` : '') || `<label>Folder <input class="path" id="${id}" type="${pref('privacy') ? 'password' : 'text'}" value="${esc(dir)}"><button data-a="${id}">Apply</button></label><p id="${id}msg" class="small" role="status"></p>`;

/** Handeingaben, denen ein Log-Ereignis dieses Durchlaufs widerspricht. */
export function conflicts() {
  const last = {}, want = { started: 'active', done: 'done', failed: 'failed' }; for (const e of D.ev) if (e.t >= D.run && D.M.quests[e.q]) last[e.q] = e;
  return Object.entries(per('manual')).filter(([q, m]) => last[q] && m.t > last[q].t && m.s !== want[last[q].k] && D.base[q]?.src === 'manual').map(([q, m]) => ({ q, m: m.s, l: want[last[q].k], t: last[q].t }));
}
function logCheck() {
  const src = {}; for (const q in D.st) src[D.st[q].src] = (src[D.st[q].src] || 0) + 1;
  const vs = {}; for (const s of logs.list) { const v = vs[s.v] ||= { n: 0, e: 0 }; v.n++; v.e += s.n; } const ac = [...new Set(logs.list.map(s => s.a).filter(Boolean))], cf = conflicts(), hide = pref('privacy');
  return `<p>${logs.ok ? `${many(logs.sessions, 'session', 'sessions')}, ${many(D.raids.length, 'raid', 'raids')}. ${num(src.log)} quests from logs, ${num(src.inferred)} inferred from them, ${num(src.manual)} set by you.` : 'No log folder was found.'}</p>${logs.past && (logs.past.events || logs.past.raids) ? `<p class="small">Includes ${many(logs.past.events, 'quest event', 'quest events')} and ${many(logs.past.raids, 'raid', 'raids')} from your imported backup.</p>` : ''}${folder('logdir', logs.dir)}
  <p class="acts"><button data-a="sync">Check now</button><button data-a="logpause">${S.logPause ? 'Resume automatic sync' : 'Pause automatic sync'}</button></p>${S.logPause ? `<p class="small">Paused since ${when(S.logPause)}. Newer events only count once you resume.</p>` : ''}
  ${D.run ? `<p class="small">Counting from ${new Date(D.run).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} (${{ prestige: 'prestige', reset: 'reset detected', manual: 'your date' }[D.runs[D.runs.length - 1].why] || 'start'}).</p>` : ''}
  ${D.unknown ? `<p class="small">${many(D.unknown, 'task is', 'tasks are')} in the log but not in the database, mostly daily and weekly ones. They do not count.</p>` : ''}
  <h3>Contradictions</h3>${cf.length ? cf.map(c => `<div class="lrow"><span>${esc(D.M.quests[c.q].name)}<span class="small dim block">Log: ${STATUS[c.l]} on ${when(c.t)}, by you: ${{ open: 'Reset', avail: 'Available' }[c.m] || STATUS[c.m]}</span></span><button data-a="uselog" data-q="${c.q}">Use log</button></div>`).join('') : '<p class="small dim">None. Your entries match the logs.</p>'}
  <h3>Game versions</h3>${Object.entries(vs).map(([v, x]) => `<label class="row"><input type="checkbox" data-a="ver" data-v="${esc(v)}" ${S.logSkip.includes(v) ? '' : 'checked'}> ${esc(v)} <span class="small dim">${many(x.n, 'session', 'sessions')}, ${many(x.e, 'event', 'events')}</span></label>`).join('')}
  ${ac.length > 1 ? `<label>Account <select data-a="top" data-k="logAccount">${opt('', 'All', S.logAccount)}${ac.map((a, i) => opt(a, hide ? `Account ${i + 1}` : a, S.logAccount)).join('')}</select></label>` : ''}
  <label>Only count progress from this day <input type="date" data-a="since" value="${S.since[mode()] ? new Date(S.since[mode()] - new Date(S.since[mode()]).getTimezoneOffset() * 60000).toISOString().slice(0, 10) : ''}"></label>`;
}

export function mount() {
  const f = $('#setfind'); f.value = ui.setFind || '';
  const go = () => { ui.setFind = f.value; const s = f.value.trim().toLowerCase(); document.querySelectorAll('.set > section').forEach(x => { const hit = !s || x.textContent.toLowerCase().includes(s); x.hidden = !hit; }); }; f.oninput = go; go();
  if (ui.section) { document.getElementById('set-' + ui.section)?.scrollIntoView(); ui.section = null; }
  api('/api/backups').then(r => r.json()).then(l => { const N = { auto: 'automatic', manual: 'by you', reset: 'before reset', restore: 'before restore', import: 'before import' }, e = $('#backups'); if (e) e.innerHTML = l.map(b => { const m = b.n.match(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)\d\d_(\w+)/); return `<div class="lrow"><span>${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]} <span class="small dim">${N[m[6]] || m[6]}, ${num(Math.ceil(b.b / 1024))} KB</span></span><span class="acts"><button data-a="bkload" data-n="${b.n}">Restore</button><button data-a="bkdel" data-n="${b.n}">Delete</button></span></div>`; }).join('') || '<p class="dim small">No backup yet.</p>'; }).catch(() => {});
}

/* ---------- Dateien ---------- */
const backup = async r => { const x = await post('/api/backup', r).catch(() => null); if (!x?.ok) throw new Error('Backup failed, nothing was changed.'); };
/** keepTeam: Eine Sicherung bringt den Fortschritt zurueck, beendet aber nicht das laufende Team. */
async function restore(j, keepTeam = true) {
  // Aeltere Dateien enthalten keine Logs; dann bleiben die schon mitgebrachten.
  j = { ...j, past: j.past?.events ? P.packLogs(j.past) : keepTeam && j.past === undefined ? S.past : {} };
  const rev = S.rev, room = S.room, name = S.name, old = JSON.stringify(S); C.replaceState(j); if (keepTeam && room.code) { S.room = room; S.name = name; } S.rev = rev; await C.save(true);
  if (C.flags.saveFailed) { C.replaceState(JSON.parse(old)); throw new Error('Saving failed, nothing was changed.'); } location.reload();
}
export async function readFile(file, r) {
  try {
    if (file.size > 5e6) throw new Error('The file is too large.');
    let j; try { j = JSON.parse(await file.text()); } catch { throw new Error('This is not a valid JSON file.'); }
    if (j?.kind === 'raidplaner-team') {
      const t = { name: String(j.name || 'Teammate').slice(0, 30), mode: MODES[j.mode] ? j.mode : 'regular', level: +j.level || 1, t: +j.t || Date.now(), active: (Array.isArray(j.active) ? j.active : []).filter(x => D.M.quests[x]), prog: Object.fromEntries(Object.entries(j.prog || {}).filter(([k, v]) => /^\w+$/.test(k) && Number.isFinite(v))) };
      S.team = [...S.team.filter(x => x.name !== t.name || x.mode !== t.mode), t]; toast(`${t.name} added to the team`); return r('save');
    }
    if (j && j.goal && j.manual && j.prog) { if (!confirm('Load backup? Your current progress is backed up first and then replaced.')) return; await backup('import'); return await restore(j); }
    if (j?.pmcStats || j?.info?.experience !== undefined) { await loadItems(); return applyPlayer(j, r) || (() => { throw new Error('This profile cannot be read.'); })(); }
    const t = P.parseTrackerBackup(j, D.M), n = t?.[mode()]; if (!n) throw new Error(t ? `The file contains no progress for ${MODES[mode()]}.` : 'This file is not recognized.');
    if (!confirm(`Import the TarkovTracker backup for ${MODES[mode()]}? ${many(Object.keys(n.manual).length, 'quest', 'quests')}, ${many(Object.keys(n.hide).length, 'hideout station', 'hideout stations')}, level ${n.level}. Newer log events take priority.`)) return;
    await backup('import'); const cap = {}; for (const q of Object.values(D.M.quests)) for (const o of q.objectives) if (n.prog[o.id]) cap[o.id] = Math.min(o.count, n.prog[o.id]);
    const all = (k, o) => Object.entries(o).map(([i, x]) => [k, i, x]);
    // Zeitpunkte vor dem laufenden Durchlauf wuerden ignoriert; der Import gilt ab jetzt nur, wo das Log nichts weiss.
    const seen = new Set(D.ev.filter(e => e.t >= D.run).map(e => e.q)), man = Object.fromEntries(Object.entries(n.manual).filter(([q]) => !seen.has(q)).map(([q, m]) => [q, { ...m, t: Math.max(m.t, D.run + 1) }]));
    edit('TarkovTracker backup imported', [...all('manual', man), ...all('prog', cap), ...all('hide', n.hide), ...all('parts', n.parts), ['level', null, Math.max(n.level, D.prof.level)]], false);
    if (n.faction && !S.faction) S.faction = n.faction.toUpperCase() === 'BEAR' ? 'BEAR' : 'USEC'; toast('Backup imported', true); r('calc');
  } catch (e) { toast(e.message); }
}

/** tarkov.dev-Profil uebernehmen. Liefert den Text fuer die Meldung oder '' wenn es kein Profil ist. */
function applyPlayer(j, r) {
  const p = P.parsePlayer(j, D.M.levels); if (!p) return ''; let text = `Imported: level ${p.level}, prestige ${p.prestige}`;
  if (p.updated && p.updated < D.run) { text = `The tarkov.dev profile is from ${day(p.updated)}, which is older than your current run. Nothing was imported.`; toast(text); return text; }
  edit('Profile imported from tarkov.dev', [['level', null, p.level], ...Object.entries(p.skills).map(([k, v]) => ['skills', k, v]), ...Object.entries(p.ach).map(([k, v]) => ['ach', k, v])], false);
  S.prestige[mode()] = { v: p.prestige, t: p.updated || Date.now() }; S.edition = p.edition; if (!S.faction) S.faction = p.faction; toast(text, true); r('calc'); return text;
}
const dirAct = (id, api, msg, poll) => async (d, e, r) => { const x = await post(api, $('#' + id).value).catch(() => null); if (!x?.ok) { $(`#${id}msg`).textContent = msg; return; } await poll(true); r('calc'); };
const setClean = async (on, r) => {
  const x = await post('/api/shotclean', on).catch(() => null); await C.pollShots(true); r();
  toast(!x?.ok ? on && WEB ? 'The browser did not allow changes to the folder, so nothing is cleaned up.' : 'The setting could not be saved.' : on ? 'Cleanup is on' : 'Cleanup is off. You can turn it on in the settings.');
};
export const act = {
  cleanon: (d, e, r) => setClean(true, r), cleanoff: (d, e, r) => setClean(false, r),
  fpick: async (d, e, r) => { const m = await pickFolder(d.k); if (m) return toast(m); await C.pollLogs(true); await C.pollShots(true); toast(d.k === 'logs' ? `${many(logs.sessions, 'session', 'sessions')} read` : 'Screenshot folder connected'); await C.openModel(); r(); },
  sec: d => { $('#setfind').value = ''; $('#setfind').oninput(); document.getElementById('set-' + d.s).scrollIntoView({ block: 'start' }); },
  logdir: dirAct('logdir', '/api/logdir', 'This folder does not exist. Enter the “Logs” folder in the Tarkov directory.', C.pollLogs), shotdir: dirAct('shotdir', '/api/shotdir', 'This folder does not exist. The usual one is “Documents\\Escape from Tarkov\\Screenshots”.', C.pollShots),
  sync: async (d, e, r) => { const a = D.ev.length; await C.pollLogs(true); r('calc'); const n = D.ev.length - a; toast(n > 0 ? `${many(n, 'new event', 'new events')} found` : 'Checked, nothing new in the logs'); },
  logpause: (d, e, r) => { S.logPause = S.logPause ? 0 : Date.now(); r('calc'); }, uselog: (d, e, r) => { edit(`Log used: ${D.M.quests[d.q].name}`, [['manual', d.q, undefined]], false); toast('Log used', true); r('calc'); },
  unignore: (d, e, r) => { S.hidden = S.hidden.filter(k => k !== d.m); toast(`${MAPS[d.m]?.name || d.m} is no longer ignored`); r('calc'); },
  mapreset: (d, e, r) => { S.map = {}; r('save'); }, teamdel: (d, e, r) => { S.team.splice(+d.i, 1); r('save'); },
  teamout: () => { const active = Object.keys(D.st).filter(q => D.st[q].s === 'active'), ids = new Set(active.flatMap(q => D.M.quests[q].objectives.map(o => o.id))); download('raidplanner-team.json', JSON.stringify({ kind: 'raidplaner-team', name: S.name || 'Teammate', mode: mode(), level: D.prof.level, t: Date.now(), active, prog: Object.fromEntries(Object.entries(D.prog).filter(([k]) => ids.has(k))) })); },
  bknow: async (d, e, r) => { try { await C.save(true); if (C.flags.saveFailed) throw new Error('Saving failed, no backup was made.'); await backup('manual'); toast('Backed up'); r(); } catch (x) { toast(x.message); } }, export: () => { const past = P.packLogs(logs), n = past.events.length; download(`raidplanner-${P.dayKey(Date.now())}.json`, JSON.stringify({ ...S, past })); toast(n ? `Saved with ${many(n, 'quest event', 'quest events')} and ${many(past.raids.length, 'raid', 'raids')} from your logs` : 'Saved. No logs were found, so the file only contains your own entries.'); },
  bkload: async d => { if (!confirm('Restore this backup? Your current progress is backed up first.')) return; try { const j = await get('/api/backup/' + d.n); await backup('restore'); await restore(j); } catch (x) { toast(x.message); } },
  bkdel: async (d, e, r) => { if (confirm('Permanently delete this backup?')) { await post('/api/backup-delete', d.n); r(); } },
  wipe: async (d, e, r) => {
    if (!confirm({ mode: `Delete all entries for ${MODES[mode()]}? A backup is made first.`, prefs: 'Reset display, map options and filters?', all: 'Really delete everything, including archive and team? A backup is made first.' }[d.w])) return;
    try { await backup('reset'); } catch (x) { return toast(x.message); }
    if (d.w === 'all') return restore({ setup: true }, false).catch(x => toast(x.message)); if (d.w === 'prefs') Object.assign(S, { prefs: {}, map: {}, view: {}, presets: [] }); else for (const k of [...C.RUNKEYS, 'next', 'without', 'gym', 'level', 'pins', 'hiddenQ', 'ach', 'since', 'prestige', 'prestigeAt', 'archive', 'journal']) delete S[k][mode()];
    toast('Reset done'); r('calc');
  },
  player: async (d, e, r) => {
    const id = $('#aid').value.trim(), msg = $('#playermsg'); if (!/^\d{1,12}$/.test(id)) { msg.textContent = 'The account number consists of digits only.'; return; }
    if (WEB) { window.open(`https://players.tarkov.dev/${mode() === 'regular' ? 'profile' : mode()}/${id}.json`, '_blank', 'noopener'); return; }
    msg.textContent = 'Loading …'; e.disabled = true;
    try {
      await C.loadItems(); const text = applyPlayer(await get(`/api/player/${mode()}/${id}`, true), r); if (!text) throw 0; msg.textContent = text; e.disabled = false;
    } catch { msg.textContent = 'No public profile found. tarkov.dev only knows accounts that have been viewed there before.'; e.disabled = false; }
  },
  diag: () => { const n = {}; for (const x of Object.values(D.st)) n[x.s] = (n[x.s] || 0) + 1; download('raidplanner-diagnostics.json', JSON.stringify({ time: new Date().toISOString(), mode: mode(), logs: { ok: logs.ok, sessions: logs.sessions, events: logs.events.length, raids: logs.raids.length, versions: [...new Set(logs.list.map(x => x.v))] }, positions: shots.ok, quests: n, unknown: D.unknown, runs: D.runs, prestige: D.prestige, settings: S.prefs, browser: navigator.userAgent }, null, 1)); },
};
export const chg = {
  prefs: (d, e, r) => { S.prefs[d.k] = e.value; r('save'); }, pref: (d, e, r) => { S.prefs[d.k] = e.checked; r('calc'); },
  stab: (d, e, r) => { S.prefs.statusTabs = Object.keys(STATUS).filter(k => (k === d.k ? e.checked : pref('statusTabs').includes(k))); r('save'); }, top: (d, e, r) => { S[d.k] = d.k === 'edition' ? +e.value : e.value.trim(); r('calc'); },
  level: (d, e, r) => { const v = Math.max(1, Math.min(100, +e.value || 1)); edit(`Level ${v}`, [['level', null, v]], false); r('calc'); }, faction: (d, e, r) => { S.faction = e.value; r('calc'); },
  hide: (d, e, r) => { S.hidden = S.hidden.filter(k => k !== d.m); if (e.checked) S.hidden.push(d.m); r('calc'); }, ver: (d, e, r) => { S.logSkip = S.logSkip.filter(v => v !== d.v); if (!e.checked) S.logSkip.push(d.v); r('calc'); },
  since: (d, e, r) => { const t = e.value ? new Date(e.value + 'T00:00').getTime() : 0; if (t > (S.run[mode()] || 0) + 36e5 && !confirm('Earlier events will no longer count and your entries move to the archive. Continue?')) return r(); if (t) S.since[mode()] = t; else delete S.since[mode()]; r('calc'); },
  clean: (d, e, r) => setClean(e.checked, r), file: (d, e, r) => { if (e.files[0]) readFile(e.files[0], r); e.value = ''; },
};
