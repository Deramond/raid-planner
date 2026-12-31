// Ansichten Story, Haendler und Hideout.
import { D, S, story, loadStory, per, routes, lastRun, edit, pref } from './core.js';
import * as P from './progress.js';
import { MAPS } from './maps.js';
import { row } from './v_items.js';
import { viewCase, viewWays, viewRoute, routeNote } from './v_profile.js';
import { esc, num, many, dur, bar, icon, ext, traderName, avatar, opt, seg, prefBox, toast, wikiBlock, rewards } from './ui.js';

/* ---------- Story ---------- */
const marksOf = c => per('story')[c.id] || {}, skipOf = c => routes()[c.id] || {}, ownSkip = c => per('skip')[c.id] || {}; // skipOf samt Vorgabe, nur zum Lesen
export function viewStory() {
  if (!story.list) return story.error ? `<p class="empty">${esc(story.error)} <button data-a="storyretry">Try again</button></p>` : '<p class="loading">Loading chapters from the wiki …</p>';
  const all = story.list.map(c => [c, P.chapterState(c, marksOf(c), skipOf(c)), P.chapterPhase(c, story.list, per('story'), routes())]), n = all.filter(x => x[1].complete).length, end = per('story')._ending || '';
  const f = S.view.story?.f || 'active', of = k => all.filter(x => x[2] === k), list = f === 'all' ? all : of(f);
  return `${viewCase()}${viewWays()}<div class="hero"><div><h1>Story</h1><p class="dim">${n} of ${all.length} chapters completed</p></div><label>Your ending <select data-a="ending">${opt('', lastRun() ? 'Undecided' : 'Fastest: Survivor', end)}${story.endings.map(e => opt(e, e, end)).join('')}</select></label></div>
  <p class="small dim" style="margin-bottom:12px">Tarkov does not log story progress, so you tick it off here. The objectives come from the wiki, a ✦ leads to the location on the map.${story.error ? ' ' + esc(story.error) : ''}</p>
  <div class="filters">${seg('stf', f, [['active', `Active (${of('active').length})`], ['start', `Can start (${of('start').length})`], ['all', `All (${all.length})`]])}</div>
  ${list.map(([c, s, ph]) => (f === 'active' ? running(c, s) : f === 'start' ? startable(c) : chapter(c, s, ph))).join('') || `<p class="empty">${f === 'active' ? 'No chapter in progress. Look under “Can start”.' : 'No chapter to start right now.'}</p>`}`;
}
/** Laufendes Kapitel: nur, was jetzt dran ist. */
function running(c, s) {
  const a = P.activeSteps(c, marksOf(c), skipOf(c));
  return `<section class="panel chapter" id="ch-${c.id}"><div class="chead"><h2>${esc(c.name)}</h2><span class="small dim">${s.done} of ${many(s.total, 'objective', 'objectives')}</span></div>${bar(s.done, s.total, `${s.done} of ${s.total} objectives`)}${viewRoute(c)}
  ${a.ask.length ? `<p class="small dim">Which of these applies to you?</p>${a.ask.map(g => branchRow(c, g, 'open')).join('')}` : ''}${a.steps.map(x => stepRow(c, x, true)).join('')}${a.ask.length || a.steps.length ? '' : '<p class="small dim">No open step left.</p>'}
  <details data-key="chall:${c.id}"><summary class="small">All objectives</summary>${stepList(c)}</details>${chapterActs(c)}</section>`;
}
/** Noch nicht begonnenes Kapitel: wie und wo es startet. */
function startable(c) {
  const maps = [...new Set(c.starts.map(p => p.map))];
  return `<section class="panel chapter" id="ch-${c.id}"><div class="chead"><h2>${esc(c.name)}</h2><span class="small dim">${many(c.steps.filter(x => !x.opt && !x.group).length, 'objective', 'objectives')}</span></div><p class="small pre">${esc(c.req || (c.id === 'the-ticket' ? 'Follows Falling Skies.' : ''))}</p>${viewRoute(c)}
  ${maps.length ? `<p class="acts">${maps.map(m => (D.keys.includes(m) ? `<button class="tag story" data-a="sstart" data-c="${c.id}" data-m="${m}" title="Show on the map">✦ ${esc(MAPS[m].name)}</button>` : `<span class="tag">${esc(MAPS[m].name)}</span>`)).join('')}</p>` : ''}<p class="acts"><button class="go" data-a="chstart" data-c="${c.id}">Chapter started</button>${ext(c.url, 'Wiki')}</p></section>`;
}
const branchRow = (c, g, gs) => { const b = (v, l) => `<button data-a="route" data-c="${c.id}" data-g="${g.key}" data-v="${v}" class="${gs === v ? 'on' : ''}" aria-pressed="${gs === v}">${l}</button>`; return `<div class="branch ${gs === 'no' ? 'off' : ''}"><b>${esc(g.text)}${skipOf(c)[g.key] === 'dy' && !lastRun() ? ' <span class="tag warn">fastest route</span>' : ''}</b><span class="nowrap">${b('yes', 'Applies')} ${b('no', 'Does not apply')}</span></div>`; };
/** Ein Ziel; live: gerade dran, dann fuehrt ✦ zum Ort. */
function stepRow(c, x, live) {
  const marks = marksOf(c), done = marks[x.key] || marks._done;
  return `<label class="obj step ${done ? 'done' : ''}" style="padding-left:${x.depth * 20}px"><input type="checkbox" data-a="story" data-c="${c.id}" data-s="${esc(x.key)}" ${done ? 'checked' : ''} ${marks._done ? 'disabled' : ''}><span class="t">${esc(x.text)}${x.opt ? ' <span class="dim">(optional)</span>' : ''}${x.maps.map(m => (live && D.keys.includes(m) && x.spots.some(p => p.map === m) ? ` <button class="tag story" data-a="smap" data-c="${c.id}" data-s="${esc(x.key)}" data-m="${m}" title="Show on the map">✦ ${esc(MAPS[m].name)}</button>` : ` <span class="tag">${esc(MAPS[m].name)}</span>`)).join('')}${routeNote(c, x)}</span>${done || x.opt ? '<span></span>' : `<button class="upto" data-a="storyto" data-c="${c.id}" data-s="${esc(x.key)}" title="Tick this and every earlier objective">Up to here</button>`}</label>`;
}
function stepList(c) {
  const marks = marksOf(c), skip = skipOf(c), live = P.activeSteps(c, marks, skip).steps; let last = null;
  return c.steps.map(x => {
    const g = c.groups.find(y => y.key === x.group), gs = g ? P.branchState(c, marks, skip, g.key) : 'yes'; let head = '';
    if (x.group !== last) { last = x.group; if (g) head = branchRow(c, g, gs); }
    return gs === 'no' ? head : head + stepRow(c, x, live.includes(x));
  }).join('');
}
const chapterActs = c => { const marks = marksOf(c); return `<p class="acts">${marks._done ? '' : `<button data-a="chdone" data-c="${c.id}">Chapter completed</button>`}${Object.keys(marks).length || Object.keys(ownSkip(c)).length ? `<button data-a="chreset" data-c="${c.id}">Reset chapter</button>` : ''}${ext(c.url, 'Wiki')}</p>${wikiBlock('story-' + c.id, c.url)}`; };
function chapter(c, s, ph) {
  const label = { done: 'Completed', active: 'In progress', start: 'Can start', locked: 'Not available yet' }[ph], steps = stepList(c);
  return `<details class="panel chapter" data-key="ch:${c.id}" id="ch-${c.id}" ${s.done && !s.complete ? 'open' : ''}><summary><span class="ctitle"><b>${esc(c.name)}</b> <span class="tag ${ph === 'done' ? 'ok' : ph === 'active' ? 'warn' : ''}">${label}</span></span>${bar(s.complete ? 1 : s.done, s.complete ? 1 : s.total, `${s.done} of ${s.total} objectives`)}<span class="small dim">${s.complete ? '' : `${s.done} of ${many(s.total, 'objective', 'objectives')}${s.undecided ? `, ${many(s.undecided, 'condition', 'conditions')} to decide` : ''}${s.next && s.done ? ` · next: ${esc(s.next.text)}` : ''}`}</span></summary>
  ${c.failed ? '<p>This chapter could not be loaded. <button data-a="storyretry">Try again</button></p>' : ''}${c.req ? `<h4>Requirement</h4><p class="small pre">${esc(c.req)}</p>` : ''}${viewRoute(c)}${steps}${s.stale.length ? `<p class="small dim">${many(s.stale.length, 'tick', 'ticks')} no longer match an objective because the wiki changed.</p>` : ''}
  ${chapterActs(c)}</details>`;
}
const chap = id => story.list.find(c => c.id === id);

/* ---------- Haendler ---------- */
export function viewTraders() {
  const un = P.unlockSources(D.M);
  return `<h1>Traders</h1><p class="small dim" style="margin:6px 0 14px">Loyalty level and reputation are calculated from your level and quests. Reputation from sales, penalties or Fence actions is not in the logs. If your in-game value differs, enter it.</p>
  <div class="list">${Object.values(D.M.trader).map(t => {
    const lv = D.prof.traders[t.id], rep = D.prof.rep[t.id] || 0, next = t.tiers.find(l => l.level === lv + 1), qs = Object.values(D.M.quests).filter(q => q.trader === t.id && !['hidden', 'failed'].includes(D.st[q.id].s)), done = qs.filter(q => D.st[q.id].s === 'done').length, src = (un[t.id] || []).filter(q => D.st[q].s !== 'done'), locked = (un[t.id] || []).length && src.length === un[t.id].length;
    if (t.levels < 2 && !qs.length) return '';
    return `<article class="quest"><div class="qhead"><h3 class="inline">${avatar(t.id)} ${esc(t.name)}</h3>${t.levels > 1 ? `<span class="tag">LL${lv} of ${t.levels}</span>` : ''}</div>
      ${locked ? `<p class="small">Unlocked by ${src.map(q => `<button class="link" data-a="goto" data-q="${q}">${esc(D.M.quests[q].name)}</button>`).join(' or ')}</p>` : ''}
      ${next ? `<p class="small">For LL${next.level}: level ${next.requiredPlayerLevel} ${D.prof.level >= next.requiredPlayerLevel ? '✓' : `(you: ${D.prof.level})`}, reputation ${num(next.requiredReputation)} ${rep >= next.requiredReputation ? '✓' : `(you: ${num(rep)})`}</p>` : ''}
      ${t.levels > 1 || t.key === 'fence' ? `<div class="inline small"><label>In-game reputation <input class="n wide" inputmode="decimal" data-a="rep" data-t="${t.id}" value="${num(rep)}"></label>${t.levels > 1 ? `<label>Loyalty level <select data-a="tl" data-t="${t.id}">${t.tiers.map(l => `<option ${l.level === lv ? 'selected' : ''} ${l.level < (D.inf.traders[t.id] || 1) ? 'disabled' : ''}>${l.level}</option>`).join('')}</select></label>` : ''}</div>` : ''}
      ${qs.length ? `<button class="trow" data-a="tquests" data-v="${t.id}"><span></span><span>Quests</span>${bar(done, qs.length)}<span class="small dim">${done}/${qs.length}</span></button>` : ''}</article>`;
  }).join('')}</div>`;
}

/* ---------- Hideout ---------- */
const HF = { open: 'Open', ready: 'Ready to build', items: 'Items missing', locked: 'Requirement missing', maxed: 'Maxed', all: 'All' };
const vw = () => (S.view.hide ??= { f: 'open' });
const HEAD = () => `<h1>Hideout</h1><p class="small dim" style="margin:6px 0 12px">Upgrades are not in the logs. Set your levels once, after that it is one click per upgrade.</p>
  <div class="filters">${seg('hmode', vw().tab || 'list', [['list', 'Stations'], ['plan', 'Plan an upgrade']])}</div>`;
const reqName = w => (w.k === 'station' ? `${D.M.hideout.find(h => h.id === w.id)?.name} level ${w.v}` : w.k === 'skill' ? `${D.M.skill(w.id)} ${w.v} (you: ${D.prof.skills[w.id] || 0})` : `${traderName(w.id)} ${w.v}`);
/** Gewaehlte Ziele [{ id, v }]; frueher gab es nur eines (plan). */
const goals = () => { const h = vw(); if (!h.goals) { h.goals = h.plan ? [h.plan] : []; delete h.plan; } return h.goals; };
const addGoal = id => { if (D.hideout[id] && !goals().some(g => g.id === id)) goals().push({ id, v: D.hideout[id].level + 1 }); };
/** Planung fuer eine oder mehrere Zielstationen: was vorher gebaut werden muss und welche Teile alles zusammen kostet. */
function viewPlan() {
  const L = D.M.hideout, G = goals().map(g => ({ ...g, s: L.find(s => s.id === g.id) })).filter(g => g.s), rest = L.filter(s => !G.some(g => g.id === s.id)), free = rest.filter(s => D.hideout[s.id].s !== 'maxed'), full = rest.filter(s => D.hideout[s.id].s === 'maxed');
  const pick = `<div class="hgoals">${G.map(({ id, v, s }) => { const cur = D.hideout[id].level; return `<div class="hgoal"><b>${esc(s.name)}</b>${cur >= v ? '<span class="tag ok">Built</span>' : ''}<label>level <select data-a="hgoallv" data-id="${id}" aria-label="Target level of ${esc(s.name)}">${s.levels.filter(l => l.level === v || l.level > cur).map(l => opt(String(l.level), String(l.level), String(v))).join('')}</select></label><button data-a="hgoaldel" data-id="${id}" aria-label="Remove ${esc(s.name)}" title="Remove">×</button></div>`; }).join('')}
    ${free.length ? `<select data-a="hgoal" aria-label="Add a station">${opt('', G.length ? '+ Add another station' : 'Choose a station', '')}${free.map(s => opt(s.id, s.name, '')).join('')}${full.length ? `<optgroup label="Already at max level">${full.map(s => `<option disabled>${esc(s.name)}</option>`).join('')}</optgroup>` : ''}</select>` : ''}${G.length > 1 ? '<button class="link small" data-a="hgoalclear">Remove all</button>' : ''}</div>`;
  if (!G.length) return `${HEAD()}${pick}<p class="empty">Choose one or more stations. You then see every upgrade they need first and all items for them added up.</p>`;
  const steps = P.hideoutPlan(L, D.hideout, G, D.prof, { skills: pref('hSkills'), traders: pref('hTraders') });
  if (!steps.length) return `${HEAD()}${pick}<p class="empty">Everything you selected is built.</p>`;
  const needs = steps.flatMap(x => x.l.items.map(i => P.partNeed(x.s, x.l, i, D.hideout[x.s.id].level, D.parts))), before = steps.filter(x => !G.some(g => g.id === x.s.id)).length;
  const list = fir => P.groupNeeds(needs.filter(n => n.fir === fir)).sort((a, b) => (a.have >= a.n) - (b.have >= b.n) || D.M.item(a.items[0]).localeCompare(D.M.item(b.items[0]), 'en')), fir = list(true), any = list(false), left = l => l.filter(e => e.have < e.n).length, sum = (l, k) => l.reduce((n, e) => n + e[k], 0);
  // Stufe und Faehigkeit je Name nur einmal, mit dem hoechsten Wert.
  const extra = Object.values(steps.flatMap(x => x.why).reduce((m, w) => { if (!(m[w.id]?.v >= w.v)) m[w.id] = w; return m; }, {}));
  return `${HEAD()}${pick}
  <section class="panel hplan"><h2>${G.map(g => `${esc(g.s.name)} level ${g.v}`).join(', ')}</h2><p>${before ? `${many(before, 'upgrade', 'upgrades')} of other stations needed first` : 'No other station needed first'}, ${many(steps.length, 'upgrade', 'upgrades')} in total. Build time one after another: ${dur(steps.reduce((n, x) => n + (x.l.time || 0), 0))}.</p>${extra.length ? `<p class="small">Also required: ${extra.map(w => esc(reqName(w))).join('; ')}</p>` : ''}</section>
  <section class="hplan"><h2>Must be found in raid</h2>${fir.length ? `<p class="small dim">${left(fir) ? `${many(left(fir), 'item', 'items')} missing, ${num(sum(fir, 'have'))} of ${num(sum(fir, 'n'))} pieces collected.` : 'All collected.'} Bought ones do not count.</p><div class="list">${fir.map(row).join('')}</div>` : '<p class="empty">Nothing here has to be found in raid.</p>'}</section>
  <details class="hplan" data-key="hpany"><summary><b>Can also be bought</b> <span class="small dim">${left(any) ? `${many(left(any), 'item', 'items')} missing` : 'all collected'}</span></summary><div class="list">${any.map(row).join('')}</div></details>
  <section class="hplan"><h2>Build order</h2><ol class="hsteps">${steps.map(planStep).join('')}</ol></section>`;
}
function planStep(x) {
  const h = D.hideout[x.s.id], now = x.l.level === h.level + 1, wait = x.l.stations.some(r => (D.hideout[r.id]?.level || 0) < r.v), miss = x.l.items.filter(i => (D.parts[i.id] || 0) < i.n).length, tag = !now || wait ? ['', 'Later'] : x.why.length ? ['', 'Requirement missing'] : miss ? ['warn', 'Items missing'] : ['ok', 'Ready to build'];
  return `<li class="panel"><details data-key="hp:${x.s.id}:${x.l.level}"><summary><span class="hstep">${x.s.img ? `<img class="ava" loading="lazy" alt="" src="${esc(x.s.img)}">` : ''}<b>${esc(x.s.name)} level ${x.l.level}</b> <span class="tag ${tag[0]}">${tag[1]}</span></span></summary>
    <p class="small dim">${x.l.time ? `Build time ${dur(x.l.time)}` : 'Instant'}</p>${x.why.length ? `<p class="small">Missing: ${x.why.map(w => esc(reqName(w))).join('; ')}</p>` : ''}${x.l.items.map(partRow).join('')}</details>${now && !wait ? `<button data-a="build" data-id="${x.s.id}" class="${tag[0] === 'ok' ? 'go' : ''}">Built</button>` : ''}</li>`;
}
export function viewHideout() {
  if (vw().tab === 'plan') return viewPlan();
  const f = vw().f, L = D.M.hideout, n = {}; for (const s of L) n[D.hideout[s.id].s] = (n[D.hideout[s.id].s] || 0) + 1;
  const cnt = k => (k === 'all' ? L.length : k === 'open' ? L.length - (n.maxed || 0) : n[k] || 0), rank = { ready: 0, items: 1, locked: 2, maxed: 3 };
  const list = L.filter(s => f === 'all' || (f === 'open' ? D.hideout[s.id].s !== 'maxed' : D.hideout[s.id].s === f)).sort((a, b) => rank[D.hideout[a.id].s] - rank[D.hideout[b.id].s]);
  return `${HEAD()}
  <div class="filters">${Object.entries(HF).map(([k, t]) => `<button data-a="hf" data-v="${k}" class="${f === k ? 'on' : ''}" aria-pressed="${f === k}">${t} ${cnt(k)}</button>`).join('')}</div>
  <details class="panel" data-key="hreq" style="margin-bottom:14px"><summary>Which requirements count</summary>${prefBox('hStations', 'Other stations')}${prefBox('hSkills', 'Skills')}${prefBox('hTraders', 'Trader loyalty levels')}</details>
  <div class="list">${list.map(station).join('') || '<p class="empty">No station in this selection.</p>'}</div>`;
}
function station(s) {
  const x = D.hideout[s.id], nx = x.next, crafts = D.M.crafts.filter(c => c.station === s.id).sort((a, b) => a.level - b.level);
  return `<article class="quest" id="s-${s.id}"><div class="qhead"><h3 class="inline">${s.img ? `<img class="ava" loading="lazy" alt="" src="${esc(s.img)}">` : ''}${esc(s.name)}</h3><span class="tag ${{ ready: 'ok', items: 'warn' }[x.s] || ''}">${x.s === 'maxed' ? 'Maxed' : HF[x.s]}</span></div>
    <p class="small inline">Level <select data-a="hlevel" data-id="${s.id}" aria-label="Level of ${esc(s.name)}">${Array.from({ length: s.max + 1 }, (_, i) => `<option ${i === x.level ? 'selected' : ''}>${i}</option>`).join('')}</select> of ${s.max}</p>
    ${nx ? `<h4>Level ${nx.level}${nx.time ? `, build time ${dur(nx.time)}` : ', instant'}</h4>${x.why.length ? `<p class="small">Missing: ${x.why.map(w => esc(reqName(w))).join('; ')}</p>` : ''}${nx.items.map(partRow).join('')}
    <p class="acts"><button data-a="build" data-id="${s.id}" class="${x.s === 'ready' ? 'go' : ''}">Built level ${nx.level}</button><button data-a="hplan" data-id="${s.id}">Plan this upgrade</button></p>${s.levels.filter(l => l.level > nx.level).map(l => `<details data-key="h:${s.id}:${l.level}"><summary class="small">Level ${l.level}</summary>${l.items.map(partRow).join('')}</details>`).join('')}` : ''}
    ${crafts.length ? `<details data-key="cr:${s.id}"><summary class="small">Crafts (${crafts.length})</summary>${crafts.map(c => `<div class="item small"><span>${icon(c.productItem.item)}</span><div>${num(c.productItem.count)}× ${esc(D.M.item(c.productItem.item))}<div class="dim">${c.requiredItems.map(r => `${num(r.count)}× ${esc(D.M.item(r.item))}`).join(', ')}</div></div><span class="${c.level > x.level ? 'dim' : ''} nowrap">Level ${c.level}, ${dur(c.duration)}</span></div>`).join('')}</details>` : ''}</article>`;
}
export function partRow(i) {
  const h = Math.min(i.n, D.parts[i.id] || 0);
  return `<div class="item small ${h >= i.n ? 'have' : ''}">${icon(i.item)}<div>${esc(D.M.item(i.item))}${i.fir ? ' <span class="tag warn">found in raid</span>' : ''}</div><span class="cnt"><button data-a="part" data-id="${i.id}" data-d="-1" aria-label="Less">−</button><input class="n ${i.n > 9999 ? 'wide' : ''}" inputmode="numeric" data-a="partset" data-id="${i.id}" data-n="${i.n}" value="${h}" aria-label="Count">/${num(i.n)}<button data-a="part" data-id="${i.id}" data-d="1" aria-label="More">+</button><button data-a="part" data-id="${i.id}" data-d="all" aria-label="Complete">✓</button></span></div>`;
}
export const partOf = id => { for (const s of D.M.hideout) for (const l of s.levels) for (const i of l.items) if (i.id === id) return { s, l, i }; };
const setPart = (id, v) => { const p = partOf(id), n = Math.max(0, Math.min(p.i.n, v)); edit(`${D.M.item(p.i.item)} for ${p.s.name}: ${num(n)} of ${num(p.i.n)}`, [['parts', id, n || undefined]], false); };
const setLevel = (id, v) => { const s = D.M.hideout.find(h => h.id === id); edit(`${s.name} to level ${v}`, [['hide', id, v]]); toast(`${s.name} to level ${v}`, true); };

export const act = {
  storyretry: (d, e, r) => { story.list = null; story.error = ''; loadStory().finally(() => r()); r(); },
  stf: (d, e, r) => { (S.view.story ??= {}).f = d.v; r('save'); },
  chstart: (d, e, r) => { const c = chap(d.c); edit(`Story: ${c.name} started`, [['story', c.id, { ...marksOf(c), _start: Date.now() }]]); toast(`${c.name} started`, true); r('calc'); },
  chdone: (d, e, r) => { const c = chap(d.c); edit(`Story: ${c.name} completed`, [['story', c.id, { ...marksOf(c), _done: Date.now() }]]); toast(`${c.name} completed`, true); r('calc'); },
  chreset: (d, e, r) => { const c = chap(d.c); edit(`Story: ${c.name} reset`, [['story', c.id, undefined], ['skip', c.id, undefined]], false); toast(`${c.name} reset`, true); r('calc'); },
  // Alles bis zu diesem Ziel abhaken; optionale Ziele und nicht gewaehlte Wege bleiben, wie sie sind.
  storyto: (d, e, r) => {
    const c = chap(d.c), m = { ...marksOf(c) }, end = c.steps.findIndex(x => x.key === d.s), g = c.steps[end].group;
    for (const x of c.steps.slice(0, end + 1)) if (!x.opt && !m[x.key] && (!x.group || x.group === g || P.branchState(c, marksOf(c), skipOf(c), x.group) === 'yes')) m[x.key] = Date.now();
    edit(`Story ${c.name}: up to ${c.steps[end].text}`, [['story', c.id, m]]); toast(`${c.name}: ticked up to this objective`, true); r('calc');
  },
  casekept: (d, e, r) => { const x = P.caseRoute(story.list, !!d.v, per('story'), per('skip')), t = d.v ? 'Armored case kept' : 'Armored case given to Prapor'; edit(`Story: ${t}`, [['story', 'falling-skies', x.marks], ['skip', 'the-ticket', x.skip]]); toast(t, true); r('calc'); },
  route: (d, e, r) => { const c = chap(d.c), s = { ...ownSkip(c) }, v = d.v === 'no' ? 1 : 'y'; if (s[d.g] === v) delete s[d.g]; else s[d.g] = v; edit(`Story path in ${c.name}`, [['skip', c.id, s]], false); r('calc'); },
  hmode: (d, e, r) => { vw().tab = d.v; r('save'); }, hplan: (d, e, r) => { vw().tab = 'plan'; addGoal(d.id); r('save'); scrollTo(0, 0); },
  hgoaldel: (d, e, r) => { vw().goals = goals().filter(g => g.id !== d.id); r('save'); }, hgoalclear: (d, e, r) => { vw().goals = []; r('save'); },
  hf: (d, e, r) => { vw().f = d.v; r('save'); }, build: (d, e, r) => { setLevel(d.id, D.hideout[d.id].level + 1); r('calc'); },
  part: (d, e, r) => { const p = partOf(d.id); setPart(d.id, d.d === 'all' ? p.i.n : (D.parts[d.id] || 0) + +d.d); r('calc'); },
};
export const parseNum = s => { const n = parseFloat(String(s).replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
export const chg = {
  story: (d, e, r) => { const c = chap(d.c), m = { ...marksOf(c) }, s = c.steps.find(x => x.key === d.s); if (e.checked) m[d.s] = Date.now(); else delete m[d.s]; edit(`Story ${c.name}: ${s?.text || 'objective'}${e.checked ? '' : ' reopened'}`, [['story', c.id, m]], e.checked); if (e.checked) toast(`Done: ${s?.text || 'objective'}`, true); r('calc'); },
  ending: (d, e, r) => { edit(`Story ending: ${e.value || 'undecided'}`, [['story', '_ending', e.value || undefined]], false); r('calc'); },
  // Gespeichert wird nur die Abweichung zum berechneten Ansehen, damit spaetere Quests weiter mitzaehlen.
  rep: (d, e, r) => { const v = parseNum(e.value); if (v !== null) { const o = Math.round((v - (D.autoRep[d.t] || 0)) * 1000) / 1000; edit(`Reputation with ${traderName(d.t)}: ${num(v)}`, [['rep', d.t, o || undefined]], false); } r('calc'); },
  tl: (d, e, r) => { edit(`${traderName(d.t)} to LL${e.value}`, [['traders', d.t, +e.value]], false); r('calc'); },
  hgoal: (d, e, r) => { addGoal(e.value); r('save'); }, hgoallv: (d, e, r) => { goals().find(g => g.id === d.id).v = +e.value; r('save'); },
  hlevel: (d, e, r) => { setLevel(d.id, +e.value); r('calc'); }, partset: (d, e, r) => { setPart(d.id, parseNum(e.value) || 0); r('calc'); },
};
export { seg, pref, rewards };
