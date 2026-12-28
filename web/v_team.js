// Ansicht "Team": Einladung, Mitspieler, gemeinsame Karten.
import { S, D, ui, squad, mode, pref, MODES } from './core.js';
import { MAPS } from './maps.js';
import { newCode, newId, parseCode } from './relay.js';
import { COLORS, leave, setFocus } from './team.js';
import { whereIs } from './v_raid.js';
import { WEB } from './api.js';
import { $, esc, many, dot, questMaps, toast } from './ui.js';

const share = on => `<label class="row"><input type="checkbox" id="tshare" data-a="tshare" ${on ? 'checked' : ''}><span>Share my quests<span class="small dim block">Needed for planning maps and routes together. Your position is always shared while you are in the team.</span></span></label>`;
const link = () => `${location.origin}${location.pathname}#team/${encodeURIComponent(S.room.code + (S.room.relay ? '@' + S.room.relay : ''))}`;
const give = WEB ? '<section class="panel"><h2>Set up a teammate</h2><ol><li>Create a team and send them the invite link. They need Chrome or Edge on the PC they play on, but no account.</li><li>They choose their Logs and Screenshots folders once, enter a name and join.</li><li>In raid, they press the screenshot key. Every screenshot updates their position.</li></ol></section>' : `<section class="panel"><h2>Set up a teammate</h2><ol><li>Save the tool as a zip file and send it to them. It contains none of your data.</li><li>They unzip it and start “Raid-Planer starten.cmd”. No installation and no account needed.</li><li>They open this page, enter their name and your invite code.</li><li>In raid, they press the screenshot key. Every screenshot updates their position.</li></ol><p class="acts"><button data-a="tpack">Save tool for teammates</button></p></section>`;

function outside() {
  return `<div class="two team"><section class="panel"><h2>Team up</h2><label>Your name in the team<input id="tname" maxlength="24" value="${esc(S.name)}" autocomplete="off"></label>${share(ui.tshare ?? true)}
    <h3>Start a new team</h3><p class="acts"><button class="go" data-a="tcreate">Create team</button></p>
    <h3 style="margin-top:14px">Join with an invite code</h3><label><input id="tcode" value="${esc(ui.invite || '')}" placeholder="RP-…" aria-label="Invite code" autocomplete="off" spellcheck="false"></label><p class="acts"><button data-a="tjoin">Join team</button></p><p id="tmsg" class="small" role="alert"></p>
    <details data-key="trelay"><summary class="small">Use your own relay</summary><label class="small">Address of an MQTT server over WebSocket, only for new teams<input id="trelay" placeholder="wss://"></label></details></section>
    <div>${give}<section class="panel"><h2>What gets sent</h2><p class="small dim">Name, level, game mode, current raid map and position. With shared quests also your open quests and their progress. Account number, folders and logs stay on your PC.</p><p class="small dim" style="margin-top:6px">The data is encrypted before it leaves your PC and passes through two free public relays (EMQX and HiveMQ). Only people with the invite code can read it, so share the code only with your team.</p></section></div></div>`;
}
/** Wer beim gemeinsamen Planen mehr zaehlt. */
function focusBox() {
  const f = S.room.focus || { m: 'equal' }, off = !S.room.quests || S.room.plan === false, all = squad.list.filter(m => m.q || m.id === f.id), away = f.m === 'player' && f.id !== S.room.id && !D.crew.some(m => m.id === f.id);
  const o = (v, t) => `<option value="${v}" ${v === (f.m === 'player' ? f.id : f.m) ? 'selected' : ''}>${esc(t)}</option>`, x = id => `×${+(D.weights[id] ?? 1).toFixed(1)}`;
  const text = f.m === 'behind' ? 'Being 20 completed quests behind counts double, 40 or more triple.' : f.m === 'player' ? (away ? 'This player is not online with shared quests, so everyone counts equally right now.' : 'This player’s quests count four times. The others still decide between similar maps.') : 'Everyone’s quests count the same.';
  return `<label class="lrow"><span>Who counts more<span class="small dim block">Applies to the whole team. ${text}</span></span><select data-a="tfocus" ${off ? 'disabled' : ''}>${o('equal', 'Everyone equally')}${o('behind', 'Help whoever is behind')}${o(S.room.id, `${S.name} (you) first`)}${all.map(m => o(m.id, `${m.name} first`)).join('')}${away && !all.some(m => m.id === f.id) ? o(f.id, 'Player who is away') : ''}</select></label>${D.crew.length && f.m !== 'equal' ? `<p class="small">Right now: ${[{ id: S.room.id, name: 'You', done: D.done }, ...D.crew].map(m => `<b>${esc(m.name)} ${x(m.id)}</b>${Number.isFinite(m.done) ? ` (${many(m.done, 'quest', 'quests')} done)` : ''}`).join(', ')}</p>` : ''}`;
}
function maps() {
  const all = D.rank.filter(r => r.score).slice(0, 6), max = all[0]?.score || 1, cnt = (r, f) => [...r.picks, ...r.rest].filter(f).length;
  return `<div class="scrollx"><table><tr><th>Map</th><th class="r">Value</th><th class="r">You</th>${D.crew.map(m => `<th class="r">${dot(m)}${esc(m.name)}</th>`).join('')}<th class="r">Shared</th><th></th></tr>${all.map(r => `<tr><td>${esc(MAPS[r.key].name)}</td><td class="r">${Math.round(100 * r.score / max)}</td><td class="r">${cnt(r, c => c.mine)}</td>${D.crew.map(m => `<td class="r">${cnt(r, c => c.mates.some(x => x.id === m.id))}</td>`).join('')}<td class="r">${cnt(r, c => c.mine && c.mates.length)}</td><td class="r"><button class="mini" data-a="topen" data-m="${r.key}">Open</button></td></tr>`).join('')}</table></div><p class="small dim">Number of quests that progress on each map. Value 100 is the best map for the whole team.</p>`;
}
export function view() {
  if (!S.room.code) return outside();
  const code = S.room.code + (S.room.relay ? '@' + S.room.relay : ''), common = Object.values(D.M.quests).filter(q => D.st[q.id].s === 'active').map(q => ({ q, w: squad.list.filter(m => m.on && m.mode === mode() && m.active.includes(q.id)) })).filter(x => x.w.length).sort((a, b) => b.w.length - a.w.length);
  return `<div class="two team"><div><section class="panel"><h2>Your team</h2><p class="small dim">${squad.up ? 'Connected.' : 'Connecting … If this takes longer than a minute, a firewall may block the relays.'}</p>
    <div class="lrow"><span>${dot({ color: COLORS[S.room.color || 0] })}<b>${esc(S.name)}</b> (you)</span><span class="swatches">${COLORS.map((c, i) => `<button data-a="tcolor" data-i="${i}" class="${i === (S.room.color || 0) ? 'on' : ''}" style="--c:${c}" aria-label="Color ${i + 1}" aria-pressed="${i === (S.room.color || 0)}"></button>`).join('')}</span></div>
    ${squad.list.map(m => `<div class="lrow"><span>${dot(m)}<b>${esc(m.name)}</b> <span class="small dim">Level ${m.level} · ${whereIs(m)}<span class="block">${m.q ? many(m.active.length, 'active quest', 'active quests') : 'does not share quests'}${m.mode !== mode() ? ` · ${MODES[m.mode]}` : ''}</span></span></span>${m.on && D.keys.includes(m.map) ? `<button data-a="topen" data-m="${m.map}">Show on map</button>` : ''}</div>`).join('') || '<p class="small">Nobody else is connected yet. Send your invite code to your teammates.</p>'}
    ${share(S.room.quests)}<label class="row"><input type="checkbox" data-a="tplan" ${S.room.plan !== false ? 'checked' : ''} ${S.room.quests ? '' : 'disabled'}><span>Plan maps and routes together<span class="small dim block">Map ranking, route and next raids then count the quests of everyone who is online.</span></span></label>${focusBox()}</section>
    <section class="panel"><h2>Invite code</h2><p class="code">${pref('privacy') ? '•••••••• (hidden in privacy mode)' : esc(code)}</p><p class="acts"><button class="go" data-a="copy" data-t="${esc(code)}">Copy code</button>${WEB ? `<button data-a="copy" data-t="${esc(link())}">Copy invite link</button>` : ''}<button data-a="tleave">Leave team</button></p><p class="small dim">Everyone with this code sees your position. To lock someone out, leave and create a new team.</p></section>${give}</div>
    <div><section class="panel"><h2>Best maps together</h2>${D.crew.length ? maps() : `<p class="dim">${S.room.quests && S.room.plan !== false ? 'Appears as soon as a teammate in the same game mode is online and shares quests.' : 'Turn on shared quests and joint planning for this.'}</p>`}</section>
    <section class="panel"><h2>Quests you share (${common.length})</h2>${common.map((x, i) => `${i === 8 ? '<details data-key="tcommon"><summary class="small">Show all</summary>' : ''}<div class="lrow"><span><button class="link" data-a="goto" data-q="${x.q.id}">${esc(x.q.name)}</button><span class="small dim block">${questMaps(x.q).map(k => esc(MAPS[k]?.name || k)).join(', ') || 'Any map'}</span></span><span class="small">${x.w.map(m => `${dot(m)}${esc(m.name)}`).join(' ')}</span></div>${i > 7 && i === common.length - 1 ? '</details>' : ''}`).join('') || '<p class="dim">No active quest in common right now.</p>'}</section></div></div>`;
}

function enter(room, r) {
  const n = $('#tname').value.trim(); if (!n) { $('#tmsg').textContent = 'Please enter your name first.'; return $('#tname').focus(); }
  S.name = n; S.room = { id: newId(), color: Math.floor(Math.random() * COLORS.length), quests: $('#tshare').checked, plan: true, ...room }; r('calc');
}
export const act = {
  tcreate: (d, e, r) => { const u = $('#trelay').value.trim(); if (u && !/^wss?:\/\/[^\s@]+$/.test(u)) { $('#tmsg').textContent = 'The relay address must start with wss:// or ws://.'; return; } enter({ code: newCode(), relay: u }, r); },
  tjoin: (d, e, r) => { const c = parseCode($('#tcode').value); if (!c) { $('#tmsg').textContent = 'This code is not complete. It looks like RP-XXXXX-XXXXX-XXXXX-XXXXX.'; return; } enter(c, r); },
  tleave: async (d, e, r) => { if (!confirm('Leave the team? You need the invite code to come back.')) return; await leave(); r('calc'); },
  tcolor: (d, e, r) => { S.room.color = +d.i; r('save'); }, topen: (d, e, r) => { ui.map = d.m; ui.pop = null; r('tab', 'raid'); },
  tpack: async (d, e) => {
    e.disabled = true;
    try { const x = await fetch('/api/package'); if (!x.ok) throw 0; const a = document.createElement('a'); a.href = URL.createObjectURL(await x.blob()); a.download = 'Raid Planner.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    catch { toast('Please close the black Raid Planner window once and start the tool again, then this works.'); }
    e.disabled = false;
  },
};
export const chg = {
  tfocus: (d, e, r) => { const v = e.value; ['equal', 'behind'].includes(v) ? setFocus(v) : setFocus('player', v); r('calc'); }, tshare: (d, e, r) => { if (!S.room.code) { ui.tshare = e.checked; return; } S.room.quests = e.checked; r('calc'); }, tplan: (d, e, r) => { S.room.plan = e.checked; r('calc'); } };
