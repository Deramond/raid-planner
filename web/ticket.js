// Schnellster Weg durch The Ticket: Koffer behalten, Mr. Kermans Angebot ablehnen, Ende "Survivor". Gilt als Vorgabe, solange nichts anderes gewaehlt ist. Kein DOM.
// Vergleich nach dem Wiki, Stand 12/2026: Abgeben verlangt vorher den Leuchtturmwaerter, Annehmen 30 Minuten Labs, 40 Bitcoin und weitere Wartezeiten. Nach Patches pruefen.
import { branchState, given, kept } from './progress.js';
import { leaf } from './storymap.js';

const ID = 'the-ticket', ACCEPT = /^if you accept/i, REFUSE = /^if you refuse/i, LATE = /^only if/i;
const pick = (list, marks, skips) => { const t = (list || []).find(c => c.id === ID); return t?.groups?.length ? { t, state: g => (g ? branchState(t, marks[ID] || {}, skips[ID] || {}, g.key) : 'open') } : null; };
/** Hat Prapor den Koffer bekommen? Nur nach eigener Angabe. */
export const gaveCase = (list, marks = {}, skips = {}) => { const x = pick(list, marks, skips); return !!x && given(x.t).some(g => x.state(g) === 'yes'); };

/** skips um die Vorgabe ergaenzen: 'dy' (gilt) und 'dn' (gilt nicht), nur wo noch nichts entschieden ist. Eigene Angaben, Haken und das gewaehlte Ende gehen vor. Zum Speichern immer die urspruenglichen skips nehmen. */
export function fastRoute(list, marks = {}, skips = {}) {
  const x = pick(list, marks, skips); if (!x) return skips;
  const { t, state } = x, out = {}, set = (g, on) => { if (state(g) === 'open') out[g.key] = on ? 'dy' : 'dn'; }, gave = gaveCase(list, marks, skips), end = marks._ending || '';
  const refuse = t.groups.find(g => REFUSE.test(g.text)), accept = t.groups.filter(g => ACCEPT.test(g.text));
  const other = !refuse || state(refuse) === 'no' || accept.some(g => state(g) === 'yes') || (!!end && !/survivor/i.test(end) && state(refuse) !== 'yes');
  let part = '';
  for (const g of t.groups) {
    if (ACCEPT.test(g.text)) part = 'accept'; else if (REFUSE.test(g.text)) part = 'refuse';
    if (!part) { if (given(t).includes(g)) set(g, gave); }
    else if (part === 'refuse') set(g, !other && !LATE.test(g.text) && (g === refuse || (given(t).includes(g) ? gave : !gave)));
    else if (!other) set(g, false); else if (g === accept[0]) set(g, true);
  }
  return { ...skips, [ID]: { ...skips[ID], ...out } };
}

/** Was auf dem schnellsten Weg zu einem Schritt zu wissen ist; Schluessel: letzter Teil des Ziels. */
const HINTS = {
  'obtain-intelligence-center-level-1': 'Build it while Falling Skies is still running.',
  'wait-for-mr-kerman-to-reach-out': 'Takes 2 to 6 hours. Meanwhile get Mechanic to loyalty level 2 and a Labs access keycard.',
  'obtain-the-experimental-signal-jammer': 'One raid on The Lab with three possible spots. It must be found in raid.',
  'use-the-experimental-signal-jammer-to-unlock-the-case': 'Start the craft at the Workbench (level 1) right away. It takes 25 hours and needs power and a Toolset.',
  'unlock-the-armored-case': 'Done when the 25-hour craft is finished.',
  'obtain-the-ticket': 'Right-click the unlocked case and unpack it.',
  'read-the-instructions-from-the-armored-case': 'Open the RFID card manual in your handbook.',
  'contact-mr-kerman': 'Refuse his offer. You cannot undo this. Accepting adds 30 minutes in The Lab, 40 Bitcoin and more waiting.',
  'convert-the-evidence-folders-to-digital-format-and-save-them-to-an-ssd': 'All four folders are in The Lab. Then craft the SSD at the Intelligence Center.',
  'eliminate-any-50-targets-on-streets-of-tarkov': 'Any targets count, over several raids.',
  'eliminate-4-pmc-operatives-in-one-raid': 'Any map.',
  'complete-all-prapor-s-tasks-in-time': 'You have 72 hours for three tasks. Too late means giving up your Kappa container.',
  'report-to-prapor': "He gives you the letter for the port checkpoint.",
};
const FIRST = 'The soldiers turn you away here. That is expected, go to Prapor next.', LAST = "Bring Prapor's letter and use the call button, only between 21:00 and 06:00 in game.";
const KEEP = 'Keep it. This skips Lightkeeper, 3 Blue Folders and 15 kills in one raid on Interchange.';

/** Hinweis zum schnellsten Weg fuer ein Ziel; skips samt Vorgabe. Liefert { n, total, hint, next } oder null, wenn das Ziel nicht darauf liegt. */
export function routeStep(list, c, s, marks = {}, skips = {}) {
  if (c.id === 'falling-skies') return /^keep-the-armored-case/.test(leaf(s.key)) && !gaveCase(list, marks, skips) ? { n: 0, total: 0, hint: KEEP, next: null } : null;
  const x = c.id === ID && pick(list, marks, skips); if (!x || x.state(x.t.groups.find(g => REFUSE.test(g.text))) !== 'yes') return null;
  const on = c.steps.filter(y => !y.opt && (!y.group || x.state(c.groups.find(g => g.key === y.group)) === 'yes')), i = on.indexOf(s); if (i < 0) return null;
  const k = leaf(s.key), gave = gaveCase(list, marks, skips), swipe = k === 'swipe-the-keycard-at-the-intercom-reader';
  const hint = swipe ? (s.group ? FIRST : LAST) : k === 'hand-over-the-cash-to-prapor' ? (gave ? '300 million roubles, no further tasks.' : '500 million roubles. Get Labs access and gear for Streets ready first: three tasks with a 72-hour limit follow.') : HINTS[k] || '';
  return { n: i + 1, total: on.length, hint, next: on.slice(i + 1).find(y => !marks[ID]?.[y.key]) || null };
}
