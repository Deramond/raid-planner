import { api } from './api.js';
// Loesungsteil einer Wiki-Seite holen und in sicheres, schlichtes HTML umbauen (kein fremdes Markup uebernehmen).
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HOST = 'https://escapefromtarkov.fandom.com';
const cache = {};

export const wikiTitle = url => { try { const u = new URL(url); return u.origin === HOST && u.pathname.startsWith('/wiki/') ? decodeURIComponent(u.pathname.slice(6)) : null; } catch { return null; } };

/** Bereits geladener Abschnitt einer Seite; undefined, wenn noch nicht geholt, leer, wenn es ihn dort nicht gibt. */
export function wikiHtml(url, part = 'Guide') { return cache[url + '#' + part]; }

export async function loadWiki(url, part = 'Guide') {
  const id = url + '#' + part; if (cache[id]) return cache[id];
  const title = wikiTitle(url); if (!title) throw new Error('not a wiki page');
  const r = await api('/api/wiki/' + encodeURIComponent(title)); if (!r.ok) throw new Error('wiki unreachable');
  const j = await r.json(); if (!j.parse) throw new Error('page not found');
  return cache[id] = convert(j.parse.text, part);
}

const SKIP = 'script,style,noscript,.mw-editsection,.navbox,.toc,#toc,.reference,sup.reference,iframe,video,.mw-empty-elt';

export function convert(html, part = 'Guide') {
  const doc = new DOMParser().parseFromString(html, 'text/html'), root = doc.querySelector('.mw-parser-output') || doc.body;
  root.querySelectorAll(SKIP).forEach(n => n.remove());
  // Alles ab dieser Ueberschrift bis zur naechsten Hauptueberschrift.
  const h = root.querySelector('#' + part)?.closest('h2'); if (!h) return '';
  let out = '', el = h.nextElementSibling; pictures = 0;
  while (el && el.tagName !== 'H2') { out += block(el); el = el.nextElementSibling; }
  // Der Bildserver des Wikis erlaubt keine Einbettung, deshalb nur darauf hinweisen.
  const n = pictures;
  return out + (n ? `<p class="pics">${n === 1 ? 'One picture' : n + ' pictures'} of the exact spot on the wiki page.</p>` : '');
}
let pictures = 0;

function inline(n) {
  let s = '';
  for (const c of n.childNodes) {
    if (c.nodeType === 3) s += esc(c.data);
    else if (c.nodeType !== 1 || c.tagName === 'IMG') continue;
    else if (c.tagName === 'BR') s += '<br>';
    else if (c.tagName === 'A') {
      const href = c.getAttribute('href') || '', t = inline(c);
      s += href.startsWith('/wiki/') && !href.startsWith('/wiki/File:') && t.trim() ? `<a href="${esc(HOST + href)}" target="_blank" rel="noreferrer">${t}</a>` : t;
    } else if (['B', 'STRONG', 'I', 'EM'].includes(c.tagName)) s += `<${c.tagName.toLowerCase()}>${inline(c)}</${c.tagName.toLowerCase()}>`;
    else if (!['TABLE', 'UL', 'OL', 'FIGURE'].includes(c.tagName)) s += inline(c);
  }
  return s;
}

// Zaehlt Fotos (keine kleinen Symbole) und liefert ihre Bildunterschriften, die oft den Ort beschreiben.
const pics = el => {
  const caps = [];
  for (const i of el.querySelectorAll('img')) {
    if ((+i.getAttribute('width') || 999) < 90) continue;
    pictures++;
    const c = (i.closest('figure, .gallerybox, .wikia-gallery-item, .thumb')?.querySelector('figcaption, .gallerytext, .lightbox-caption, .thumbcaption')?.textContent || '').trim();
    if (c && !caps.includes(c)) caps.push(c);
  }
  return caps.length ? `<ul>${caps.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : '';
};

function block(el) {
  const t = el.tagName;
  if (/^H[3-6]$/.test(t)) return `<h4>${esc(el.textContent.trim())}</h4>`;
  if (t === 'P') { const s = inline(el).trim(); return (s ? `<p>${s}</p>` : '') + pics(el); }
  if (t === 'UL' || t === 'OL') {
    if (el.classList.contains('gallery')) return pics(el);
    const tag = t.toLowerCase(); return `<${tag}>${[...el.children].filter(x => x.tagName === 'LI').map(li => `<li>${inline(li)}${[...li.children].filter(x => x.tagName === 'UL' || x.tagName === 'OL').map(block).join('')}</li>`).join('')}</${tag}>` + pics(el);
  }
  // Die Gegenstandstabelle zeigt die App schon selbst; Bilder in Tabellen (Fundorte) aber behalten.
  if (t === 'TABLE' || t === 'FIGURE') return pics(el);
  if (el.querySelector('p, ul, ol, table, figure, h3, h4')) return [...el.children].map(block).join('');
  const s = inline(el).trim(); return (s ? `<p>${s}</p>` : '') + pics(el);
}
