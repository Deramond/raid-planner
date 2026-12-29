// Battlepass-Dokumente: Fundorte aus der losen Beute von tarkov.dev. Kein DOM.
import { ONLY } from './finder.js';

/** Art: [Name, Zeichen, Farbe, Item-Id je Saison, aelteste zuerst]. Classified Documents und die Aktentasche liegen nicht lose im Raid. */
export const DOCS = {
  financial: ['Financial documents', 'F', '#f0d75a', ['6a31807f17005505b70d5827', '6aede7f3179ad57c2e08dc67']],
  project: ['Project documentation', 'P', '#7fb0e0', ['6a3181f178450ec91c0ea1aa', '6aede7f52510c33996f99bd6']],
  blueprints: ['Blueprints and technical documentation', 'B', '#6fd6d0', ['6a31824878450ec91c0ea1ae', '6aede7f6c40bc141ae6e05f8']],
  medical: ['Medical documents', 'M', '#e58fa0', ['6a3182dc6cd8de21cf0a3a7d', '6aede7f95a386fe500765966']],
  user: ['User documentation', 'U', '#c9a6e8', ['6a3182b72fd891345e047eef', '6aede7f80d6d8715ffecbd7d']],
  pmc: ['PMC personnel files', 'H', '#8fd18c', ['6a317b9692cfdcddcb02a58e', '6aede7f459cabf487f9259ad']],
  test: ['Test documentation', 'E', '#e58a3c', ['6a31828557705071410ca00e', '6aede7f7493dd60fdd6aec84']],
  technical: ['Technical documentation', 'T', '#d9dde0', ['6a31830dde69ceafd805afa0', '6aede7fa93dc8cb89cdfb5df']],
};
/** Laufende Saison: die letzte in der Tabelle. */
export const SEASON = Math.max(...Object.values(DOCS).map(d => d[3].length));
const KIND = new Map(Object.entries(DOCS).flatMap(([k, d]) => d[3].map((id, i) => [id, { k, season: i + 1 }])));

const cache = new WeakMap(), SAME = 1.5; // Meter
/** Fundorte einer Karte: { season, spots: [{ k, p, note }] }. Es gilt die neueste Saison, fuer die es hier Orte gibt; season 0: keine bekannt. Gleicher Ort in mehreren Varianten der Karte zaehlt einmal. */
export function docsOf(info) {
  if (cache.has(info)) return cache.get(info);
  const all = [], variants = new Set(info.loose.map(l => l.v)); let season = 0;
  for (const l of info.loose) for (const i of new Set(l.items)) {
    const d = KIND.get(i); if (!d) continue; season = Math.max(season, d.season);
    // Je Variante weichen die Koordinaten desselben Orts um einige Zentimeter ab.
    const x = all.find(x => x.k === d.k && x.season === d.season && !x.v.has(l.v) && Math.hypot(x.p.x - l.p.x, x.p.y - l.p.y, x.p.z - l.p.z) < SAME);
    if (x) x.v.add(l.v); else all.push({ ...d, p: l.p, v: new Set([l.v]) });
  }
  const spots = all.filter(x => x.season === season).map(x => ({ k: x.k, p: x.p, note: variants.size > 1 && x.v.size === 1 ? ONLY[[...x.v][0]] || '' : '' }));
  const out = { season, spots }; cache.set(info, out); return out;
}
