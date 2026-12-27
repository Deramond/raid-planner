// Prestige-Quests "New Beginning" und Story-Bedingungen, soweit tarkov.dev sie nicht liefert. Kein DOM-Zugriff.
// tarkov.dev fuehrt die Quest nur fuer PvP und nur bis Prestige 4. Ziele 2 bis 4: Spieldaten von PvP, laut
// tarkov.aquapado.com in PvE gleich. Ziele 5 und 6 und die PvE-Level: nur von dort (Ziele aus dem Wiki).
// Liefert die Quelle eine Quest selbst, gilt deren Fassung.
import { FIGS } from './figurines.js';

const RAGMAN = '5ac3b934156ae10c4430e83c';
const BOSSES = ['bossBoar', 'bossBully', 'bossGluhar', 'bossKilla', 'bossKnight', 'bossKojaniy', 'bossKolontay', 'bossPartisan', 'bossSanitar', 'bossTagilla', 'bossZryachiy'];
const NAMES = { 'the-lab': 'The Lab', 'streets-of-tarkov': 'Streets of Tarkov', interchange: 'Interchange', customs: 'Customs', reserve: 'Reserve' };
const kill = (id, count, text, targetNames, maps = []) => ({ id, type: 'shoot', count, text: 'Eliminate ' + text, targetNames, maps });
const pmc = (id, n) => kill(id, n, 'PMC operatives', ['AnyPmc']), rogue = (id, n) => kill(id, n, 'Rogues', ['ExUsec'], ['lighthouse']);
const go = (id, from, to) => ({ id, type: 'extract', count: 1, text: `Use the transit from ${NAMES[from]} to ${NAMES[to]}`, maps: [from] });
const out = (id, k) => ({ id, type: 'extract', count: 1, text: `Survive and extract from ${NAMES[k]}`, maps: [k] });
const kind = (id, count, name, cls) => ({ id, type: 'giveItem', count, text: `Hand over any found in raid ${name} figurine`, items: Object.values(FIGS).filter(f => f[1] === cls).map(f => f[2]), foundInRaid: true });
const four = (n, ...ids) => [['PMC', 'pmc'], ['Scav', 'scav'], ['Boss', 'boss'], ['Trader', 'trader']].map(([t, c], i) => kind(ids[i], n, t, c));
const ten = p => ['bear', 'usec', 'scav', 'cultist', 'den', 'killa', 'reshala', 'tagilla', 'ryzhy', 'mutkevich'].map((k, i) => ({ id: p + (10 + i), type: 'giveItem', count: 1, text: `Hand over the found in raid item: ${FIGS[k][0]} figurine`, items: [FIGS[k][2]], foundInRaid: true }));
// Eigene Kennungen fuer 5 und 6; sie muessen wie echte aussehen, sonst verwirft sie der Team-Abgleich.
const P5 = 'be91000000000000000005', P6 = 'be91000000000000000006';

/** Je Prestige, fuer das die Quest noetig ist. pve: eigene Kennung in PvE (2 und 3 aus den Logs: nach dem Prestige bei Ragman angenommen, vor dem naechsten abgegeben). */
const QUESTS = {
  2: { id: '6761ff17cdc36bd66102e9d0', pve: '6aad73ddedf6e9696e0f60d4', img: 1, level: [30, 20], xp: 11000, objectives: [pmc('6762015739c53fca8ac51336', 10), out('6761ff17cdc36bd66102e9d6', 'the-lab'), ...four(2, '6761ff17cdc36bd66102e9d8', '6761ff17cdc36bd66102e9d9', '6761ff17cdc36bd66102e9da', '6761ff17cdc36bd66102e9e1')] },
  3: { id: '6848100b00afffa81f09e365', pve: '6aad73e67a336545ed0657f3', img: 1, level: [35, 30], xp: 11000, objectives: [pmc('6848100b00afffa81f09e369', 15), kill('684812156189183883f13947', 20, 'Raiders', ['PmcBot'], ['the-lab', 'reserve']), go('6848100b00afffa81f09e36b', 'the-lab', 'streets-of-tarkov'), out('6848116061809d65b8503617', 'streets-of-tarkov'), ...four(3, '6848100b00afffa81f09e36d', '6848100b00afffa81f09e36e', '6848100b00afffa81f09e36f', '6848100b00afffa81f09e376')] },
  4: { id: '68481881f43abfdda2058369', img: 1, level: [40, 35], xp: 11000, objectives: [pmc('68481881f43abfdda205836d', 20), rogue('68481a8eda10b760b3b1a73f', 30), go('68481881f43abfdda205836f', 'the-lab', 'streets-of-tarkov'), go('68483a05801f8d9e40ac05b1', 'streets-of-tarkov', 'interchange'), out('68486a0eda4828c0772e337b', 'interchange'), ...four(3, '68481881f43abfdda2058371', '68481881f43abfdda2058372', '68481881f43abfdda2058373', '68481881f43abfdda205837a')] },
  5: { id: P5 + '00', level: [47, 45], xp: 0, objectives: [pmc(P5 + '01', 45), rogue(P5 + '02', 100), kill(P5 + '03', 1, 'any Boss', BOSSES), out(P5 + '04', 'the-lab'), go(P5 + '05', 'streets-of-tarkov', 'interchange'), go(P5 + '06', 'interchange', 'customs'), out(P5 + '07', 'customs'), ...ten(P5)] },
  6: { id: P6 + '00', level: [47, 45], xp: 0, objectives: [pmc(P6 + '01', 50), rogue(P6 + '02', 100), kill(P6 + '03', 5, 'Cultists', ['sectantPriest', 'sectantWarrior']), { ...kill(P6 + '04', 1, 'any Boss with a headshot', BOSSES), bodyParts: ['Head'] }, out(P6 + '05', 'the-lab'), go(P6 + '06', 'streets-of-tarkov', 'interchange'), go(P6 + '07', 'interchange', 'customs'), go(P6 + '08', 'customs', 'reserve'), out(P6 + '09', 'reserve'), ...ten(P6)] },
};
/** Story-Bedingungen je Prestige; tarkov.dev nennt sie nicht. need: Kapitel, die dafuer noetig sind, das letzte erfuellt die Bedingung; until: nur bis zu diesem Ziel.
 *  Das Ticket ist Kruglovs RFID-Karte aus dem gepanzerten Koffer: Falling Skies ganz, vom Kapitel The Ticket nur bis zum Oeffnen des Koffers. */
const TOUR = ['Story: complete Tour', [{ id: 'tour' }]], FALL = { id: 'falling-skies' };
const TICKET = ['Story: obtain the Ticket from Tarkov (RFID card from the armored case)', [FALL, { id: 'the-ticket', until: 'use-the-experimental-signal-jammer-to-unlock-the-case' }]];
const STORY = { 2: [TOUR], 3: [TOUR, ['Story: complete Falling Skies', [FALL]]], 4: [TOUR, TICKET], 5: [TOUR, ['Story: complete They Are Already Here', [{ id: 'they-are-already-here' }]], TICKET], 6: [['Story: complete The Ticket', [{ id: 'tour', until: 'talk-to-mechanic' }, FALL, { id: 'the-ticket' }]]] };

/** Rohdaten um fehlende Prestige-Quests und Bedingungen ergaenzen. Liefert { raw, text } ohne die Eingabe zu veraendern. */
export function withPrestige(raw, mode, maps) {
  const text = {}; if (mode !== 'pve' && mode !== 'regular') return { raw, text };
  const tasks = { ...raw.tasks }, mapId = {}, pve = mode === 'pve'; for (const m of Object.values(maps.maps)) mapId[m.normalizedName] = m.id;
  const prestige = Object.values(raw.prestige || {}).map(p => {
    const n = p.prestigeLevel, spec = QUESTS[n], slug = n === 1 ? 'new-beginning' : 'new-beginning-' + n; let q = Object.values(tasks).find(t => t.normalizedName === slug);
    if (!q && spec) {
      const id = (pve && spec.pve) || spec.id; text[id + ' name'] = 'New Beginning';
      q = tasks[id] = { id, trader: RAGMAN, minPlayerLevel: spec.level[pve ? 1 : 0], needPrestige: n - 1, factionName: 'Any', experience: spec.xp, normalizedName: slug, wikiLink: `https://escapefromtarkov.fandom.com/wiki/New_Beginning_(Prestige_${n})`, taskImageLink: spec.img ? `https://assets.tarkov.dev/${spec.id}.webp` : null, objectives: spec.objectives.map(({ text: t, ...o }) => { text[o.id] = t; return { ...o, maps: (o.maps || []).map(k => mapId[k]).filter(Boolean) }; }) };
    }
    const extra = q && !p.conditions.some(c => c.task === q.id) ? [{ id: 'nb:' + n, type: 'taskStatus', task: q.id, status: ['complete'] }] : [];
    return { ...p, conditions: [...p.conditions, ...extra, ...(STORY[n] || []).map(([text, need], i) => ({ id: `st:${n}:${i}`, type: 'story', text, need }))] };
  });
  return { raw: { ...raw, tasks, prestige }, text };
}
