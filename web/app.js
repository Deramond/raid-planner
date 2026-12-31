// Ablauf: Navigation, Zeichnen, Ereignisse, Suche, Abfrage der Logs.
import * as C from './core.js';
import { S, D, ui, logs, mode, per, pref, edit, story, MODES } from './core.js';
import * as Raid from './v_raid.js';
import * as Quests from './v_quests.js';
import * as World from './v_world.js';
import * as Items from './v_items.js';
import * as Profile from './v_profile.js';
import * as Data from './v_data.js';
import * as Home from './v_home.js';
import * as Settings from './v_settings.js';
import * as TeamView from './v_team.js';
import * as Crafts from './v_crafts.js';
import * as Bag from './v_bag.js';
import * as Team from './team.js';
import { MAPS } from './maps.js';
import { WEB, canPick, folders, cleanup, regrant } from './api.js';
import { gameClock } from './progress.js';
import { $, esc, num, keyName, opt, openWiki, toast, ago, traderName, STATUS } from './ui.js';

const TABS = ui.TABS = { home: 'Overview', raid: 'Next raid', team: 'Team', quests: 'Quests', story: 'Story', items: 'Items', hideout: 'Hideout', crafts: 'Crafts', bag: 'Backpack', traders: 'Traders', profile: 'Profile', data: 'Reference', settings: 'Settings' };
const VIEWS = { home: Home.view, raid: Raid.view, team: TeamView.view, quests: Quests.view, story: World.viewStory, items: Items.view, hideout: World.viewHideout, crafts: Crafts.view, bag: Bag.view, traders: World.viewTraders, profile: Profile.view, data: Data.view, settings: Settings.view };


/* ---------- Zeichnen ---------- */
/** Web-Ausgabe: fehlende Ordner anbieten. */
function notice() {
  const pick = (k, t) => (folders[k] === 'none' ? `<button data-a="fpick" data-k="${k}">${t}</button>` : ''), none = folders.logs === 'none' || folders.shots === 'none';
  return !WEB ? '' : folders.logs === 'ask' || folders.shots === 'ask' ? '<p>The browser needs your permission again to read your Tarkov folders. Choose “Allow on every visit” to skip this next time.</p><button class="go" data-a="fgrant">Reconnect folders</button>'
    : folders.shots === 'ok' && cleanup.state === 'ask' ? '<p>Keep your screenshot folder tidy: the planner can delete new position screenshots one minute after you take them. Your position stays on the map. The browser deletes them for good, not into the Recycle Bin. Older screenshots and other files are never touched.</p><button class="go" data-a="cleanon">Allow cleanup</button><button data-a="cleanoff">No thanks</button>'
    : !none || S.prefs.noFolders ? '' : !canPick ? '<p>This browser cannot read your Tarkov folders. Use Chrome or Edge on your PC for automatic quests and your live position. Everything else also works here.</p><button data-a="fskip">OK</button>'
      : `<p>Connect your Tarkov folders so that quests and your position update automatically. Usually C:\\Battlestate Games\\EFT\\Logs and Documents\\Escape from Tarkov\\Screenshots. The site can only read them.</p>${pick('logs', 'Choose Logs folder')}${pick('shots', 'Choose Screenshots folder')}<button data-a="fskip">Not now</button>`;
}
function status() {
  const n = notice(); if ($('#notice').dataset.h !== n) { $('#notice').dataset.h = n; $('#notice').innerHTML = n; }
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, n]) => `<button data-a="tab" data-t="${k}" class="${k === ui.tab ? 'on' : ''}" ${k === ui.tab ? 'aria-current="page"' : ''}>${n}</button>`).join('');
  if (!D?.st) return;
  const live = D.live ? `In raid: ${esc(MAPS[D.live.key]?.name || D.live.p)}` : logs.ok ? (S.logPause ? 'Logs paused' : 'Logs') : logs.past ? 'Imported logs only' : 'No logs found';
  $('#status').innerHTML = `${C.flags.saveFailed ? '<span class="tag bad">Saving failed</span>' : ''}<span class="live ${logs.ok && !S.logPause ? '' : 'off'}">${live}</span><span class="nowrap" title="${(S.level[mode()] || 0) < D.inf.level ? 'Lowest level your quests imply. Enter the real one in the settings.' : 'Level'}">Level ${D.prof.level}${(S.level[mode()] || 0) < D.inf.level ? '+' : ''}${D.prestige.v ? ` · P${D.prestige.v}` : ''}</span>${S.room.code ? `<button data-a="tab" data-t="team" class="teamst ${C.squad.up ? '' : 'off'}" title="${C.squad.up ? 'Team connected' : 'Team connection is being established'}">Team ${C.squad.list.filter(m => m.on).length + 1}</button>` : ''}<button data-a="search">Search${pref('search') ? ` <kbd>${esc(keyName(pref('search')))}</kbd>` : ''}</button>
    <select data-a="mode" aria-label="Game mode">${opt('', `Auto (${MODES[logs.mode || 'regular']})`, S.mode || '')}${Object.entries(MODES).map(([k, n]) => opt(k, n, S.mode || '')).join('')}</select>`;
}
function render() {
  if (!D?.st) return;
  status();
  const f = document.activeElement, a = f?.dataset?.a, keep = a && $('#view').contains(f) ? { a, id: f.id, k: { ...f.dataset }, s: f.type === 'search' ? [f.selectionStart, f.selectionEnd] : null } : null;
  const y = scrollY, open = {}; for (const d of document.querySelectorAll('#view details[data-key]')) open[d.dataset.key] = d.open;
  const side = $('#view .side'), at = side && [side.dataset.m, side.scrollTop];
  Quests.before(); $('#view').innerHTML = VIEWS[ui.tab]();
  document.querySelectorAll('#view details[data-key]').forEach(d => { if (d.dataset.key in open) d.open = open[d.dataset.key]; });
  // Das Quest-Menue scrollt fuer sich; auf derselben Karte bleibt es stehen.
  const now = $('#view .side'); if (at && now?.dataset.m === at[0]) now.scrollTop = at[1];
  if (ui.tab === 'raid') Raid.mount(); if (ui.tab === 'quests') Quests.mount(); if (ui.tab === 'settings') Settings.mount();
  if (keep) { const e = [...document.querySelectorAll(`#view [data-a="${keep.a}"]`)].find(x => Object.keys(keep.k).every(k => x.dataset[k] === keep.k[k])); if (e) { e.focus({ preventScroll: true }); if (keep.s) e.setSelectionRange(...keep.s); } }
  if (ui.scroll) { document.getElementById(ui.scroll)?.scrollIntoView({ block: 'center' }); ui.scroll = null; } else if (!ui.jump) scrollTo(0, y); ui.jump = false;
}
ui.redraw = render;
/** Eine Eingabe im Feld nicht unterbrechen, wenn im Hintergrund neue Daten kommen. */
const typing = () => { const f = document.activeElement; return $('#view').contains(f) && /^(INPUT|SELECT)$/.test(f.tagName) && f.type !== 'checkbox'; };

function go(tab, arg) { if (!TABS[tab]) return; ui.tab = tab; if (tab === 'story' && !story.list) C.loadStory().finally(render); const h = '#' + tab + (arg ? '/' + arg : ''); if (location.hash !== h) history.pushState(null, '', h); render(); if (!arg && !ui.scroll) scrollTo(0, 0); }
function fromHash() { const [t, a] = location.hash.slice(1).split('/'); if (t === 'team' && a) { try { ui.invite = decodeURIComponent(a); } catch { /* kaputter Link */ } } if (t === 'quests' && D.M.quests[a]) Quests.show(a); if (TABS[t]) { ui.tab = t; return true; } }
/** Wird an alle Aktionen gereicht: neu zeichnen, speichern, neu berechnen oder Seite wechseln. */
const r = (what, arg) => { if (what === 'tab') { C.save(); return go(arg); } if (what === 'calc') C.compute(); if (what) C.save(); render(); };

async function reload(force) {
  try { await C.openModel(force); render(); setTimeout(background, 800); }
  catch (e) { $('#view').innerHTML = `<p class="empty">${esc(e.message)}. Check your internet connection. <button data-a="retry">Try again</button></p>`; }
}
/** Nach dem ersten Bild: Story und grosse Gegenstandsliste (fuer das Level aus Erfahrung). */
async function background() {
  const M = D.M, lv = D.prof.level; C.loadStory().then(() => { if (['raid', 'home', 'story', 'settings'].includes(ui.tab) && !typing()) render(); }, () => {});
  try { await C.loadItems(); if (D.M === M) { C.compute(); if (D.prof.level !== lv && !typing()) render(); } } catch { /* erneuter Versuch beim Oeffnen der Seite */ }
}
async function poll() {
  const x = await C.pollLogs(); if (!x || !D?.st) return;
  if (x === 'mode') return reload(); if (x === 'lost') return status();
  const was = D.live?.start; C.compute(); if (D.live?.start !== was) ui.map = ui.pop = null; // neuer Raid: dessen Karte zeigen
  if (typing() || $('#find').open) status(); else render();
}
/** Neuer Screenshot im Raid: Karte aus dem Log uebernehmen und anzeigen, auch wenn gerade eine andere offen ist. */
async function pollShots() {
  if (!(await C.pollShots()) || !D?.st) return; const t = D.me?.t; await C.pollLogs(); C.compute();
  if (!D.me || D.me.t === t) return;
  if (pref('autoMap') !== 'off') { if (ui.map && ui.map !== D.live.key) ui.pop = null; ui.map = null; if (ui.tab !== 'raid' && !typing() && !document.querySelector('dialog[open]')) return go('raid'); }
  if (ui.tab === 'raid' && !typing()) render();
}

/** Neues von den Mitspielern: 'calc' = Quests oder Raid geaendert, 'draw' = nur Position. */
Team.onTeam(what => {
  if (!D?.st) return; if (what === 'calc') C.compute();
  if (['raid', 'team'].includes(ui.tab) && !typing() && !document.querySelector('dialog[open]')) render(); else status();
});

/* ---------- Suche ---------- */
let hits = [], pick = 0;
function search() { const d = $('#find'); d.innerHTML = '<input type="search" id="findq" placeholder="Quest, item, map, station, page …" aria-label="Search everywhere"><div id="findr" role="listbox"></div>'; d.showModal(); hits = []; $('#findq').oninput = find; C.loadItems().then(find, () => {}); find(); }
function find() {
  const s = $('#findq')?.value.trim().toLowerCase(); if (s === undefined) return; hits = []; pick = 0;
  if (s) {
    const m = (n, sub, fn) => hits.push({ n, sub, fn }), has = n => n.toLowerCase().includes(s);
    for (const [k, n] of Object.entries(TABS)) if (has(n)) m(n, 'Page', () => go(k));
    for (const [k, x] of Object.entries(MAPS)) if (D.keys.includes(k) && has(x.name)) m(x.name, 'Map', () => { ui.map = k; go('raid'); });
    const l = []; for (const q of Object.values(D.M.quests)) if (D.st[q.id].s !== 'hidden' && has(q.name)) l.push([q.name.toLowerCase().startsWith(s) ? 0 : 1, q]); l.sort((a, b) => a[0] - b[0]);
    for (const [, q] of l.slice(0, 8)) m(q.name, `Quest from ${traderName(q.trader)}, ${STATUS[D.st[q.id].s]}`, () => { Quests.show(q.id); go('quests', q.id); });
    for (const x of D.M.hideout) if (has(x.name)) m(x.name, `Hideout, level ${D.hideout[x.id].level}`, () => ACT.gostation({ id: x.id }));
    for (const x of Object.values(D.M.trader)) if (has(x.name)) m(x.name, 'Trader', () => ACT.tquests({ v: x.id }));
    for (const c of story.list || []) if (has(c.name)) m(c.name, 'Story chapter', () => go('story'));
    for (const i of s.length > 1 ? Items.searchItems(s, 10) : []) m(i.name, Items.verdict(i.id).text, () => Items.act.look({ i: i.id }, null, r));
  }
  $('#findr').innerHTML = hits.slice(0, 24).map((h, i) => `<button role="option" aria-selected="${i === pick}" class="${i === pick ? 'on' : ''}" data-hit="${i}"><span>${esc(h.n)}</span><span class="small dim">${esc(h.sub)}</span></button>`).join('') || (s ? `<p class="dim">Nothing found.${D.M.items ? '' : ' Items are still loading.'}</p>` : '<p class="dim">For items it also shows whether you should keep them.</p>');
}
const choose = i => { const h = hits[i]; if (h) { $('#find').close(); h.fn(); } };
$('#find').addEventListener('keydown', e => { const n = Math.min(24, hits.length); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick = (pick + (e.key === 'ArrowDown' ? 1 : n - 1)) % (n || 1); document.querySelectorAll('[data-hit]').forEach((b, i) => { b.classList.toggle('on', i === pick); b.setAttribute('aria-selected', i === pick); if (i === pick) b.scrollIntoView({ block: 'nearest' }); }); } else if (e.key === 'Enter') { e.preventDefault(); choose(pick); } });
$('#find').addEventListener('click', e => { const b = e.target.closest('[data-hit]'); if (b) choose(+b.dataset.hit); else if (e.target.id === 'find') $('#find').close(); });

/* ---------- Einrichtung ---------- */
function wizard() {
  const d = $('#wizard'); S.setup = true; C.save();
  d.innerHTML = `<h2>Setup</h2><p>${logs.ok ? `Logs found, ${num(D.raids.length)} raids read. Your quests are known from them.` : 'No logs found. Set the folder under “Log check” in the settings.'}</p><p class="small dim">These three details are not in the logs:</p><div class="set"><label>Level <input type="number" min="1" max="100" data-a="level" value="${D.prof.level}"></label><label>Game edition <select data-a="top" data-k="edition">${Object.entries({ 1: 'Standard', 2: 'Left Behind', 3: 'Prepare for Escape', 4: 'Edge of Darkness', 5: 'The Unheard' }).map(([k, n]) => opt(k, n, S.edition)).join('')}</select></label><label>Faction <select data-a="faction">${opt('', D.prof.faction ? `Automatic: ${D.prof.faction}` : 'Automatic', S.faction)}${opt('USEC', 'USEC', S.faction)}${opt('BEAR', 'BEAR', S.faction)}</select></label></div><p class="acts"><button class="go" data-a="wizclose" data-t="raid">Done</button><button data-a="wizclose" data-t="hideout">Continue to hideout</button></p>`; if (!d.open) d.showModal();
}

/* ---------- Ereignisse ---------- */
const doUndo = () => { const l = C.undo(); if (l === null) return toast('Nothing to undo'); toast('Undone: ' + l); r('calc'); };
const setCount = (id, v) => { const { q, o } = C.findObj(id), n = Math.max(0, Math.min(o.count, v)); edit(`${q.name}: ${o.count > 1 ? `${num(n)} of ${num(o.count)}` : n ? 'objective done' : 'objective reopened'}`, [['prog', id, n || undefined]], n >= o.count); if (n >= o.count) toast(`Done: ${o.text}`, true); r('calc'); };
const ACT = {
  ...Home.act, ...Raid.act, ...Quests.act, ...World.act, ...Items.act, ...Profile.act, ...Data.act, ...Settings.act, ...TeamView.act, ...Crafts.act, ...Bag.act,
  tab: d => { if (d.s) { ui.section = d.s; ui.jump = true; } go(d.t); }, goto: d => { Quests.show(d.q); go('quests', d.q); }, tquests: d => { Object.assign(Quests.q(), { trader: d.v, view: 'list', filter: 'all', search: '' }); C.save(); go('quests'); }, gostation: d => { Object.assign(S.view.hide ??= {}, { f: 'all', tab: 'list' }); ui.scroll = 's-' + d.id; go('hideout'); },
  pin: d => { const p = per('pins', []), i = p.indexOf(d.q); i < 0 ? p.push(d.q) : p.splice(i, 1); r('calc'); }, undo: doUndo, search, wizard, wizclose: d => { $('#wizard').close(); go(d.t); },
  set: d => { const q = D.M.quests[d.q]; edit(`${q.name}: ${{ open: 'reset', avail: 'available in game' }[d.s] || STATUS[d.s]}`, [['manual', d.q, { s: d.s, t: Date.now() }]], d.s === 'done'); toast(`${q.name}: ${{ open: 'reset', avail: 'available' }[d.s] || STATUS[d.s]}`, true); r('calc'); },
  fskip: () => { S.prefs.noFolders = true; C.save(); status(); }, fgrant: async () => { await regrant(); await C.pollLogs(true); await C.pollShots(true); await reload(); },
  cnt: d => setCount(d.o, d.d === 'all' ? Infinity : (per('prog')[d.o] || 0) + +d.d), copy: d => navigator.clipboard.writeText(d.t).then(() => toast('Copied'), () => toast('The browser did not allow copying')),
  refresh: async (d, e) => { e.disabled = true; e.textContent = 'Loading …'; await reload(true); }, retry: () => reload(),
};
const CHG = {
  ...Raid.chg, ...Quests.chg, ...World.chg, ...Items.chg, ...Profile.chg, ...Data.chg, ...Settings.chg, ...TeamView.chg, ...Crafts.chg, ...Bag.chg,
  chk: (d, e) => setCount(d.o, e.checked ? Infinity : 0), cntset: (d, e) => setCount(d.o, World.parseNum(e.value) || 0), mode: async (d, e) => { S.mode = e.value || null; C.save(); await reload(); }, lang: async (d, e) => { S.lang = e.value; C.save(); await reload(); },
};
const INP = { ...Items.inp, ...Profile.inp, ...Bag.inp, search: e => { Quests.q().search = e.value; ui.limit = 60; r('save'); } };
document.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b) return ACT[b.dataset.a]?.(b.dataset, b, r); const n = e.target.closest('[data-node]'); if (n) ACT.node(n.dataset, n, r); });
document.addEventListener('change', e => { const a = e.target.dataset?.a; if (a) CHG[a]?.(e.target.dataset, e.target, r); });
document.addEventListener('input', e => { const a = e.target.dataset?.a; if (e.target.type === 'search' && a) INP[a]?.(e.target, r); });
document.addEventListener('toggle', e => { const d = e.target; if (d.open && d.dataset?.wiki) openWiki(d.dataset.wiki, d.dataset.url); }, true);
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && !e.target.closest('.map')) e.target.style.visibility = 'hidden'; }, true); // fehlende Bilder ausblenden statt kaputt anzeigen
const combo = e => [e.ctrlKey || e.metaKey ? 'ctrl' : '', e.altKey ? 'alt' : '', e.shiftKey ? 'shift' : '', e.key.toLowerCase()].filter(Boolean).join('+');
document.addEventListener('keydown', e => {
  const t = e.target, kf = t.dataset?.key;
  if (t.classList?.contains('key') && kf) { if (e.key === 'Tab') return; e.preventDefault(); if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return; const c = e.key === 'Delete' || e.key === 'Backspace' ? '' : combo(e), other = kf === 'search' ? 'undo' : 'search'; if (c && c === pref(other)) return toast('This shortcut is already in use'); if (c && !/ctrl|alt|^f\d+$/.test(c)) return toast('Please combine with Ctrl or Alt'); S.prefs[kf] = c; t.value = keyName(c) || 'off'; C.save(); return status(); }
  if ((e.key === 'Enter' || e.key === ' ') && t.closest?.('[data-node]')) { e.preventDefault(); return ACT.node(t.closest('[data-node]').dataset, t, r); }
  const c = combo(e); if (!D?.st) return;
  if (pref('search') && c === pref('search')) { e.preventDefault(); if (!$('#find').open) search(); }
  else if (pref('undo') && c === pref('undo') && !(/^(INPUT|TEXTAREA)$/.test(t.tagName) && t.type !== 'checkbox')) { e.preventDefault(); doUndo(); }
});
// Werte in Diagrammen bei Maus und Tastatur zeigen
const tip = $('#ctip'), showTip = e => { const x = e.target.closest?.('[data-tip]'); tip.hidden = !x; if (x) { tip.textContent = x.dataset.tip; const b = x.getBoundingClientRect(); tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, Math.max(8, b.left + b.width / 2 - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(4, b.top - tip.offsetHeight - 6) + 'px'; } };
document.addEventListener('mouseover', showTip); document.addEventListener('focusin', showTip); document.addEventListener('scroll', () => { tip.hidden = true; }, true);
addEventListener('popstate', () => { if (D?.st && fromHash()) { if (ui.tab === 'story') C.loadStory().finally(render); render(); } });

C.onCore({ status, stale: () => { if (D?.st) { C.compute(); render(); } toast('Changed in another window. The newer state was loaded, please check your last entry.'); } });
(async () => {
  const saved = await C.get('/api/state').catch(() => null);
  if (!saved) { $('#view').innerHTML = '<p class="empty">The tool is not running. Start “Raid-Planer starten.cmd” and reload the page.</p>'; return; }
  C.replaceState(saved); ui.tab = TABS[pref('start')] ? pref('start') : 'raid';
  await Promise.all([C.pollLogs(), C.pollShots()]); await reload();
  if (D?.st) { if (fromHash()) { if (ui.tab === 'story') C.loadStory().finally(render); render(); } if (!S.setup && !Object.keys(saved).length && !WEB) wizard(); }
  // Der Takt kommt aus einem Worker: Browser bremsen Zeitgeber in verdeckten Tabs, die Position soll trotzdem weiterlaufen.
  let n = 0; const beat = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1500)'], { type: 'text/javascript' })));
  beat.onmessage = () => { pollShots(); if (++n % 3 === 0) poll(); if (n % 3 === 1) C.pollBtr(); Team.tick(); }; Team.tick();
  setInterval(() => { document.querySelectorAll('[data-ago]').forEach(e => { e.textContent = ago(+e.dataset.ago); }); const c = $('#clock'); if (c) c.textContent = gameClock(Date.now(), D.clock).join(' or '); if (c && C.gymDue() !== !!$('.gym') && !typing()) render(); }, 2000);
})();
