// Ansicht "Naechster Raid": Rangliste, Karte mit nummerierten Orten, Route, Packliste, Live-Position.
import * as L from './logic.js';
import { S, D, ui, per, mode, mpref, pref, edit, gymDue, shots, save, story, squad, mateOf, teamList, elsewhere, nextRaid, btrNow, sawBtr, MAPPREFS } from './core.js';
import { ROUTES } from './btrlive.js';
import { MAPS } from './maps.js';
import { mountMap, pinColor, PALETTES, typeName, floorAt } from './mapview.js';
import { chapterPhase, activeSteps, gameClock } from './progress.js';
import * as G from './v_figs.js';
import { finder } from './v_find.js';
import { condition, viewStops, viewCase } from './v_profile.js';
import { $, esc, many, num, when, icon, objRow, star, questInfo, traderName, avatar, ext, opt, badge, mateRow, agoTag, ago, dot, toast, STATUS } from './ui.js';

const planOf = key => (D.live?.key === key && D.livePlan) || D.rank.find(r => r.key === key);
const shown = q => !q || !mpref('hide').includes(q.id);
export const raidKey = () => (ui.map && D.rank.some(r => r.key === ui.map) && ui.map) || (S.prefs.autoMap !== 'off' && D.live && D.livePlan && D.live.key) || D.rank[0]?.key;
const short = k => MAPS[k].name.replace(/^The /, '').replace(' of Tarkov', '');

const inPhase = f => (story.list || []).filter(c => chapterPhase(c, story.list, per('story'), per('skip')) === f);
/** Story-Schritte, die gerade dran sind und auf dieser Karte spielen. */
export const storyHere = key => inPhase('active').flatMap(c => activeSteps(c, per('story')[c.id], per('skip')[c.id]).steps.filter(s => s.maps.includes(key)).map(s => ({ c, s })));
/** Orte dieser Karte, an denen sich ein noch nicht begonnenes Kapitel starten laesst. */
export const startsHere = key => inPhase('start').flatMap(c => c.starts.filter(p => p.map === key).map((p, i) => ({ id: `sp:${c.id}:${i}`, kind: 'start', n: '✦', p: p.p, near: p.near, c, hint: p.hint, alts: [], areas: [], color: '', title: `Start of ${c.name}: ${p.hint}` })));
/** Story-Orte dieser Karte; Ziele am selben Ort teilen sich eine Markierung. */
export function storySpots(key) {
  const out = [];
  for (const x of storyHere(key)) for (const spot of x.s.spots) {
    if (spot.map !== key) continue; let g = out.find(o => Math.hypot(o.p.x - spot.p.x, o.p.z - spot.p.z) < 8 && Math.abs(o.p.y - spot.p.y) < 6);
    if (!g) out.push(g = { id: `st:${spot.p.x},${spot.p.z}`, n: '✦', p: spot.p, near: spot.near, alts: [], areas: [], steps: [] });
    g.steps.push({ ...x, hint: spot.hint }); if (spot.area) g.areas.push(spot.area);
  }
  for (const g of out) { g.kind = 'story'; g.color = '#c9a6e8'; g.title = 'Story: ' + g.steps.map(x => x.s.text).join('; '); }
  return out;
}
export const openSpot = (step, map) => { const s = step.spots.find(x => x.map === map), g = s && storySpots(map).find(o => o.steps.some(x => x.s === step)); ui.pop = g ? { id: g.id, n: g.n, p: g.p, map } : null; };
const storyRow = ({ c, s }, hint, badge = '<span></span>', name = true) => `<label class="obj step"><input type="checkbox" data-a="story" data-c="${c.id}" data-s="${esc(s.key)}"><span class="t">${esc(s.text)}${s.opt ? ' <span class="dim">(optional)</span>' : ''}<span class="small dim block">${[name && c.name, hint].filter(Boolean).map(esc).join(' · ')}</span></span>${badge}</label>`;

/* ---------- Nummern ---------- */
const SAME = 3.5; // Meter: Ziele einer Quest so nah beieinander teilen sich eine Nummer
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < SAME;
/** Alle offenen Ziele einer Quest auf dieser Karte, auch die der Mitspieler. */
const objsOf = c => [...new Set([...c.parts, ...c.mates.flatMap(m => m.parts)].map(x => x.o))];
const mine = (c, o) => c.parts.some(x => x.o === o);
const doers = (c, os) => c.mates.filter(m => m.parts.some(x => os.includes(x.o))).map(m => mateOf(m.id)).filter(Boolean);
const people = l => l.map(m => `<span class="nowrap">${dot(m)}${esc(m.name)}</span>`).join(' ');
/** Laufweg der Route ohne ausgeblendete Quests, auf Wunsch mit Figuren-Fundorten. */
const wayOf = (p, key) => G.wayOf(p, key, shown);
/** Station der Route fuer einen Pflichtschritt der Story; dieselbe Markierung wie sonst, nur mit Nummer. */
const taleGroup = (key, s) => { const g = [...storySpots(key), ...startsHere(key)].find(g => Math.hypot(g.p.x - s.p.x, g.p.z - s.p.z) < 8 && (g.steps ? g.steps.some(x => x.s === s.stop.story.s) : g.c === s.stop.story.c)); return g && { ...g, kind: 'main', story: true, q: null, exit: false, objs: [], mates: [], mine: true }; };
/** Orte aller Quests dieser Karte: erst die Route, dann die optionale Route ueber die uebrigen Quests, zuletzt die Ausgaenge. Abschuesse in Gebieten stehen mit Pistole daneben, ohne Nummer. */
export function groupsOf(p, key) {
  const out = [], rest = p.rest.filter(c => shown(c.q));
  const put = (q, o, at, pts, kind) => {
    const exit = L.isExit(o); let g = out.find(x => x.q === q && x.kind === kind && x.exit === exit && near(x.p, at)); if (!g) out.push(g = { id: q.id + o.id, q, p: at, kind, exit, objs: [], alts: [], areas: [] });
    if (!g.objs.includes(o)) { g.objs.push(o); g.areas.push(...(o.areas[key] || [])); g.alts.push(...pts.filter(x => x !== at)); }
  };

  const way = wayOf(p, key).order, last = way.filter(s => !L.isExit(s.stop.o)).pop(), more = L.route(rest.flatMap(c => c.stops), last?.p).order;
  for (const exit of [false, true]) for (const [l, kind] of [[way, 'main'], [more, 'rest']]) for (const s of l) if (s.stop.fig) { if (!exit) out.push(G.figGroup(s.stop.fig)); } else if (s.stop.story) { const g = !exit && taleGroup(key, s); if (g && !out.some(x => x.id === g.id)) out.push(g); } else if (L.isExit(s.stop.o) === exit) put(s.stop.q, s.stop.o, s.p, s.stop.points, kind);
  const all = [...p.picks.filter(c => shown(c.q)), ...rest];
  for (const c of all) for (const o of objsOf(c)) { const pts = o.points[key] || o.extra[key]; if (!L.isStop(o) && pts?.length) put(c.q, o, pts[0], pts, 'kill'); }
  let n = 0; for (const g of out) { if (g.fig || g.story) { g.n = ++n; continue; } const c = all.find(x => x.q === g.q); g.n = g.kind === 'kill' ? '' : ++n; g.mine = g.objs.some(o => mine(c, o)); g.mates = doers(c, g.objs); if (!g.mine) g.ring = g.mates[0]?.color; else if (mpref('ownRing')) g.ring = mpref('ownColor'); }
  out.forEach(g => { if (g.fig || g.story) return; g.alts = g.alts.filter((a, j, l) => !out.some(x => x.q === g.q && near(x.p, a)) && l.findIndex(b => near(a, b)) === j).slice(0, 12); g.title = `${g.q.name}: ${g.objs.map(o => o.text).join('; ')}${g.mates.length ? ` (${g.mine ? 'with' : 'for'} ${g.mates.map(m => m.name).join(', ')})` : ''}`; });
  return out;
}
/** Nummer je Ziel; negativ = nicht auf der Route, 'gun' = Gebiet, 'map' = ueberall auf der Karte. */
const numbers = gs => { const n = {}; for (const g of gs) for (const o of g.objs) n[o.id] ??= g.kind === 'kill' ? 'gun' : g.kind === 'rest' ? -g.n : g.n; return n; };

/* ---------- Nur dieser Raid ---------- */
const skipBtn = q => (D.values[q.id] ? `<button class="mini" data-a="rskip" data-q="${q.id}" title="Leave this quest out until your next raid is over">Not this raid</button>` : '');
function exitName(key, p) {
  const i = D.M.info[key], d = x => (x.position ? Math.hypot(x.position.x - p.x, x.position.z - p.z) : 1e9), all = [...i.extracts.map(e => [d(e), () => D.M.exitName(e.name)]), ...i.transits.map(t => [d(t), () => D.M.mapText(t.description)])].sort((a, b) => a[0] - b[0]);
  return all[0]?.[0] < 6 ? all[0][1]() : 'Exit';
}
/** Bedingung eines Ausgangs: Name und Hinweis fuer die Packliste, alles zusammen als kurzer Text. */
const tollName = t => t.name || (t.transit ? D.M.mapText(t.transit) : D.M.exitName(t.ext));
const tollSub = t => `For the exit ${esc(tollName(t))}${t.quests?.size ? ` (${esc([...t.quests].join(', '))})` : ''}${t.note ? `<br>${esc(t.note[0].toUpperCase() + t.note.slice(1))}` : ''}${orKey(t)}`;
const tollText = l => l.map(t => (t.n > 1 ? num(t.n) + '× ' : '') + [t.id, ...t.or].map(i => D.M.item(i)).join(' or ')).join(', ');
const tollAt = (key, p) => L.exitNeeds(L.exitAt(D.M.info[key], p));
/** Auswahl des Ausgangs, sobald Quests verschiedene verlangen. */
function exitBox(p) {
  if (p.exits.length < 2) return '';
  const line = e => [...e.quests.map(q => esc(q.name)), ...e.mates.filter(q => !e.quests.includes(q)).map(q => `${esc(q.name)} (teammate)`)].join(', ');
  const row = (v, on, name, sub) => `<label class="row"><input type="radio" name="rexit" data-a="rexit" data-m="${p.key}" value="${v}" ${on ? 'checked' : ''}><span>${name}<span class="small dim block">${sub}</span></span></label>`;
  return `<div class="panel" id="exits"><h2>Exit</h2><p class="small dim">Your quests need different exits, but you can only take one per raid. The choice applies until your next raid is over.</p>${row('', !p.chosen, 'Automatic', `Most progress: ${esc(exitName(p.key, p.exit.p))}`)}${p.exits.map(e => row(e.id, p.chosen && e === p.exit, esc(exitName(p.key, e.p)), line(e) + (tollAt(p.key, e.p).length ? `<br>Needs: ${esc(tollText(tollAt(p.key, e.p)))}` : ''))).join('')}</div>`;
}
function skipBox() {
  const l = Object.keys(nextRaid().skip).map(id => D.M.quests[id]).filter(Boolean); if (!l.length) return '';
  return `<div class="panel" id="skipped"><h2>Not this raid (${l.length})</h2><p class="small dim">Back automatically when your next raid is over.</p>${l.map(q => `<div class="lrow"><span>${esc(q.name)}</span><button class="mini" data-a="rback" data-q="${q.id}">Bring back</button></div>`).join('')}${l.length > 1 ? '<p class="acts"><button data-a="rback">Bring all back</button></p>' : ''}</div>`;
}

/** Wer ist gerade wo? Nur im Team sichtbar. */
export function whereIs(m) {
  if (!m.on) return `offline, last seen ${agoTag(m.seen)}`; if (m.mode !== mode()) return 'plays another game mode'; if (!m.map) return 'not in a raid';
  const b = D.me && D.live?.key === m.map && m.me && !elsewhere(m) ? L.bearing(D.me, m.me) : null, h = b ? Math.round(b.up) : 0;
  return `${esc(MAPS[m.map].name)}${elsewhere(m) && D.live?.key === m.map ? ' (another raid)' : ''}${b ? `, <b>${Math.round(b.meters)} m ${b.dir}</b>${Math.abs(h) >= 4 ? `, ${Math.abs(h)} m ${h > 0 ? 'higher' : 'lower'}` : ''}` : ''}, ${m.me ? agoTag(m.me.t) : 'no screenshot yet'}`;
}
const teamBar = key => (S.room.code ? `<div class="teambar"><button class="link" data-a="tab" data-t="team">Team</button>${squad.list.map(m => `<span>${dot(m)}<b>${esc(m.name)}</b> <span class="small dim">${whereIs(m)}</span>${m.on && m.map && m.map !== key && D.keys.includes(m.map) && m.mode === mode() ? ` <button class="mini" data-a="map" data-m="${m.map}">Show</button>` : ''}</span>`).join('') || '<span class="small dim">Nobody else is connected yet.</span>'}<label class="small"><input type="checkbox" data-a="tplan" ${S.room.plan !== false ? 'checked' : ''} ${S.room.quests ? '' : 'disabled'}> Plan together</label></div>` : '');

/** Woher das Tool weiss, dass die Quest offen ist; hilft, wenn der Stand nicht zum Spiel passt. */
function since(q) {
  const b = D.base[q.id]; if (b?.s !== 'active') return ''; const day = new Date(b.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return ' · ' + (b.src === 'log' ? `<span title="According to your logs. The logs show no hand-in since then.">accepted ${day}</span>` : b.src === 'manual' ? `marked active by you ${day}` : '<span title="Not in your logs, concluded from another quest.">assumed active</span>');
}

/** Was der Modus "Prestige" gerade bevorzugt und was fuer das naechste Prestige noch fehlt. */
function viewAim() {
  if (S.goal !== 'prestige') return ''; const a = D.ctx.aim;
  if (!a) return '<p class="small dim">You have reached the highest known prestige. Quests are ranked as in “Unlock quests”.</p>';
  const open = a.conditions.map(condition).filter(c => !c.ok), key = raidKey(), away = D.storyNow.filter(x => !(x.s ? x.s.maps : x.ask ? [] : x.c.starts.map(p => p.map)).includes(key));
  const row = x => (x.s ? storyRow(x, x.s.maps.length ? x.s.maps.map(m => MAPS[m].name).join(', ') : 'outside of raids') : `<div class="obj step"><span></span><span class="t">${x.ask ? `${esc(x.c.name)}: choose what applies to you` : `Start ${esc(x.c.name)}`}<span class="small dim block"><button class="link" data-a="chapter" data-c="${x.c.id}">Open chapter</button></span></span><span></span></div>`);
  return `<p class="small dim">${S.merge ? `The route has what prestige ${a.v} requires, its quests and the main story, plus all optional quests${a.short ? `, which help you reach level ${a.level}` : ''}.` : `The route only has what prestige ${a.v} requires: its quests and the main story. Everything else is on the optional route${a.short ? ` and helps you reach level ${a.level}` : ''}.`}</p>${a.story.length && !story.list ? '<p class="small dim">Story steps are loading …</p>' : ''}${away.length ? `<details class="small" data-key="aimstory" open><summary>Required story steps not on this map (${away.length})</summary>${away.map(row).join('')}</details>` : ''}<details class="small" data-key="aim"><summary>Still open for prestige ${a.v} (${open.length})</summary>${open.map(c => `<div class="lrow"><span>${c.quest ? `<button class="link" data-a="goto" data-q="${c.quest}">${esc(c.text)}</button>` : c.chapter ? `<button class="link" data-a="chapter" data-c="${c.chapter}">${esc(c.text)}</button>` : esc(c.text)}</span><span class="small dim">${esc(c.sub || '')}</span></div>`).join('')}</details>`;
}

export function view() {
  const best = D.rank[0], key = raidKey(), p = planOf(key);
  if (!p) return viewCase() + viewStops() + '<p class="empty">All maps are ignored. Allow at least one in the settings.</p>';
  const max = best.score || 1, no = D.ctx.without, pack = L.packList(p, D.prog, no), optPack = L.packList({ key, picks: p.rest }, D.prog, no), more = viewPack(p, { ...optPack, keys: optPack.keys.filter(x => !pack.keys.some(y => y.id === x.id)), exit: optPack.exit.filter(x => !pack.exit.some(y => y.id === x.id)) }, true), twice = new Map(optPack.keys.map(x => [x.id, [...x.quests].filter(q => !pack.keys.find(y => y.id === x.id)?.quests.has(q))])), extra = optionals(p, [pack, optPack]), info = D.M.info[key], way = wayOf(p, key), gs = groupsOf(p, key), figs = G.figKeys(way, key), figKeys = figs.keys.filter(x => !pack.keys.some(y => y.id === x.id)), nums = numbers(gs), nr = o => nums[o.id] || 'map';
  D.series ||= L.planSeries(D.ctx, D.base, D.prof, S.goal, per('pins', []), D.keys, 6);
  const anyActive = Object.values(D.st).some(x => x.s === 'active'), isBest = key === best.key && best.score > 0;
  const clock = gameClock(Date.now(), D.clock), onWay = x => p.story.some(t => t.s === x.s), here = storyHere(key).filter(x => !onWay(x)), starts = startsHere(key), side = mpref('side'), goon = D.M.goons[key], srv = D.live?.key === key && D.live.srv;
  const rowHere = (x, n, name = true) => storyRow(x, '', x.s.spots.some(p => p.map === key) ? `<button class="no story" data-a="spop" data-c="${x.c.id}" data-s="${esc(x.s.key)}" title="Show on the map" aria-label="Show on the map">${n || '✦'}</button>` : '<span class="no none" title="No exact location known">–</span>', name);
  const first = c => Math.min(999, ...objsOf(c).map(o => Math.abs(nums[o.id]) || 999)), sort = l => l.slice().sort((a, b) => first(a) - first(b));
  const mateCard = c => `<article class="quest" id="rq-${c.q.id}"><h3>${esc(c.q.name)}</h3><p class="small dim">Quest of ${people(doers(c, objsOf(c)))}</p>${objsOf(c).map(o => mateRow(o, nr(o), mateOf(c.mates.find(m => m.parts.some(x => x.o === o))?.id)?.prog)).join('')}${questInfo(c.q)}</article>`;
  const card = c => { if (!c.mine) return mateCard(c); const s = D.st[c.q.id].s, w = doers(c, objsOf(c)), v = D.values[c.q.id]; return `<article class="quest" id="rq-${c.q.id}"><div class="qhead"><h3>${esc(c.q.name)}</h3><span class="nowrap">${s === 'active' ? `<button class="mini" data-a="set" data-q="${c.q.id}" data-s="done" title="Mark the whole quest as completed">✓ Quest</button>` : ''}${skipBtn(c.q)}${star(c.q)}</span></div>
    <p class="small dim">${esc(traderName(c.q.trader))}${since(c.q)}${v?.unlocks ? ` · leads to ${many(v.unlocks, 'quest', 'quests')}` : ''}${s === 'available' ? ' <span class="tag warn">accept first</span>' : ''}${c.finishes ? ` <span class="tag ok">${c.needsItems ? 'raid part completable' : 'completable'}</span>` : ''}${shown(c.q) ? '' : ' <span class="tag">hidden on the map</span>'}${w.length ? ` · with ${people(w)}` : ''}</p>${c.parts.map(x => objRow(x.o, nr(x.o))).join('')}${objsOf(c).filter(o => !mine(c, o)).map(o => mateRow(o, nr(o), w[0]?.prog)).join('')}${c.any.map(o => objRow(o, 'map')).join('')}${c.other.map(o => `<p class="small dim">Needs another exit: ${esc(o.text)}</p>`).join('')}${c.lack.map(x => `<p class="small dim">Left out without ${esc(D.M.item(x.item))}: ${esc(x.o.text)}</p>`).join('')}${questInfo(c.q)}</article>`; };
  const taleNo = t => gs.find(g => g.story && (t.s ? g.steps?.some(x => x.s === t.s) : g.c === t.c)), taleRow = t => { const g = taleNo(t); return t.s ? rowHere(t, g?.n, false) : `<div class="obj step startrow"><span></span><span class="t">Start this chapter<span class="small dim block">${esc(g?.hint || '')}</span></span>${g ? `<button class="no story" data-a="sstart" data-c="${t.c.id}" data-m="${key}" data-i="${g.id}" title="Show on the map" aria-label="Show on the map">${g.n}</button>` : '<span></span>'}</div>`; };
  const tales = [...new Set(p.story.map(t => t.c))].map(c => `<article class="quest"><div class="qhead"><h3>Story: ${esc(c.name)}</h3><button class="mini" data-a="chapter" data-c="${c.id}">Open chapter</button></div><p class="small dim">Required for prestige ${D.ctx.aim?.v}</p>${p.story.filter(t => t.c === c).map(taleRow).join('')}</article>`).join('');
  const theirs = p.picks.filter(c => !c.mine).length;
  return `${viewCase()}${viewStops()}${teamBar(key)}${anyActive ? '' : '<div class="panel note">No active quest known yet. Under “Quests”, mark what you have accepted. After that the logs take over.</div>'}
  <nav class="maps" aria-label="Map ranking">${D.rank.map(r => `<button class="${r.key === key ? 'on' : ''} ${r.score ? '' : 'zero'}" data-a="map" data-m="${r.key}" aria-pressed="${r.key === key}" title="${esc(MAPS[r.key].name)}: ${[r.story.length ? many(r.story.length, 'story step', 'story steps') : '', r.picks.length ? `${many(r.picks.length, 'quest', 'quests')}, ${r.finishes.length} completable` : ''].filter(Boolean).join(', ') || (r.score ? 'only optional quests' : 'nothing to do')}"><span class="mn">${esc(short(r.key))}</span><span class="ms">${r.score ? Math.round(100 * r.score / max) : '–'}</span><i style="width:${100 * r.score / max}%"></i></button>`).join('')}</nav>
  <div class="rhead"><h1>${esc(MAPS[key].name)}</h1><span class="tag ${D.live?.key === key ? 'ok' : isBest ? 'warn' : ''}">${D.live?.key === key ? 'You are in this raid' : isBest ? 'Best choice now' : 'Selected map'}</span>
    <span class="small dim">In game <span id="clock">${clock.join(' or ')}</span> · ${info.minutes} min${info.players ? ` · ${esc(info.players)} players` : ''}${goon && Date.now() - goon < 6048e5 ? ` · Goons last seen ${when(goon)}` : ''}${srv ? ` · Server ${esc(S.prefs.privacy ? srv.split('-')[0] : srv.split(' ')[0])}` : ''}</span>
    <span class="facts"><span><b>${p.picks.length}</b> quests${theirs ? ` (${theirs} of teammates)` : ''}${p.story.length ? ` + <b>${p.story.length}</b> story` : ''}${p.rest.length ? ` + ${p.rest.length} optional` : ''}</span><span><b>${p.finishes.length}</b> completable</span><span><b>≈ ${Math.round(p.minutes + way.minutes)}</b> min</span><span><b>${num(Math.round(p.route.meters + way.extra))}</b> m</span>${way.figs.length ? `<span><b>${way.figs.length}</b> figurine spots</span>` : ''}</span></div>
  <div class="plan ${side ? '' : 'wide'}" ${mpref('tall') ? `style="--mh:${mpref('tall')}px"` : ''}>
    <section>${viewGym()}${viewMe(p, key)}${MAPS[key].note ? `<p class="small dim mapnote">${esc(MAPS[key].note)}${MAPS[key].plan ? ` <a href="${MAPS[key].plan}" target="_blank" rel="noopener">In-game floor plan of the lab (wiki)</a>` : ''}</p>` : ''}<div class="map" id="map"></div><div class="mapsize" id="mapsize" role="separator" aria-orientation="horizontal" aria-label="Map height" aria-valuemin="${TALL[0]}" aria-valuemax="${TALL[1]}" tabindex="0" title="Drag to resize the map, double-click for the default size"></div><div class="panel pack"><h2>Required items</h2><p class="small dim">Uncheck what you do not have or do not take. The route then leaves out what needs it.</p><div class="packlist">${viewPack(p, { ...pack, keys: pack.keys.map(x => ({ ...x, later: twice.get(x.id) })) }) || '<p class="dim">Nothing special needed.</p>'}</div>${figKeys.length ? `<h3 class="dim">For the figurine route</h3><div class="packlist">${figKeys.map(x => box(x.id, 1, esc(D.M.item(x.id)), 'Key for ' + esc(x.spots.join('; ')))).join('')}</div>` : ''}${more ? `<h3 class="dim">For the optional route</h3><div class="packlist">${more}</div>` : ''}${extra.html ? `<h3 class="dim">Optional objectives</h3><p class="small dim">Not needed to complete the quest and not part of the route.</p><div class="packlist">${extra.html}</div>` : ''}${viewLack([...p.lack, ...extra.lack, ...figs.lack])}${viewMates(p)}</div>${legend(p)}</section>
    <button class="sidebtn" data-a="side" aria-expanded="${side}" title="${side ? 'Hide the quest menu' : 'Show the quest menu'}">${side ? '›' : `<span>‹ Quests (${p.picks.length + p.rest.length})</span>`}</button>
    <aside class="side" data-m="${key}" ${side ? '' : 'hidden'}>
      <div class="goal"><span class="seg">${[['unlock', 'Unlock quests'], ['xp', 'Experience'], ['prestige', 'Prestige']].map(([k, n]) => `<button data-a="goal" data-g="${k}" class="${S.goal === k ? 'on' : ''}" aria-pressed="${S.goal === k}">${n}</button>`).join('')}</span>${viewAim()}<label class="small"><input type="checkbox" data-a="avail" ${S.available ? 'checked' : ''}> Include quests not accepted yet</label><label class="small" title="Puts every quest of the optional route on the main route. The map ranking stays the same."><input type="checkbox" data-a="merge" ${S.merge ? 'checked' : ''}> Include optional quests in the route</label>${G.viewFigs(p, key, way, gs)}</div>
      <div class="panel"><h2>Route</h2>${tales + sort(p.picks).map(card).join('') || `<p class="dim">${S.goal === 'prestige' && D.ctx.aim ? `Nothing required for prestige ${D.ctx.aim.v} on this map right now.` : 'No quest progresses here right now.'}</p>`}</div>
      ${p.rest.length ? `<div class="panel"><h2>Optional route</h2><p class="small dim">If you have time left, before you go to the exit.</p>${sort(p.rest).map(card).join('')}</div>` : ''}
      ${exitBox(p)}${skipBox()}
      ${here.length || starts.length ? `<div class="panel"><h2>Story on this map</h2>${here.map(x => rowHere(x)).join('') || '<p class="small dim">No active story step here.</p>'}${starts.length ? `<p class="acts"><button data-a="starts" class="${mpref('start') ? 'on' : ''}" aria-pressed="${!!mpref('start')}">${mpref('start') ? 'Hide' : 'Show'} startable chapters (${new Set(starts.map(x => x.c)).size})</button></p>${mpref('start') ? starts.map(x => `<div class="obj step startrow"><span></span><span class="t">${esc(x.c.name)}<span class="small dim block">${esc(x.hint)}</span></span><button class="no start" data-a="sstart" data-c="${x.c.id}" data-m="${key}" data-i="${x.id}" title="Show on the map" aria-label="Show on the map">✦</button></div>`).join('') : ''}` : ''}</div>` : ''}
      ${p.passive.length ? `<details class="panel" data-key="passive"><summary>Progresses on any map (${p.passive.length})</summary>${p.passive.map(c => `<article class="quest"><div class="qhead"><h3>${esc(c.q.name)}</h3><span class="nowrap">${skipBtn(c.q)}</span></div>${c.objs.map(o => objRow(o)).join('')}</article>`).join('')}</details>` : ''}
    </aside>
  </div>
  <div class="panel" style="margin-top:12px"><h2>The next raids${D.crew.length ? ' as a team' : ''}</h2>${D.series.length ? `<ol class="series">${D.series.map(x => `<li><h3>${esc(MAPS[x.plan.key].name)}</h3><p class="small dim">${many(x.plan.picks.length, 'quest', 'quests')}, ≈ ${Math.round(x.plan.minutes)} min</p>${x.plan.story.length ? `<p class="small">Story: ${x.plan.story.slice(0, 3).map(t => esc(t.s ? t.s.text : 'start ' + t.c.name)).join(', ')}${x.plan.story.length > 3 ? ` and ${x.plan.story.length - 3} more` : ''}</p>` : ''}${x.done.length ? `<p class="small">Done: ${x.done.map(q => esc(q.name)).join(', ')}</p>` : x.plan.picks.length ? `<p class="small">Progress: ${x.plan.picks.slice(0, 3).map(c => esc(c.q.name)).join(', ')}</p>` : ''}${x.unlocked.length ? `<p class="small mark-ok">Unlocks: ${x.unlocked.slice(0, 4).map(q => esc(q.name)).join(', ')}${x.unlocked.length > 4 ? ` and ${x.unlocked.length - 4} more` : ''}</p>` : ''}</li>`).join('')}</ol><p class="small dim" style="margin-top:8px">Assumes the raids succeed and you hand in required items. The order adapts after every raid.</p>` : '<p class="dim">No raid objectives to plan.</p>'}</div>`;
}

/** Vorschau zu einer Markierung auf der Karte. */
function popHtml({ q: id, n, id: gid }) {
  if (!id && gid.startsWith('fg:')) return G.figPop(gid, n);
  if (!id && gid.startsWith('sp:')) {
    const g = startsHere(raidKey()).find(x => x.id === gid); if (!g) return '<button data-close>Close</button>';
    return `<div class="qhead"><div class="ptitle"><h3>Start: ${esc(g.c.name)}</h3><p class="small dim">${g.near ? 'Approximate location, taken from the wiki map' : 'Exact location'}${g.c.starts.length > 1 ? ` · one of ${g.c.starts.length} places` : ''}</p><p class="small">${esc(g.hint)}</p></div><button class="x" data-close aria-label="Close preview">×</button></div><div class="acts"><button class="go" data-a="chstart" data-c="${g.c.id}">Chapter started</button><button data-a="chapter" data-c="${g.c.id}">Open chapter</button>${ext(g.c.url, 'Wiki ↗').replace('class="small"', 'class="btn"')}</div>`;
  }
  if (!id) {
    const g = storySpots(raidKey()).find(x => x.id === gid); if (!g) return '<button data-close>Close</button>'; const ch = [...new Set(g.steps.map(x => x.c))], one = new Set(g.steps.map(x => x.hint)).size === 1;
    return `<div class="qhead"><div class="ptitle"><h3>Story: ${ch.map(c => esc(c.name)).join(', ')}</h3><p class="small dim">${g.near ? 'Approximate location, taken from the wiki map' : 'Exact location'}</p>${one && g.steps[0].hint ? `<p class="small">${esc(g.steps[0].hint)}</p>` : ''}</div><button class="x" data-close aria-label="Close preview">×</button></div>${g.steps.map(x => storyRow(x, one ? '' : x.hint, undefined, ch.length > 1)).join('')}<div class="acts">${ch.map(c => `<button data-a="chapter" data-c="${c.id}">${ch.length > 1 ? esc(c.name) : 'Open chapter'}</button>${ext(c.url, 'Wiki ↗').replace('class="small"', 'class="btn"')}`).join('')}</div>`;
  }
  const q = D.M.quests[id], key = raidKey(), g = groupsOf(planOf(key), key).find(x => x.id === gid), at = g ? g.objs : [], own = !g || g.mine, more = own ? q.objectives.filter(o => !at.includes(o)) : [], keys = q.keys[key] || [];
  return `<div class="qhead"><span class="inline-h">${avatar(q.trader)}</span><div class="ptitle"><h3>${esc(q.name)}</h3><p class="small dim">${n ? n + ' · ' : ''}${esc(traderName(q.trader))}${own ? ` · ${STATUS[D.st[id].s] || ''}` : ''}${q.xp ? ` · ${num(q.xp)} XP` : ''}</p>${g?.mates.length ? `<p class="small">${own ? 'With' : 'Quest of'} ${people(g.mates)}</p>` : ''}</div><button class="x" data-close aria-label="Close preview">×</button></div>
    ${at.map(o => (own ? objRow(o) : mateRow(o, undefined, g.mates[0]?.prog))).join('')}${more.length ? `<p class="small dim psub">Other objectives</p>${more.map(o => objRow(o)).join('')}` : ''}
    ${keys.length ? `<p class="small psub"><span class="dim">Key:</span> ${keys.map(a => a.map(i => esc(D.M.item(i))).join(' or ')).join(', ')}</p>` : ''}${at.flatMap(o => o.toll[key] || []).length ? `<p class="small psub"><span class="dim">For the exit:</span> ${esc(tollText(at.flatMap(o => o.toll[key] || [])))}</p>` : ''}
    <div class="acts"><button class="go" data-a="jump" data-q="${id}">Show in list</button>${ext(q.wiki, 'Wiki ↗').replace('class="small"', 'class="btn"')}${D.st[id].s === 'active' ? `<button data-a="set" data-q="${id}" data-s="done">✓ Quest completed</button>` : ''}${own && D.values[id] ? `<button data-a="rskip" data-q="${id}">Not this raid</button>` : ''}</div>`;
}

/** Quests auf der Karte: einzeln ausblenden, nur eine zeigen, Farbe waehlen. */
const located = (c, key) => objsOf(c).some(o => o.points[key] || o.extra[key]);
function legend(p) {
  const all = [...p.picks, ...p.rest].filter(c => located(c, p.key)), hid = all.filter(c => !shown(c.q)).length, pf = mapPrefs(), objs = c => objsOf(c).filter(o => o.points[p.key] || o.extra[p.key]);
  return `<details class="panel" data-key="legend" style="margin-top:10px"><summary>Quests on the map: ${hid ? `${hid} of ${all.length} hidden` : `all ${all.length} visible`}</summary>
    <div class="filters" style="margin:10px 0"><label>Color shows <select data-a="mpref" data-k="color">${opt('plan', 'Order in the plan', pf.color)}${opt('quest', 'Quest', pf.color)}${opt('type', 'Objective type', pf.color)}</select></label>${pf.color !== 'plan' ? `<label>Palette <select data-a="mpref" data-k="palette">${Object.entries(PALETTES).map(([k, [n]]) => opt(k, n, pf.palette)).join('')}</select></label>` : ''}<button data-a="mshow" data-v="all">Show all</button>${pf.color === 'quest' ? '<button data-a="mshow" data-v="colors">Reset colors</button>' : ''}${teamList().length ? `<label><input type="checkbox" data-a="mprefc" data-k="team" ${pf.team ? 'checked' : ''}> Team objectives</label>` : ''}</div>
    ${all.map(c => `<div class="lrow"><label><input type="checkbox" data-a="mhide" data-q="${c.q.id}" ${shown(c.q) ? 'checked' : ''}> ${esc(c.q.name)}</label><span>${pf.color === 'quest' ? `<input type="color" data-a="mcolor" data-q="${c.q.id}" value="${pinColor(c.q, objs(c)[0], pf)}" aria-label="Color for ${esc(c.q.name)}">` : pf.color === 'type' ? objs(c).map(o => `<i class="sw" style="background:${pinColor(c.q, o, pf)}"></i>${typeName(o.type)}`).filter((x, i, a) => a.indexOf(x) === i).join(' ') : ''}<button class="small" data-a="monly" data-q="${c.q.id}">Only this</button></span></div>`).join('') || '<p class="dim">No objectives with a known location.</p>'}</details>`;
}
export const mapPrefs = () => Object.fromEntries(Object.keys(MAPPREFS).map(k => [k, mpref(k)]));

function viewGym() {
  if (!gymDue()) return ''; const t = S.gym[mode()]?.t;
  return `<div class="gym" role="status"><p><b>Time for the gym!</b> <span>${t ? `Last workout ${when(t)}, the muscle pain should be gone.` : 'Train in your hideout if you have no muscle pain.'}</span></p><span class="nowrap"><button data-a="gym" title="Reminds you again in ${pref('gymHours')} hours, adjustable in the settings">I trained</button><button data-a="gymlater" title="Hides this reminder for 2 hours">Later</button></span></div>`;
}
function viewMe(p, key) {
  if (D.live?.key !== key) return '';
  if (!D.me) return `<div class="nextup"><p>${shots.ok ? 'Press the screenshot key in raid and your position appears on the map.' : 'No screenshot folder found. You can set it in the settings.'}</p></div>`;
  const s = wayOf(p, key).order[0], time = `<span class="small dim">As of ${new Date(D.me.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}, in game ${D.me.clock}</span>`;
  if (!s) return `<div class="nextup"><div><p>No planned objective with a known location left.</p>${time}</div></div>`;
  const b = L.bearing(D.me, s.p), fl = floorAt(key, s.p), o = s.stop.o, h = Math.round(b.up), where = `<p><b>${Math.round(b.meters)} m, ${b.dir}</b>${Math.abs(h) >= 4 ? `, ${Math.abs(h)} m ${h > 0 ? 'higher' : 'lower'}` : ''}${fl && fl !== floorAt(key, D.me) ? `, ${esc(fl)}` : ''} · ${time}</p>`;
  if (s.stop.fig) return `<div class="nextup"><div><p class="small dim">Next: ${many(s.stop.fig.spots.length, 'figurine spot', 'figurine spots')}</p><p>${esc(s.stop.fig.hint)}</p>${where}</div><button class="go" data-a="fseen" data-f="${esc(s.stop.fig.id)}">Checked</button></div>`;
  if (s.stop.story) { const t = s.stop.story; return `<div class="nextup"><div><p class="small dim">Next: Story, ${esc(t.c.name)}</p><p>${esc(t.s ? t.s.text : 'Start this chapter')}</p>${where}</div>${t.s ? `<button class="go" data-a="spop" data-c="${t.c.id}" data-s="${esc(t.s.key)}">Show</button>` : `<button class="go" data-a="chstart" data-c="${t.c.id}">Started</button>`}</div>`; }
  const c = p.picks.find(x => x.q === s.stop.q), own = !c || mine(c, o), w = c ? doers(c, [o]) : [];
  return `<div class="nextup"><div><p class="small dim">Next: ${esc(s.stop.q.name)}${w.length ? ` · ${own ? 'with' : 'for'} ${people(w)}` : ''}</p><p>${esc(o.text)}</p>${where}</div>${own ? `<button class="go" data-a="cnt" data-o="${o.id}" data-d="all">Done</button>` : ''}</div>`;
}

const box = (i, n, name, sub, off) => `<label class="item need ${off ? 'off' : ''}"><b>${n ? num(n) + '×' : ''}</b>${icon(i)}<span>${name}<span class="small dim block">${sub}</span></span><input type="checkbox" data-a="take" data-i="${i}" ${off ? '' : 'checked'} title="${off ? 'Take it along again' : 'Leave it out of the plan'}"></label>`;
/** Abgewaehlte Gegenstaende dieser Karte samt den Quests, die dadurch wegfallen. */
function viewLack(lack) {
  const by = new Map(); for (const x of lack) by.set(x.item, (by.get(x.item) || new Set()).add(x.q.name)); if (!by.size) return '';
  return `<h3 class="dim">Not taking</h3><div class="packlist">${[...by].map(([i, l]) => box(i, 0, esc(D.M.item(i)), `Leaves out: ${[...l].slice(0, 3).map(esc).join(', ')}${l.size > 3 ? ` and ${l.size - 3} more` : ''}`, true)).join('')}</div>`;
}
const orKey = x => (x.or.length ? `<br>or instead: ${x.or.map(i => esc(D.M.item(i))).join(', ')}` : '');
/** Wie viele Gegenstaende nur fuer Quests von Mitspielern noetig sind: [Route, optionale Route]. */
function mateCount(p) {
  const count = l => squad.list.reduce((n, t) => { const picks = l.filter(c => !c.mine).flatMap(c => c.mates.filter(m => m.id === t.id).map(m => ({ q: c.q, parts: m.parts }))), k = L.packList({ key: p.key, picks }, t.prog || {}, new Set(t.without)); return n + k.keys.length + k.bring.length + k.gear.length + k.exit.length; }, 0);
  const a = count(p.picks); return [a, count([...p.picks, ...p.rest]) - a];
}
/** Einblendbar: was die Mitspieler auf dieser Karte brauchen. Bei Abschuessen mit Vorgaben zaehlen Ziel, Stand und alle erlaubten Waffen. */
function viewMates(p) {
  const all = squad.list.filter(m => m.on && m.mode === mode()); if (!all.length) return '';
  const on = mpref('mateItems'), name = i => esc(D.M.item(i)), planned = new Set([...p.picks, ...p.rest].map(c => c.q.id)), [a, b] = mateCount(p);
  const later = new Set(p.rest.map(c => c.q.name)), tag = names => ([...names].every(x => later.has(x)) ? '<div class="mark-warn">Optional route</div>' : '');
  const tile = (i, n, title, sub) => `<div class="item need mate"><b>${n}×</b>${icon(i)}<div>${title}<div class="small dim">${sub}</div></div></div>`;
  const list = g => (g.list.length > 1 ? `<details><summary>${many(g.list.length, g.kind, g.kind + 's')} allowed</summary>${g.list.map(name).join(', ')}</details>` : '');
  const gear = (g, m) => tile(g.id, 1, name(g.id), g.uses.map(({ q, o }) => `<div>${esc(q.name)}: ${esc(o.text)}${o.count > 1 ? ` <b>(${Math.min(o.count, m.prog[o.id] || 0)}/${o.count})</b>` : ''}</div>`).join('') + tag(g.uses.map(u => u.q.name)) + list(g));
  const block = m => {
    if (!m.q) return '<p class="small dim">Does not share quests.</p>'; const k = L.mateNeeds(D.M, m, p.key, planned), alt = x => (x.alt ? ` or ${many(x.alt, 'alternative', 'alternatives')}` : '');
    const h = k.gear.map(g => gear(g, m)).join('') + k.keys.map(x => tile(x.id, 1, name(x.id), `Key for ${esc([...x.quests].join(', '))}${orKey(x)}${tag(x.quests)}`)).join('') + k.bring.map(x => tile(x.id, x.n, name(x.id), esc([...x.quests].join(', ')) + alt(x) + tag(x.quests))).join('') + k.exit.map(x => tile(x.id, num(x.n), name(x.id), tollSub(x) + tag(x.quests))).join('');
    return h ? `<div class="packlist">${h}</div>` : '<p class="small dim">Needs nothing special here.</p>';
  };
  return `<label class="row mates"><input type="checkbox" data-a="mprefc" data-k="mateItems" ${on ? 'checked' : ''}><span>Show what teammates need<span class="small dim block">Weapons, gear, keys and quest items for this map, including quests that work on any map.</span>${a + b && !on ? `<span class="small mark-warn block">Not listed above: ${many(a + b, 'item', 'items')} for teammates’ quests${b ? ` (${b} on the optional route)` : ''}.</span>` : ''}</span></label>${on ? all.map(m => `<h3>${dot(m)}${esc(m.name)}</h3>${block(m)}`).join('') : ''}`;
}
/** Optionale Ziele der eigenen angenommenen und eingeplanten Quests; Schluessel und Ausruestung, die schon oben stehen, nicht doppelt. */
function optionals(p, shown) {
  const skip = nextRaid().skip, ids = [...Object.keys(D.st).filter(id => D.st[id].s === 'active' && !skip[id]), ...[...p.picks, ...p.rest].filter(c => c.mine !== false).map(c => c.q.id)];
  const { pack, lack } = L.optionalNeeds(D.M, ids, D.prog, p.key, D.ctx.without), fresh = k => pack[k].filter(x => !shown.some(s => s[k].some(y => y.id === x.id)));
  return { lack, html: viewPack(p, { ...pack, keys: fresh('keys'), gear: fresh('gear'), exit: fresh('exit') }, true) };
}
function viewPack(p, k, optional) {
  const access = optional || D.ctx.without.has(D.M.info[p.key].accessKeys[0]) ? [] : D.M.info[p.key].accessKeys, row = (i, sub, n = 1) => box(i, n, esc(D.M.item(i)), sub);
  const h = (access.length ? row(access[0], 'Map access' + (access.length > 1 ? `, or ${access.length - 1} alternatives` : '')) : '')
    + k.keys.map(x => row(x.id, 'Key for ' + esc([...x.quests].join(', ')) + (x.later?.length ? `<br>Optional route: ${esc(x.later.join(', '))}` : '') + orKey(x))).join('')
    + k.bring.map(x => row(x.id, esc([...x.quests].join(', ')) + (x.alt ? `, ${x.alt} alternatives` : ''), x.n)).join('')
    + k.gear.map(g => box(g.id, 1, esc(D.M.item(g.id)) + (g.list.length > 1 ? ` <span class="dim" title="${esc(g.list.map(i => D.M.item(i)).join(', '))}">or ${many(g.list.length - 1, 'other', 'others')}</span>` : ''), `${{ weapon: 'Weapon', item: 'Wear', attachment: 'Attachment' }[g.kind]} for ${esc([...new Set(g.uses.map(u => u.q.name))].join(', '))}`)).join('')
    + k.exit.map(x => box(x.id, x.n, esc(D.M.item(x.id)), tollSub(x))).join('')
    // Den Ausgang verlangt nur eine Quest eines Mitspielers: Wer mitgeht, braucht die Sachen auch.
    + (!optional && p.exit && !p.exit.quests.length && p.picks.some(c => c.parts.length || c.mates.some(m => m.parts.some(x => L.isExit(x.o)))) ? tollAt(p.key, p.exit.p).filter(t => !k.exit.some(x => x.id === t.id)).map(t => `<div class="item need mate"><b>${num(t.n)}×</b>${icon(t.id)}<div>${esc(D.M.item(t.id))}<div class="small dim">${tollSub({ ...t, quests: new Set(p.exit.mates.map(q => q.name)) })}<div class="mark-warn">Quest of a teammate, if you leave together</div></div></div></div>`).join('') : '');
  return h;
}

/** Balken unter der Karte: ziehen, Pfeiltasten oder Doppelklick (Standardhoehe). */
const TALL = [360, 3000];
let sizing = null;
function setTall(h) {
  S.map.tall = h && Math.round(Math.min(TALL[1], Math.max(TALL[0], h))); const plan = $('.plan'), bar = $('#mapsize'); if (!plan) return;
  if (h) plan.style.setProperty('--mh', S.map.tall + 'px'); else plan.style.removeProperty('--mh'); bar?.setAttribute('aria-valuenow', Math.round($('#map').offsetHeight));
}
function mountSize(el) {
  const bar = $('#mapsize'); if (!bar) return; bar.setAttribute('aria-valuenow', Math.round(el.offsetHeight)); bar.classList.toggle('on', !!sizing);
  bar.ondblclick = () => { setTall(0); save(); };
  bar.onkeydown = e => { const d = { ArrowDown: 40, ArrowUp: -40 }[e.key]; if (d) setTall(el.offsetHeight + d); else if (e.key === 'Home') setTall(0); else return; e.preventDefault(); save(); };
  bar.onpointerdown = e => {
    if (e.button || sizing) return; e.preventDefault(); bar.focus({ preventScroll: true });
    // Die Seite kann waehrend des Ziehens neu gezeichnet werden, deshalb haengt nichts am Balken selbst.
    const me = sizing = { id: e.pointerId, y: e.clientY, off: e.clientY - el.getBoundingClientRect().bottom, moved: false }, stop = new AbortController(), on = (n, f) => addEventListener(n, f, { signal: stop.signal }); bar.classList.add('on');
    const tick = () => {
      if (sizing !== me) return; const map = $('#map'); if (!map) return end();
      if (me.moved) { const edge = innerHeight - 30; if (me.y > edge && map.offsetHeight < TALL[1]) scrollBy(0, Math.min(24, me.y - edge)); setTall(me.y - me.off - map.getBoundingClientRect().top); }
      requestAnimationFrame(tick);
    };
    const end = () => { if (sizing !== me) return; sizing = null; stop.abort(); $('#mapsize')?.classList.remove('on'); if (me.moved) save(); };
    on('pointermove', x => { if (x.pointerId !== me.id) return; if (Math.abs(x.clientY - me.y) > 2) me.moved = true; if (me.moved) me.y = x.clientY; });
    on('pointerup', x => { if (x.pointerId === me.id) end(); }); on('pointercancel', x => { if (x.pointerId === me.id) end(); }); on('blur', end); requestAnimationFrame(tick);
  };
}

export function mount() {
  const el = $('#map'); if (!el) return; G.mixed(); mountSize(el);
  const key = raidKey(), p = planOf(key), prefs = mapPrefs(), mates = [], live = D.live?.key === key;
  if (prefs.team) for (const t of teamList()) if (!D.crew.includes(t)) for (const id of t.active) { const q = D.M.quests[id]; if (q) for (const o of q.objectives) if (o.points[key] && !(t.prog?.[o.id] >= o.count)) mates.push({ p: o.points[key][0], title: `${t.name}: ${q.name}: ${o.text}`, color: '#8fd18c' }); }
  // Die Vorschau bleibt beim Abhaken offen und schliesst, wenn die Quest fertig ist oder die Karte wechselt.
  const gs = groupsOf(p, key), spots = [...storySpots(key), ...startsHere(key)].filter(s => !gs.some(g => g.story && g.id === s.id)), open = id => spots.some(g => g.id === id && mpref(g.kind)) || gs.some(g => (g.fig || g.story) && g.id === id);
  const friends = squad.list.filter(m => m.on && m.me && m.map === key && m.mode === mode());
  if (ui.pop && (ui.pop.map !== key || (ui.pop.q ? !['active', 'available'].includes(D.st[ui.pop.q]?.s) && !gs.some(g => g.q?.id === ui.pop.q) : !open(ui.pop.id)))) ui.pop = null;
  mountMap(el, key, {
    info: D.M.info[key], M: D.M, prefs, onPref: (k, v) => { S.map[k] = v; save(); if (k === 'start') setTimeout(ui.redraw); },
    friends: friends.map(m => ({ name: m.name, color: m.color, me: m.me, trail: m.trail, other: elsewhere(m), age: ago(m.me.t) })),
    groups: [...gs.map(g => ({ ...g, color: g.fig ? null : g.story ? '#c9a6e8' : pinColor(g.q, g.objs[0], prefs) })), ...spots], others: mates,
    me: live ? D.me : null, trail: live ? D.trail : [], btrLive: live && ROUTES[key] ? btrNow : null, onBtr: p => toast(sawBtr(p) ? 'BTR position noted. Click the stop again to take it back.' : 'BTR sighting removed'), find: finder(key), onSeek: k => { ui.map = k; ui.pop = null; ui.redraw(); }, pop: ui.pop, popHtml, onPop: x => { ui.pop = x && { ...x, map: key }; },
  });
}

export const act = {
  ...G.act,
  gym: (d, el, r) => { edit('Gym workout', [['gym', 't', Date.now()]], false); toast(`Workout noted, next reminder in ${pref('gymHours')} hours`, true); r('save'); }, gymlater: (d, el, r) => { per('gym').later = Date.now() + 72e5; r('save'); },
  rskip: (d, el, r) => { ui.map = raidKey(); nextRaid().skip[d.q] = Date.now(); ui.pop = null; r('calc'); }, rback: (d, el, r) => { const n = nextRaid(); if (d.q) delete n.skip[d.q]; else n.skip = {}; r('calc'); },
  side: (d, el, r) => { S.map.side = !mpref('side'); r('save'); }, starts: (d, el, r) => { S.map.start = !mpref('start'); r('save'); },
  sstart: (d, el, r) => { ui.map = d.m; S.map.start = true; const g = startsHere(d.m).find(x => (d.i ? x.id === d.i : x.c.id === d.c)); ui.pop = g ? { id: g.id, n: g.n, p: g.p, map: d.m } : null; r('tab', 'raid'); },
  spop: (d, el, r) => { const s = story.list.find(c => c.id === d.c).steps.find(x => x.key === d.s); if (!mpref('story')) { S.map.story = true; save(); } openSpot(s, raidKey()); r(); },
  smap: (d, el, r) => { const s = story.list.find(c => c.id === d.c).steps.find(x => x.key === d.s); ui.map = d.m; openSpot(s, d.m); r('tab', 'raid'); },
  chapter: (d, el, r) => { (S.view.story ??= {}).f = inPhase('start').some(c => c.id === d.c) ? 'start' : 'active'; ui.scroll = 'ch-' + d.c; r('tab', 'story'); const e = document.getElementById('ch-' + d.c); if (e) e.open = true; },
  map: (d, el, r) => { ui.map = d.m; ui.pop = null; r(); }, goal: (d, el, r) => { S.goal = d.g; r('calc'); },
  jump: (d, el, r) => { if (document.fullscreenElement) document.exitFullscreen(); if (!mpref('side')) { S.map.side = true; r('save'); } const e = document.getElementById('rq-' + d.q); if (!e) return; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; e.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); },
  mshow: (d, el, r) => { S.map[d.v === 'colors' ? 'colors' : 'hide'] = d.v === 'colors' ? {} : []; r('save'); },
  monly: (d, el, r) => { const p = planOf(raidKey()), now = mpref('hide').filter(i => ![...p.picks, ...p.rest].some(c => c.q.id === i)); S.map.hide = [...now, ...[...p.picks, ...p.rest].map(c => c.q.id).filter(i => i !== d.q)]; r('save'); },
};
export const chg = {
  ...G.chg,
  // Die Karte bleibt stehen, auch wenn danach eine andere vorn liegt.
  take: (d, el, r) => { ui.map = raidKey(); const w = per('without'); if (el.checked) delete w[d.i]; else w[d.i] = 1; r('calc'); },
  rexit: (d, el, r) => { ui.map = d.m; const e = nextRaid().exit; if (el.value) e[d.m] = [el.value, Date.now()]; else delete e[d.m]; r('calc'); },
  avail: (d, el, r) => { S.available = el.checked; r('calc'); }, merge: (d, el, r) => { ui.map = raidKey(); S.merge = el.checked; r('calc'); }, mpref: (d, el, r) => { S.map[d.k] = isNaN(el.value) || el.value === '' ? el.value : +el.value; r('save'); }, mprefc: (d, el, r) => { S.map[d.k] = el.checked; r('save'); },
  mhide: (d, el, r) => { S.map.hide = mpref('hide').filter(i => i !== d.q); if (!el.checked) S.map.hide.push(d.q); r('save'); }, mcolor: (d, el, r) => { S.map.colors = { ...mpref('colors'), [d.q]: el.value }; r('save'); },
};
export { STATUS };
