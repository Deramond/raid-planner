// Uebersicht: Fortschritt, naechste Schritte, Aktivitaet, Teilen-Bild.
import { S, D, logs, story, flags, mode, per, routes, MODES } from './core.js';
import * as P from './progress.js';
import { MAPS } from './maps.js';
import { WEB } from './api.js';
import { esc, num, many, when, bar, traderName, avatar, toast, STATUS } from './ui.js';

const share = set => { const l = [...set].filter(i => D.st[i].s !== 'hidden'); return [l.filter(i => D.st[i].s === 'done').length, l.length]; };
export const questTotals = () => { const l = Object.values(D.M.quests).filter(q => !['hidden', 'failed'].includes(D.st[q.id].s)); return [l.filter(q => D.st[q.id].s === 'done').length, l.length]; };
export const hideoutTotals = () => D.M.hideout.reduce(([a, b], s) => [a + D.hideout[s.id].level, b + s.max], [0, 0]);
export const storyTotals = () => (story.list || []).reduce(([a, b], c) => { const x = P.chapterState(c, per('story')[c.id], routes()[c.id]); return [a + (x.complete ? 1 : 0), b + 1]; }, [0, 0]);

function tile(label, [v, max], tab, extra = '') {
  return `<button class="stat" data-a="tab" data-t="${tab}"><span class="dim">${label}</span><b>${num(v)}<span class="dim small"> / ${num(max)}</span></b>${bar(v, max, `${label}: ${v} of ${max}`)}<span class="small dim">${extra || (max ? Math.round(100 * v / max) + ' %' : '')}</span></button>`;
}
/** Zeitleiste aus Logs und Handeingaben. */
function timeline(limit) {
  const K = { started: 'accepted', done: 'completed', failed: 'failed' };
  return [...D.ev.filter(e => e.t >= D.run && D.M.quests[e.q]).map(e => ({ t: e.t, l: `${D.M.quests[e.q].name} ${K[e.k]}`, src: 'Log', q: e.q })), ...(S.journal[mode()] || []).map(j => ({ t: j.t, l: j.l, src: 'Manual' })), ...D.raids.filter(r => r.start >= D.run).map(r => ({ t: r.start, l: `Raid on ${MAPS[r.key]?.name || r.p}${r.end ? `, ${Math.round((r.end - r.start) / 60000)} min` : ''}`, src: 'Log' }))].sort((a, b) => b.t - a.t).slice(0, limit);
}

export function view() {
  const kf = P.kappaForecast(D), next = P.upNext(D, 6), best = D.rank[0], b14 = P.activity(D.ev, S.journal[mode()] || [], 14), h84 = P.activity(D.ev, S.journal[mode()] || [], 84), top = Math.max(1, ...b14.map(d => d.n)), hot = Math.max(1, ...h84.map(d => d.n));
  const lead = (new Date(h84[0].t).getDay() + 6) % 7, traders = Object.values(D.M.trader).map(t => [t, Object.values(D.M.quests).filter(q => q.trader === t.id && !['hidden', 'failed'].includes(D.st[q.id].s))]).filter(x => x[1].length);
  const d = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
  return `<div class="stats">${tile('Quests', questTotals(), 'quests')}${tile('Kappa', [kf.done, kf.total], 'quests', kf.days === null ? '' : kf.days === 0 ? 'done' : `about ${many(Math.ceil(kf.days), 'day', 'days')} at your pace`)}${tile('Lightkeeper', share(D.lk), 'quests')}${tile('Hideout', hideoutTotals(), 'hideout')}${story.list ? tile('Story chapters', storyTotals(), 'story') : ''}${tile('Prestige', [D.prestige.v, D.M.prestige.length], 'profile', D.prestige.sure ? '' : 'from logs')}</div>
  <div class="two"><section class="panel"><h2>Up next</h2>${best?.score ? `<p style="margin-bottom:8px">Best map: <button class="link" data-a="tab" data-t="raid">${esc(MAPS[best.key].name)}</button> with ${many(best.picks.length, 'quest', 'quests')}${best.story.length ? ` and ${many(best.story.length, 'story step', 'story steps')}` : ''}</p>` : ''}${next.map(n => `<div class="lrow"><span><button class="link" data-a="goto" data-q="${n.q.id}">${esc(n.q.name)}</button><span class="small dim block">${esc(traderName(n.q.trader))}, ${n.total - n.open} of ${many(n.total, 'objective', 'objectives')}</span></span><span class="tag">${esc(n.why)}</span></div>`).join('') || '<p class="dim">No open quests known.</p>'}</section>
  <section class="panel"><h2>Traders</h2>${traders.map(([t, l]) => { const n = l.filter(q => D.st[q.id].s === 'done').length; return `<button class="trow" data-a="tquests" data-v="${t.id}">${avatar(t.id)}<span>${esc(t.name)}${t.levels > 1 ? ` <span class="dim small">LL${D.prof.traders[t.id]}</span>` : ''}</span>${bar(n, l.length, `${t.name}: ${n} of ${l.length} quests`)}<span class="small dim">${n}/${l.length}</span></button>`; }).join('')}</section></div>
  <div class="two"><section class="panel"><h2>Completed quests and entries, 14 days</h2><div class="bars">${b14.map(x => `<div class="col" tabindex="0" data-tip="${d(x.t)}: ${x.n}"><i style="height:${100 * x.n / top}%"></i><span>${new Date(x.t).getDate()}</span></div>`).join('')}</div>
    <h3 style="margin:14px 0 6px">12 weeks</h3><div class="heat">${'<i class="none"></i>'.repeat(lead)}${h84.map(x => `<i tabindex="0" data-tip="${d(x.t)}: ${x.n}" style="--v:${x.n ? 0.25 + 0.75 * x.n / hot : 0}"></i>`).join('')}</div>
    <details data-key="acttable"><summary class="small">As a table</summary><table><tr><th>Day</th><th class="r">Count</th></tr>${b14.map(x => `<tr><td>${d(x.t)}</td><td class="r">${x.n}</td></tr>`).join('')}</table></details></section>
  <section class="panel"><h2>History</h2>${timeline(12).map(x => `<div class="lrow"><span>${x.q ? `<button class="link" data-a="goto" data-q="${x.q}">${esc(x.l)}</button>` : esc(x.l)}</span><span class="small dim nowrap">${x.src}, ${when(x.t)}</span></div>`).join('') || '<p class="dim">No entries yet.</p>'}<p class="acts"><button data-a="undo" ${(S.journal[mode()] || []).length ? '' : 'disabled'}>Undo last entry</button></p></section></div>
  <section class="panel"><h2>Sync</h2><p>${logs.ok ? `Logs connected, last checked at ${new Date(flags.checked).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. ${many(D.ev.length, 'quest event', 'quest events')} for ${MODES[mode()]}.` : 'No log folder was found.'}${S.logPause ? ' <span class="tag warn">paused</span>' : ''}</p><p class="acts"><button data-a="tab" data-t="settings" data-s="logs">Check logs</button><button data-a="card">Save image to share</button>${WEB ? '' : `<button data-a="copy" data-t="${esc(location.origin)}/overlay.html">Copy stream overlay address</button>`}</p></section>`;
}

/** Bild mit dem eigenen Stand; entsteht nur im Browser und wird nirgends hochgeladen. */
function drawCard() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1200; c.height = 630;
  x.fillStyle = '#15181a'; x.fillRect(0, 0, 1200, 630); x.fillStyle = '#e58a3c'; x.fillRect(0, 0, 1200, 8);
  const t = (s, px, py, size, col = '#e6e4dc') => { x.fillStyle = col; x.font = `600 ${size}px Bahnschrift, "Segoe UI", sans-serif`; x.fillText(s, px, py, 1080); };
  t(S.name && !S.prefs.privacy ? S.name : 'My Tarkov progress', 60, 100, 52); t(`${MODES[mode()]}, Level ${D.prof.level}, Prestige ${D.prestige.v}`, 60, 150, 28, '#a3a69f');
  const kf = P.kappaForecast(D);
  [['Quests', questTotals()], ['Kappa', [kf.done, kf.total]], ['Lightkeeper', share(D.lk)], ['Hideout', hideoutTotals()]].forEach(([n, [v, m]], i) => { const y = 240 + i * 90; t(n, 60, y, 28); const s = `${num(v)} / ${num(m)}`; x.font = '600 28px Bahnschrift, "Segoe UI", sans-serif'; t(s, 1140 - x.measureText(s).width, y, 28); x.fillStyle = '#343a3f'; x.fillRect(60, y + 16, 1080, 14); x.fillStyle = '#e58a3c'; x.fillRect(60, y + 16, m ? 1080 * v / m : 0, 14); });
  t(new Date().toLocaleDateString('en-GB'), 60, 595, 20, '#a3a69f');
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'tarkov-progress.png'; a.click(); toast('Image saved'); });
}
export const act = { card: drawCard };
export { STATUS };
