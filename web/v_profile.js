// Profil: Prestige, Durchlaeufe und Archiv, Fertigkeiten, Erfolge.
import { S, D, ui, mode, per, routes, lastRun, edit, story, loadItems, eventsFor, logs, RUNKEYS, MODES } from './core.js';
import * as P from './progress.js';
import { MAPS } from './maps.js';
import { gaveCase, routeStep, WAYS } from './ticket.js';
import { esc, num, many, day, when, dur, icon, seg, bar, opt, rewards, traderName, toast } from './ui.js';

const vw = () => (S.view.prof = { tab: 'prestige', ach: 'open', find: '', ...S.view.prof });
export function view() {
  const f = vw();
  return `<div class="filters">${seg('pt', f.tab, [['prestige', 'Prestige'], ['runs', 'Runs and archive'], ['skills', 'Skills'], ['ach', 'Achievements']])}</div>${{ prestige, runs, skills, ach }[f.tab](f)}`;
}
const needItems = () => { if (D.M.items) return ''; loadItems().then(() => ui.redraw(), () => {}); return '<p class="loading">Loading data …</p>'; };

/* ---------- Prestige ---------- */
/** Zustand einer Bedingung: true, false oder null (nicht pruefbar). */
export function condition(c) {
  if (c.type === 'playerLevel') return { ok: D.prof.level >= c.playerLevel, text: `Level ${c.playerLevel}`, sub: `you: ${D.prof.level}` };
  if (c.type === 'skill') { const id = c.skill?.id || c.skill, lv = c.level ?? c.skillLevel ?? c.count, have = D.prof.skills[id] || 0; return { ok: have >= lv, text: `Skill ${D.M.skill(id)} ${lv}`, sub: `entered: ${have}` }; }
  if (c.type === 'hideoutStation') { const s = D.M.hideout.find(h => h.id === c.station), have = D.hideout[c.station]?.level || 0, lv = c.stationLevel; return { ok: have >= lv, text: `${s?.name || 'Station'} level ${lv}`, sub: `you: ${have}`, station: c.station }; }
  if (c.type === 'taskStatus') { const q = D.M.quests[c.task]; return { ok: q ? D.st[c.task].s === 'done' : null, text: `Complete the quest “${q?.name || 'unknown'}”`, quest: q?.id, sub: q && D.st[c.task].s !== 'done' && D.prof.level < q.level ? `from level ${q.level}` : '' }; }
  if (c.type === 'story') { const last = c.need[c.need.length - 1], ch = (story.list || []).find(x => x.id === last.id); return !ch?.steps.length ? { ok: null, text: c.text, sub: 'check in game' } : { ok: P.storyDone(story.list, last, per('story'), routes()), text: c.text, chapter: last.id, sub: 'according to your ticks under “Story”' }; }
  if (c.type === 'haveItem') { const v = per('prog')['prestige:' + c.id] || 0; return { ok: v >= c.count, text: `${num(c.count)}× ${D.M.item(c.items[0])}${c.foundInRaid ? ' (found in raid)' : ''}`, item: c }; }
  return { ok: null, text: 'Check a further condition in game' };
}
/** Grosser Hinweis, wenn ignorierte Karten das naechste Prestige verhindern; nur beim Quest-Ziel "Prestige". */
export function viewStops() {
  const { quests, story: tales } = D.stops, all = [...quests, ...tales]; if (!all.length) return '';
  const name = k => esc(MAPS[k]?.name || k), maps = [...new Set(all.flatMap(x => x.maps))];
  const row = (link, x) => `<li>${link} <span class="dim">needs</span> ${x.maps.map(name).join(', ')}</li>`;
  return `<section class="stops" role="alert"><h2>Ignored maps block prestige ${D.ctx.aim.v}</h2><p>You cannot reach prestige ${D.ctx.aim.v} while you ignore ${maps.length > 1 ? 'these maps' : 'this map'}: <b>${maps.map(name).join(', ')}</b></p>
    <ul>${quests.map(x => row(`<button class="link" data-a="goto" data-q="${x.q.id}">${esc(x.q.name)}</button>`, x)).join('')}${tales.map(x => row(`<button class="link" data-a="chapter" data-c="${x.c.id}">Story: ${esc(x.c.name)}</button>`, x)).join('')}</ul>
    <p class="acts">${maps.map(k => `<button data-a="unignore" data-m="${k}">Stop ignoring ${name(k)}</button>`).join('')}</p></section>`;
}
/** Marke und Tipp an jedem Schritt, der auf dem schnellsten Weg durch The Ticket liegt. */
export function routeNote(c, s) {
  const x = routeStep(story.list, c, s, per('story'), routes(), lastRun()); if (!x) return '';
  return `<span class="fast"><span class="tag warn">${lastRun() ? 'Your route' : 'Fastest route'}${x.n ? `, step ${x.n} of ${x.total}` : ''}</span>${x.hint ? ` <span class="small">${esc(x.hint)}</span>` : ''}${x.next && !per('story')[c.id]?.[s.key] ? ` <span class="small dim">Then: ${esc(x.next.text)}</span>` : ''}</span>`;
}
/** Kasten im Kapitel The Ticket: welcher Weg geplant ist und wie man davon abweicht. */
export function viewRoute(c) {
  if (c.id !== 'the-ticket' || !c.steps.length || lastRun()) return ''; const way = routes(), gave = gaveCase(story.list, per('story'), way), r = c.groups.find(g => /^if you refuse/i.test(g.text));
  if (!r || P.branchState(c, per('story')[c.id] || {}, way[c.id] || {}, r.key) !== 'yes') return '<p class="small dim">You chose another ending, so the fastest route (Survivor) is not shown.</p>';
  return `<div class="fastbox"><b>Fastest route: ${gave ? '' : 'keep the armored case, '}refuse Mr. Kerman, Survivor ending</b><p class="small">${gave ? 'You gave the case to Prapor, so you first have to get it back through Lightkeeper. In return Prapor only wants 300 million roubles and sets no tasks.' : 'No Lightkeeper, no Bitcoin and no evidence hunt. In return Prapor wants 500 million roubles and three tasks within 72 hours.'} For another route, choose your ending at the top or change a condition under “All objectives”.</p>${P.chapterPhase(story.list.find(x => x.id === 'falling-skies'), story.list, per('story'), way) !== 'done' ? '' : `<p class="acts">${gave ? '<button data-a="casekept" data-v="1">I kept the case after all</button>' : '<button data-a="casekept">I gave the case to Prapor</button>'}</p>`}</div>`;
}
/** Letzter Durchlauf vor Prestige 6: alle Wege durch The Ticket nebeneinander, ohne Vorauswahl. */
export function viewWays(open = true) {
  const t = (story.list || []).find(c => c.id === 'the-ticket'); if (!lastRun() || !t?.steps.length || P.chapterPhase(t, story.list, per('story'), routes()) === 'done') return '';
  const end = per('story')._ending || '', li = l => `<ul class="small">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, card = ([n, how, l]) => `<div class="way ${n === end ? 'on' : ''}"><h4>${esc(n)}${n === end ? ' <span class="tag ok">your ending</span>' : ''}</h4><p class="small dim">${esc(how)}</p>${li(l)}</div>`;
  return `<details class="panel ways" data-key="ways" ${open ? 'open' : ''}><summary><b>The Ticket: all routes compared</b></summary><p class="small">Nothing is preselected in this run. Prestige 6 needs the whole chapter, any ending counts. The planner follows what you choose under “Your ending” and at the conditions.</p>
    <h3>Needed on every route</h3>${li(WAYS.all)}<h3>1. The armored case</h3><div class="waygrid">${WAYS.case.map(card).join('')}</div><h3>2. Mr. Kerman and the ending</h3><div class="waygrid">${WAYS.ends.map(card).join('')}</div></details>`;
}
/** Grosser Hinweis vor der Entscheidung ueber den Koffer. Behalten spart den Umweg ueber den Leuchtturmwaerter; im letzten Durchlauf vor Prestige 6 ohne Empfehlung, siehe viewWays (Stand 12/2026, tarkovforge.com und timesaver.gg). */
export function viewCase() {
  if (!D.caseAsk) return ''; const v = D.ctx.aim.v, ask = D.caseAsk === 'ask';
  const acts = `<p class="acts"><button ${lastRun() ? '' : 'class="go"'} data-a="casekept" data-v="1">I kept the case</button><button data-a="casekept">I gave it to Prapor</button></p>`;
  const intel = D.M.hideout.find(h => h.key === 'intelligence-center'), mech = Object.values(D.M.trader).find(t => t.key === 'mechanic'), il = D.hideout[intel?.id]?.level || 0, ml = D.prof.traders[mech?.id] || 1;
  const prep = [il < 1 && 'Intelligence Center level 1', ml < 2 && `loyalty level 2 with Mechanic (you: ${ml})`].filter(Boolean), ready = prep.length ? `<p><b>Prepare now:</b> The Ticket also needs ${prep.join(' and ')}.</p>` : '';
  if (lastRun()) return `<section class="stops koffer" role="alert"><h2>${ask ? 'What did you do with the armored case?' : 'Armored case: decide before you hand it over'}</h2><p>You cannot undo this choice in game. The planner does not preselect anything, “All routes compared” shows what each option costs. Click here once you have decided:</p>${ready}${acts}</section>`;
  if (ask) return `<section class="stops koffer" role="alert"><h2>What did you do with the armored case?</h2><p>Your answer decides which steps of The Ticket are planned for prestige ${v}. Until then the fastest route is planned, with the case kept.</p>${ready}${acts}</section>`;
  return `<section class="stops koffer" role="alert"><h2>Keep the armored case!</h2><p>Shortest way to the Ticket for prestige ${v}: <b>do not give the case to Prapor</b> at the end of Falling Skies. Open it yourself in the next chapter. You cannot undo this choice.</p>
    <ul><li><b>Keep it:</b> get the experimental signal jammer from The Lab, talk to Mechanic, unlock the case at the Workbench (level 1) and unpack it.</li><li><b>Give it to Prapor:</b> all of that too, but first you need access to Lightkeeper, 3 TerraGroup Blue Folders, and a yellow flare plus 15 kills on Interchange in one raid.</li></ul>
    <p>Keeping it lowers your reputation with Prapor.</p>${ready}
    <p>Once you have decided in game, click here. This completes Falling Skies and plans the right steps of The Ticket:</p>${acts}</section>`;
}
function prestige() {
  const v = D.prestige.v, next = D.M.prestige.find(p => p.prestigeLevel === v + 1), t = D.prestigeTimes, cs = next ? next.conditions.map(condition) : [], ok = cs.filter(c => c.ok).length;
  const cat = i => D.M.names[i + ' Name'] || D.M.names[i] || D.M.item(i);
  return `<div class="hero"><div><p class="dim">${MODES[mode()]}</p><h1>Prestige ${v}</h1><p class="small dim">${t.length ? `${many(t.length, 'prestige', 'prestiges')} in your logs: ${t.map(day).join(', ')}` : 'No prestige in the logs yet.'}</p></div><label>Not right? <select data-a="panchor">${Array.from({ length: D.M.prestige.length + 1 }, (_, i) => opt(i, 'Prestige ' + i, v)).join('')}</select></label></div>
  ${next ? `<section class="panel"><h2>For prestige ${v + 1}: ${ok} of ${cs.length} met</h2>${bar(ok, cs.length)}${cs.map(c => `<div class="lrow"><span><span class="mark-${c.ok ? 'ok' : 'no'}" aria-label="${c.ok ? 'met' : 'open'}">${c.ok ? '✓' : '○'}</span> ${c.quest ? `<button class="link" data-a="goto" data-q="${c.quest}">${esc(c.text)}</button>` : c.station ? `<button class="link" data-a="gostation" data-id="${c.station}">${esc(c.text)}</button>` : esc(c.text)}</span>${c.item ? `<label class="small">I have it <input type="checkbox" data-a="phave" data-id="${c.item.id}" data-n="${c.item.count}" ${c.ok ? 'checked' : ''}></label>` : `<span class="small dim">${c.sub || ''}</span>`}</div>`).join('')}
    <p class="acts"><button data-a="pnow">Record prestige ${v + 1} now</button></p><p class="small dim">Usually not needed: an in-game prestige is detected from the logs. Your previous progress then moves to the archive.</p></section>` : '<section class="panel"><p>You have reached the highest known level.</p></section>'}
  ${D.M.prestige.map(p => `<details class="panel" data-key="pr:${p.prestigeLevel}" ${p.prestigeLevel === v + 1 ? 'open' : ''}><summary><b>Prestige ${p.prestigeLevel}</b>${p.prestigeLevel <= v ? ' <span class="tag ok">reached</span>' : ''}</summary><h4>Rewards</h4><div class="rews">${rewards(p.rewards)}</div>${p.prestigeLevel === v + 1 ? '' : `<h4>Conditions</h4><p class="small">${p.conditions.map(c => esc(condition(c).text)).join('; ')}</p>`}${(p.transferSettings || []).filter(x => x.gridWidth).map(x => `<h4>Carry over</h4><p class="small">Space of ${x.gridWidth} × ${x.gridHeight} slots.${x.itemFilters?.allowedCategories?.length ? ` Allowed: ${[...new Set(x.itemFilters.allowedCategories.map(cat))].filter(n => !n.startsWith('Unknown item ')).map(esc).join(', ')}${x.itemFilters.allowedItems?.length ? ` and ${x.itemFilters.allowedItems.length} individual items` : ''}.` : ''}</p>`).join('')}</details>`).join('')}`;
}

/* ---------- Durchlaeufe und Archiv ---------- */
const WHY = { start: 'start of the logs', prestige: 'after prestige', reset: 'after reset', manual: 'from your date' };
function runs() {
  const list = D.runs.map((r, i) => ({ r, i, s: P.runStats(D.M, r, D.ev, D.raids) })).filter(x => x.s.started || x.s.raids || !x.r.end), arch = S.archive[mode()] || [], cur = list[list.length - 1];
  const age = cur ? Date.now() - (cur.r.start || cur.s.first) : 0;
  // Fairer Vergleich: frueherer Durchlauf nach derselben Zeit.
  const then = x => { const from = x.r.start || x.s.first; return P.runStats(D.M, { start: from, end: Math.min(x.r.end || Infinity, from + age) }, D.ev, D.raids).done; };
  const fav = m => Object.entries(m).sort((a, b) => b[1] - a[1])[0];
  return `<section class="panel"><h2>Runs compared</h2><div class="scrollx"><table><tr><th>Run</th><th class="r">Days</th><th class="r">Quests done</th><th class="r" title="How far each run was after as many days as your current one">at the same point</th><th class="r">Raids</th><th class="r">Time in raid</th><th>Most played</th></tr>
    ${list.slice().reverse().map(x => { const a = x.r.start || x.s.first, b = x.r.end || Date.now(), f = fav(x.s.maps); return `<tr><td>${x.r.end ? '' : '<b>Current</b>, '}${a ? day(a) : 'open'} ${x.r.end ? `to ${day(b)}` : ''}<span class="small dim block">${WHY[x.r.why]}</span></td><td class="r">${a ? num(Math.max(1, Math.round((b - a) / P.DAY))) : ''}</td><td class="r">${x.s.done}</td><td class="r">${then(x)}</td><td class="r">${x.s.raids}</td><td class="r">${dur(x.s.minutes * 60)}</td><td>${f ? `${esc(MAPS[f[0]]?.name || 'Unknown')} (${f[1]})` : ''}</td></tr>`; }).join('')}</table></div><p class="small dim" style="margin-top:8px">Calculated from the logs, including the time before this tool.</p></section>
  <section class="panel"><h2>Archive</h2>${arch.length ? arch.map((a, i) => { const n = k => Object.keys(a.snap[k] || {}).length; return `<details data-key="ar:${a.at}"><summary>${a.start ? day(a.start) : 'Start'} to ${day(a.end)} <span class="small dim">${WHY[a.why] || ''}</span></summary><p class="small">${[a.snap.level && `Level ${a.snap.level}`, n('manual') && many(n('manual'), 'quest set by hand', 'quests set by hand'), n('prog') && many(n('prog'), 'objective count', 'objective counts'), n('hide') && many(n('hide'), 'hideout station', 'hideout stations'), n('story') && many(n('story'), 'story chapter', 'story chapters'), n('skills') && many(n('skills'), 'skill', 'skills')].filter(Boolean).join(', ')}</p><p class="acts"><button data-a="arback" data-i="${i}">Restore these entries</button><button data-a="ardel" data-i="${i}">Delete</button></p></details>`; }).join('') : '<p class="dim">Still empty. At your next prestige or reset, your entries for objectives, hideout, story and skills end up here. After that everything starts from zero.</p>'}<p class="acts"><button data-a="arnow">Archive now and start over</button></p></section>`;
}

/* ---------- Fertigkeiten und Erfolge ---------- */
function skills() {
  const w = needItems(); if (w) return w;
  const l = D.M.skills.filter(s => D.M.names[s.id]).sort((a, b) => D.M.skill(a.id).localeCompare(D.M.skill(b.id), 'en'));
  return `<p class="small dim" style="margin-bottom:12px">Skills are not in the logs. Quest rewards are included. Enter the in-game level or fetch it from your tarkov.dev profile in the settings.</p><div class="tiles">${l.map(s => `<label class="tilebox">${s.img ? `<img loading="lazy" alt="" src="${esc(s.img)}">` : ''}<span class="small">${esc(D.M.skill(s.id))}</span><input class="n" inputmode="numeric" data-a="skill" data-id="${s.id}" value="${D.prof.skills[s.id] || 0}"></label>`).join('')}</div>`;
}
const RAR = { common: 'Common', rare: 'Rare', legendary: 'Legendary' };
function ach(f) {
  const got = per('ach'), auto = new Set(Object.values(D.M.quests).filter(q => D.st[q.id].s === 'done').flatMap(q => (q.finish.achievement || []).map(a => a.id || a))), has = a => got[a.id] || auto.has(a.id), s = f.find.toLowerCase(), T = (a, k) => D.M.text(`${a.id} ${k}`, k === 'name' ? 'Achievement' : '');
  const l = D.M.achievements.filter(a => (f.ach === 'all' || !!has(a) === (f.ach === 'got')) && (!s || (T(a, 'name') + T(a, 'description')).toLowerCase().includes(s))).sort((a, b) => (b.adjustedPlayersCompletedPercent ?? b.playersCompletedPercent ?? 0) - (a.adjustedPlayersCompletedPercent ?? a.playersCompletedPercent ?? 0)), n = D.M.achievements.filter(has).length;
  return `<div class="filters">${seg('achf', f.ach, [['open', 'Open'], ['got', 'Earned'], ['all', 'All']])}<input type="search" data-a="achs" placeholder="Search achievement" aria-label="Search achievement" value="${esc(f.find)}"><span class="dim">${n} of ${D.M.achievements.length} earned</span></div><div class="list">${l.map(a => `<label class="quest item">${a.imageLink ? `<img loading="lazy" alt="" src="${esc(a.imageLink)}">` : '<span></span>'}<span><b>${esc(T(a, 'name'))}</b><span class="small block">${esc(T(a, 'description'))}</span><span class="small dim">${RAR[a.normalizedRarity] || ''}${a.playersCompletedPercent != null ? `, ${num(Math.round((a.adjustedPlayersCompletedPercent ?? a.playersCompletedPercent) * 10) / 10)}% of players` : ''}${got[a.id] > 1 ? `, since ${day(got[a.id])}` : ''}${a.hidden ? ', hidden' : ''}</span></span><input type="checkbox" data-a="ach" data-id="${a.id}" ${has(a) ? 'checked' : ''}></label>`).join('') || '<p class="empty">No achievements in this selection.</p>'}</div>`;
}

const manualRun = t => { const md = mode(); S.since[md] = t; };
export const act = {
  pt: (d, e, r) => { vw().tab = S.view.prof.tab = d.v; r('save'); }, achf: (d, e, r) => { vw(); S.view.prof.ach = d.v; r('save'); },
  pnow: (d, e, r) => { if (!confirm(`Record prestige ${D.prestige.v + 1}? Your previous progress moves to the archive and quests start over.`)) return; (S.prestigeAt[mode()] ??= []).push(Date.now()); r('calc'); },
  arnow: (d, e, r) => { if (!confirm('Archive all entries and start over? Older log events will no longer count.')) return; manualRun(Date.now()); r('calc'); },
  arback: (d, e, r) => { const a = S.archive[mode()][d.i]; edit('Entries restored from the archive', [...RUNKEYS.filter(k => a.snap[k]).map(k => [k, null, structuredClone(a.snap[k])]), ...(a.snap.level ? [['level', null, a.snap.level]] : [])], false); toast('Entries restored', true); r('calc'); },
  ardel: (d, e, r) => { if (confirm('Permanently delete this archive entry?')) { S.archive[mode()].splice(+d.i, 1); r('save'); } },
};
export const chg = {
  panchor: (d, e, r) => { S.prestige[mode()] = { v: +e.value, t: Date.now() }; r('calc'); },
  phave: (d, e, r) => { edit(`Prestige condition ${e.checked ? 'met' : 'open'}`, [['prog', 'prestige:' + d.id, e.checked ? +d.n : undefined]], false); r('calc'); },
  skill: (d, e, r) => { const v = Math.max(0, Math.min(51, parseInt(e.value) || 0)); edit(`${D.M.skill(d.id)} to ${v}`, [['skills', d.id, v]], false); r('calc'); },
  ach: (d, e, r) => { edit(`Achievement ${D.M.text(d.id + ' name', '')}${e.checked ? '' : ' reopened'}`, [['ach', d.id, e.checked ? Date.now() : undefined]], false); r('save'); },
};
export const inp = { achs: (e, r) => { vw(); S.view.prof.find = e.value; r('save'); } };
export { eventsFor, logs, when, icon, traderName };
