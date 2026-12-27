// Suchfeld auf der Karte: Trefferliste und Beschreibung eines Treffers als HTML. Die Karte selbst bedient mapview.js.
import { D } from './core.js';
import { MAPS } from './maps.js';
import { LOOT, floorAt } from './mapview.js';
import { KINDS, indexOf, search, mapsOf } from './finder.js';
import { loadWiki, wikiHtml } from './wiki.js';
import { esc, ext, icon, many } from './ui.js';

const BOXES = Object.assign({}, ...Object.values(LOOT).map(g => g[3])), SHOWN = 12;
const index = () => indexOf(D.M, BOXES);
const count = (e, t) => e.spots.filter(s => (t === 'door' ? s.t === 'door' || s.t === 'trunk' : s.t === t)).length;
const what = e => [count(e, 'door') ? many(count(e, 'door'), 'door', 'doors') : '', count(e, 'spawn') ? many(count(e, 'spawn'), 'spawn', 'spawns') : '', count(e, 'spot') > 1 ? many(count(e, 'spot'), 'place', 'places') : ''].filter(Boolean).join(', ');
const wikiOf = e => (e.item ? D.M.items?.[e.item]?.wiki || 'https://escapefromtarkov.fandom.com/wiki/' + encodeURIComponent(e.n.replace(/ /g, '_')) : '');
const SECTION = 'Key_Location', failed = new Set();

export const finder = key => ({
  get: id => index()[key]?.get(id),
  first: id => mapsOf(index(), id)[0]?.key,
  search: text => search(index(), key, text),
  /** Trefferliste; jede Schaltflaeche traegt data-find, bei Funden auf anderen Karten zusaetzlich data-map. */
  hits(text) {
    const r = search(index(), key, text), row = (e, away) => { const m = away && mapsOf(index(), e.id); return `<button role="option" aria-selected="false" data-find="${esc(e.id)}"${away ? ` data-map="${m[0].key}"` : ''}>${e.item ? icon(e.item) : `<i class="fdot"></i>`}<span>${esc(e.n)}<span class="small dim block">${[KINDS[e.kind][0], e.sub, away ? 'on ' + m.map(x => MAPS[x.key].name).slice(0, 3).join(', ') + (m.length > 3 ? ` and ${m.length - 3} more` : '') : what(e)].filter(Boolean).map(esc).join(' · ')}</span></span></button>`; };
    return (text.trim() ? '' : `<p class="fhead">${r.here.length ? `Keys that open something here (${r.here.length})` : 'No locked doors on this map'}</p>`) + r.here.map(e => row(e)).join('') + (r.more ? `<p class="small dim">${many(r.more, 'more hit', 'more hits')}, type more to narrow it down.</p>` : '')
      + (r.away.length ? `<p class="fhead">Only on other maps</p>${r.away.map(e => row(e, true)).join('')}` : '') + (r.here.length || r.away.length || !text.trim() ? '' : '<p class="small dim">Nothing with a known location. Things that only come from containers or bodies are not listed.</p>');
  },
  /** Beschreibung eines Treffers: Tueren, Fundorte, Wiki-Angaben zum Schluessel und andere Karten. */
  panel(e) {
    const part = (list, title) => { if (!list.length) return ''; const row = s => `<button class="frow" data-spot="${e.spots.indexOf(s)}"><i class="fdot ${s.t}"></i><span>${[{ door: 'Door', trunk: 'Trunk', spawn: '' }[s.t], floorAt(key, s.p), s.note].filter(Boolean).map(esc).join(' · ') || 'Show'}</span></button>`; return `<h4>${title} (${list.length})</h4>${list.slice(0, SHOWN).map(row).join('')}${list.length > SHOWN ? `<p class="small dim">${list.length - SHOWN} more are marked on the map.</p>` : ''}`; };
    const away = mapsOf(index(), e.id).filter(x => x.key !== key && ['key', 'item', 'figurine', 'quest', 'boss'].includes(e.kind)), url = wikiOf(e), w = e.kind === 'key' ? wikiHtml(url, SECTION) : undefined, spawns = e.spots.filter(s => s.t === 'spawn');
    const boxes = w ? [...index()[key].values()].filter(b => b.kind === 'container' && new RegExp(`\\b${b.n.replace(/[^\w ]/g, '.')}s?\\b`, 'i').test(w.replace(/<[^>]*>/g, ' '))) : [];
    return `<div class="qhead">${e.item ? icon(e.item) : ''}<div class="ptitle"><h3>${esc(e.n)}</h3><p class="small dim">${[KINDS[e.kind][0], e.sub].filter(Boolean).map(esc).join(' · ')}${url ? ' · ' + ext(url, 'Wiki ↗') : ''}</p></div><button class="x" data-unfind aria-label="Clear the search">×</button></div>
      ${part(e.spots.filter(s => s.t === 'door' || s.t === 'trunk'), 'Opens')}${part(spawns, 'Can spawn here')}${part(e.spots.filter(s => s.t === 'spot'), 'Places')}
      ${e.kind === 'key' && !spawns.length ? '<p class="small dim">No fixed spawn known on this map.</p>' : ''}
      ${e.kind === 'key' ? `<h4>Where to find the key (wiki)</h4>${w ? `<div class="small fwiki">${w}</div>` : `<p class="small dim">${failed.has(url) || w === '' ? 'No details available.' : 'Loading …'}</p>`}${boxes.length ? `<div class="acts">${boxes.map(b => `<button class="mini" data-find="${esc(b.id)}">Show ${esc(b.n.toLowerCase())}s (${b.spots.length})</button>`).join('')}</div>` : ''}` : ''}
      ${away.length ? `<h4>Other maps</h4><div class="acts">${away.map(x => `<button class="mini" data-find="${esc(e.id)}" data-map="${x.key}">${esc(MAPS[x.key].name)}: ${what(x.e) || 'show'}</button>`).join('')}</div>` : ''}`;
  },
  /** Fundort-Text aus dem Wiki nachladen; done laeuft nur, wenn sich etwas geaendert hat. */
  load(e, done) {
    const url = e.kind === 'key' && wikiOf(e); if (!url || failed.has(url) || wikiHtml(url, SECTION) !== undefined) return;
    loadWiki(url, SECTION).catch(() => failed.add(url)).then(done);
  },
});
