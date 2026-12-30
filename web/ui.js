// Gemeinsame HTML-Bausteine aller Ansichten.
import * as C from './core.js';
import { S, D, per, pref, left } from './core.js';
import { MAPS } from './maps.js';
import { loadWiki, wikiHtml } from './wiki.js';
import { GUN } from './mapview.js';
import { roomOf } from './rooms.js';
const PAIR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5.500 7.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM1 13.500c0-3 1.800-5 4.500-5s4.500 2 4.500 5zM11 7.500a2.200 2.200 0 1 0-1.300-4 4 4 0 0 1-.4 3.300c.4.400 1 .7 1.700.7zM11.400 13.500H15c0-2.900-1.500-4.800-4-4.800-.5 0-.9.1-1.300.2 1.100 1 1.700 2.600 1.700 4.600z"/></svg>';
const sicon = t => ` <span class="squad" role="img" title="${t}" aria-label="${t}">${PAIR}</span>`;
/** Symbol fuer Ziele, die auch Mitspieler der Gruppe erledigen koennen. */
const squadObj = o => (o.squad ? sicon('Shared: anyone in your group can do this for you') : '');
/** Dasselbe hinter dem Questnamen: mindestens ein Pflichtziel ist teilbar. */
export const squadMark = q => { const l = q.objectives.filter(o => !o.optional), n = l.filter(o => o.squad).length; return n ? sicon(n === l.length ? 'Shared: your group can do every objective for you' : `Shared: your group can do ${n} of ${l.length} objectives for you`) : ''; };

export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = n => (+n || 0).toLocaleString('en-US');
export const many = (n, one, more) => `${num(n)} ${n === 1 ? one : more}`;
export const day = t => new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
export const when = t => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const dur = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`; };
export const STATUS = { active: 'Active', available: 'Available', locked: 'Locked', done: 'Completed', failed: 'Failed' };
export const TAGCLS = { active: 'warn', available: '', locked: '', done: 'ok', failed: 'bad' };
export const icon = i => `<img loading="lazy" alt="" src="https://assets.tarkov.dev/${encodeURIComponent(i)}-icon.webp">`;
export const bar = (v, max, label) => `<div class="meter" role="img" aria-label="${esc(label || `${v} of ${max}`)}"><i style="width:${max ? Math.min(100, 100 * v / max) : 0}%"></i></div>`;
export const seg = (act, cur, opts) => `<span class="seg">${opts.map(([k, n]) => `<button data-a="${act}" data-v="${k}" class="${k === cur ? 'on' : ''}" aria-pressed="${k === cur}">${n}</button>`).join('')}</span>`;
export const opt = (v, n, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(n)}</option>`;
export const prefBox = (k, label, hint) => `<label class="row"><input type="checkbox" data-a="pref" data-k="${k}" ${pref(k) ? 'checked' : ''}><span>${label}${hint ? `<span class="small dim block">${hint}</span>` : ''}</span></label>`;
export const wikiUrl = u => (u && pref('wiki') === 'antifandom' ? u.replace('escapefromtarkov.fandom.com', 'antifandom.com/escapefromtarkov') : u);
export const ext = (url, t) => (url ? `<a class="small" href="${esc(wikiUrl(url))}" target="_blank" rel="noreferrer">${t}</a>` : '');
export const traderName = id => D.M.trader[id]?.name || 'Trader';
export const avatar = id => (D.M.trader[id]?.img ? `<img class="ava" loading="lazy" alt="" src="${esc(D.M.trader[id].img)}">` : '');

export const keyName = k => (k || '').split('+').map(x => ({ ctrl: 'Ctrl', shift: 'Shift', alt: 'Alt' }[x] || x.toUpperCase())).join('+');
let toastT;
export function toast(text, undo) { const t = $('#toast'); t.innerHTML = `<span>${esc(text)}</span>${undo ? '<button data-a="undo">Undo</button>' : ''}`; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 6000); }
export function download(name, text, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

export const ago = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`; };
export const agoTag = t => `<span data-ago="${t}">${ago(t)}</span>`;
export const dot = m => `<i class="sw" style="background:${m.color}"></i>`;

/* ---------- Ziele ---------- */
/** Nummer vor einem Ziel: Zahl, negativ = optionale Route, 'gun' = Gebiet zum Kaempfen, 'map' = ganze Karte. */
export const badge = no => (no === undefined ? '<span></span>' : no === 'map' ? '<span class="no none" title="Anywhere on this map">all</span>' : no === 'gun' ? `<span class="no kill" title="Fight in this area, marked with a pistol on the map">${GUN}</span>` : `<span class="no ${no ? (+no < 0 ? 'rest' : '') : 'none'}">${Math.abs(no) || '·'}</span>`);
/** Raumnummer in Klammern hinter dem Text eines Ziels. */
const room = o => { const r = roomOf(o, D.M.item); return r ? ` <span class="room">(${esc(r)})</span>` : ''; };
/** Ziel eines Mitspielers: nur lesen. */
export const mateRow = (o, no, prog = {}) => `<div class="obj">${badge(no)}<span class="t">${esc(o.text)}${room(o)}${squadObj(o)}</span><span class="small dim">${o.count > 1 ? `${num(prog[o.id] || 0)}/${num(o.count)}` : ''}</span></div>`;
export function objRow(o, no) {
  const n = D.prog[o.id] || 0, done = n >= o.count;
  const ctl = o.count > 1
    ? `<span class="cnt"><button data-a="cnt" data-o="${o.id}" data-d="-1" aria-label="One less">−</button><input class="n" inputmode="numeric" data-a="cntset" data-o="${o.id}" value="${Math.min(n, o.count)}" aria-label="Count">/${num(o.count)}<button data-a="cnt" data-o="${o.id}" data-d="1" aria-label="One more">+</button><button data-a="cnt" data-o="${o.id}" data-d="all" aria-label="Complete objective">✓</button></span>`
    : `<input type="checkbox" data-a="chk" data-o="${o.id}" ${done ? 'checked' : ''} aria-label="Objective done">`;
  return `<div class="obj ${done ? 'done' : ''}" data-row="${o.id}">${badge(no)}<span class="t">${esc(o.text)}${room(o)}${squadObj(o)}${o.fir ? ' <span class="tag warn">found in raid</span>' : ''}${o.optional ? ' <span class="dim">(optional)</span>' : ''}${o.night ? ' <span class="tag">Night</span>' : ''}</span>${ctl}</div>`;
}
export function whyText(w) {
  if (w.k === 'quest') return `“${D.M.quests[w.id].name}” ${w.status.includes('complete') ? 'completed' : w.status.includes('active') ? 'accepted' : 'failed'}`;
  if (w.k === 'level') return `Level ${w.v}`;
  if (w.k === 'trader') return `${traderName(w.id)} loyalty level ${w.v}`;
  if (w.k === 'rep') return `reputation with ${traderName(w.id)} ${w.less ? 'at most' : 'at least'} ${num(w.v)} (estimated: ${num(D.prof.rep[w.id])})`;
  if (w.k === 'unknown') return 'unknown, the data source lists no requirement. If you see the quest in game, choose “Available in game”';
  if (w.k === 'gate') return `more tasks for ${traderName(w.id)} (which ones count is not public). If you see the quest in game, choose “Available in game”`;
  return `from ${new Date(w.t).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`;
}
export const star = q => { const on = per('pins', []).includes(q.id); return `<button class="star ${on ? 'on' : ''}" data-a="pin" data-q="${q.id}" aria-pressed="${on}" title="Work towards this quest" aria-label="Pin quest">${on ? '★' : '☆'}</button>`; };

/* ---------- Belohnungen und Wiki ---------- */
export function rewards(r) {
  const T = i => esc(traderName(i)), I = i => esc(D.M.item(i)), out = [];
  for (const x of r.items || []) out.push(`${icon(x.item)}${x.count > 1 ? num(x.count) + '× ' : ''}${I(x.item)}`);
  for (const x of r.traderStanding || []) out.push(`Reputation with ${T(x.trader)} ${x.standing > 0 ? '+' : ''}${num(x.standing)}`);
  for (const x of r.skillLevelReward || []) out.push(`Skill ${esc(D.M.skill(x.skill))} +${x.level}`);
  for (const x of r.offerUnlock || []) out.push(`${icon(x.item)}New at ${T(x.trader)}, LL${x.level}: ${I(x.item)}`);
  for (const x of r.craftUnlock || []) if (x.item) out.push(`${icon(x.item)}Craft: ${I(x.item)}`);
  for (const x of r.traderUnlock || []) out.push(`Unlocks ${T(x.trader || x)}`);
  for (const x of r.achievement || []) out.push(`Achievement: ${esc(D.M.text((x.id || x) + ' name', 'Achievement'))}`);
  for (const x of r.customization || []) if (x.customizationType !== 'Stub') out.push(`${x.imageLink ? `<img loading="lazy" alt="" src="${esc(x.imageLink)}">` : ''}${esc(D.M.text(x.id + ' Name', x.name?.includes(' Name') || x.name?.includes('/') ? 'Customization' : x.name || 'Customization'))}`);
  return out.map(x => `<span class="rew">${x}</span>`).join('');
}
export function questInfo(q) {
  const s = pref('rewards') ? rewards(q.start) : '', f = (pref('xp') && q.xp ? `<span class="rew">${num(q.xp)} XP</span>` : '') + (pref('rewards') ? rewards(q.finish) : ''), l = rewards(q.fail);
  return `<details data-key="info:${q.id}" data-wiki="${q.id}"><summary class="small">${pref('rewards') ? 'Rewards and guide' : 'Guide'}</summary><div class="info">${s ? `<h4>On accepting</h4><div class="rews">${s}</div>` : ''}${f ? `<h4>Rewards</h4><div class="rews">${f}</div>` : ''}${l ? `<h4>On failure</h4><div class="rews">${l}</div>` : ''}<h4>Guide</h4><div class="wiki">${wikiBody(q)}</div></div></details>`;
}
function wikiBody(q) {
  if (!q.wiki) return '<p class="dim">There is no wiki page for this quest.</p>';
  const h = wikiHtml(q.wiki);
  if (h === undefined) return '<p class="dim">Loading guide from the wiki …</p>';
  return `${h || '<p class="dim">The wiki has no guide text for this.</p>'}<p class="small dim">Source: <a href="${esc(wikiUrl(q.wiki))}" target="_blank" rel="noreferrer">Escape from Tarkov Wiki</a> (CC BY-SA), shortened.</p>`;
}
export async function openWiki(id, url) {
  const q = url ? { wiki: url } : D.M.quests[id]; if (!q?.wiki || wikiHtml(q.wiki) !== undefined) return;
  let html;
  try { await loadWiki(q.wiki); html = wikiBody(q); }
  catch { html = `<p>The wiki page could not be loaded. <a href="${esc(q.wiki)}" target="_blank" rel="noreferrer">Open in browser</a></p>`; }
  document.querySelectorAll(`details[data-wiki="${id}"] .wiki`).forEach(e => { e.innerHTML = html; });
}
export const wikiBlock = (id, url) => `<details data-key="wiki:${id}" data-wiki="${id}" data-url="${esc(url)}"><summary class="small">Guide from the wiki</summary><div class="info wiki">${wikiBody({ wiki: url })}</div></details>`;

/* ---------- Questkarte ---------- */
export const questMaps = q => [...new Set(q.objectives.filter(o => !o.anywhere).flatMap(o => o.maps))];
export const teamOn = q => C.teamList().filter(t => t.active.includes(q.id)).map(t => t.name);
const link = id => { const q = D.M.quests[id]; return q ? `<button class="link" data-a="goto" data-q="${id}">${esc(q.name)}</button> <span class="small dim">${STATUS[D.st[id].s] || 'other faction'}</span>` : ''; };
export function questCard(q, { open = false } = {}) {
  const x = D.st[q.id], maps = questMaps(q), v = D.values[q.id], done = q.objectives.filter(o => !left(o, D.prog)).length, hid = D.hiddenQ.has(q.id), mates = teamOn(q);
  const b = (a, l) => `<button data-a="set" data-q="${q.id}" data-s="${a}">${l}</button>`, keys = Object.entries(q.keys), alt = q.failOn.filter(f => D.M.quests[f.id]);
  const nexts = (D.M.next[q.id] || []), inner = `
    ${x.why.length ? `<p class="small">Missing: ${x.why.map(w => esc(whyText(w))).join('; ')}</p>` : ''}${q.dialogue.length && x.s === 'available' ? `<p class="small dim">May need a conversation with ${q.dialogue.map(t => esc(traderName(t))).join(', ')}.</p>` : ''}
    <details data-key="obj:${q.id}" ${open && !(pref('foldDone') && x.s === 'done') ? 'open' : ''}><summary class="small">${done} of ${many(q.objectives.length, 'objective', 'objectives')} done</summary>${q.objectives.map(o => objRow(o)).join('')}${q.objectives.some(o => o.count > 1 && D.prog[o.id]) ? `<p><button class="link small" data-a="qreset" data-q="${q.id}">Reset counters</button></p>` : ''}</details>
    ${keys.length || (pref('prev') && q.reqs.length) || (pref('next') && nexts.length) || alt.length ? `<details data-key="rel:${q.id}"><summary class="small">Keys and connections</summary><div class="info">${keys.length ? `<h4>Keys</h4>${keys.map(([m, l]) => `<p class="small">${esc(MAPS[m]?.name || m)}: ${l.map(a => a.map(i => esc(D.M.item(i))).join(' or ')).join(', ')}</p>`).join('')}` : ''}${pref('prev') && q.reqs.length ? `<h4>Before</h4>${q.reqs.map(r => `<p>${link(r.id)}</p>`).join('')}` : ''}${pref('next') && nexts.length ? `<h4>After</h4>${nexts.map(i => `<p>${link(i)}</p>`).join('')}` : ''}${alt.length ? `<h4>Fails if you complete</h4>${alt.map(f => `<p>${link(f.id)}</p>`).join('')}` : ''}</div></details>` : ''}
    ${questInfo(q)}
    <div class="acts">${x.s !== 'active' ? b('active', x.s === 'available' ? 'Accepted' : 'Set as active') : ''}${x.s !== 'done' ? b('done', 'Completed') : ''}${x.s === 'locked' ? b('avail', 'Available in game') : ''}${pref('fail') && ['active', 'available'].includes(x.s) ? b('failed', 'Failed') : ''}${['active', 'done', 'failed'].includes(x.s) || x.src === 'confirmed' ? b('open', 'Reset') : ''}<button data-a="chain" data-q="${q.id}">Show chain</button><button data-a="hideq" data-q="${q.id}">${hid ? 'Unhide' : 'Hide'}</button><button data-a="copy" data-t="${esc(location.origin + location.pathname + '#quests/' + q.id)}">Copy link</button>${ext(q.wiki, 'Wiki')}</div>`;
  return `<article class="quest" id="q-${q.id}"><div class="qhead"><h3>${esc(q.name)}${squadMark(q)}</h3><span class="nowrap"><span class="tag ${TAGCLS[x.s]}">${STATUS[x.s] || 'Other faction'}</span>${star(q)}</span></div>
    <p class="small dim">${esc(traderName(q.trader))}${q.level ? `, from level ${q.level}` : ''}${maps.length ? ` · ${maps.map(m => esc(MAPS[m]?.name || m)).join(', ')}` : ' · any location'}${v?.unlocks ? ` · leads to ${many(v.unlocks, 'more quest', 'more quests')}` : ''}${{ inferred: ' · inferred from later quests', excluded: ' · excluded by another quest', manual: ' · set by you', confirmed: ' · confirmed by you' }[x.src] || ''}</p>
    ${pref('labels') && (D.kappa.has(q.id) || D.lk.has(q.id) || q.faction !== 'Any' || mates.length) ? `<p>${D.kappa.has(q.id) ? '<span class="tag">Kappa</span> ' : ''}${D.lk.has(q.id) ? '<span class="tag">Lightkeeper</span> ' : ''}${q.faction !== 'Any' ? `<span class="tag">${esc(q.faction)} only</span> ` : ''}${mates.map(n => `<span class="tag ok">also ${esc(n)}</span>`).join(' ')}</p>` : ''}
    ${pref('collapsed') ? `<details data-key="card:${q.id}"><summary class="small">More</summary>${inner}</details>` : inner}</article>`;
}
