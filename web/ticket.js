// Schnellster Weg durch The Ticket: Koffer behalten, Mr. Kermans Angebot ablehnen, Ende "Survivor". Gilt als Vorgabe, solange nichts anderes gewaehlt ist. Kein DOM.
// Vergleich nach dem Wiki, Stand 12/2026: Abgeben verlangt vorher den Leuchtturmwaerter, Annehmen 30 Minuten Labs, 40 Bitcoin und weitere Wartezeiten. Nach Patches pruefen.
import { branchState, given, kept } from './progress.js';
import { leaf } from './storymap.js';

const ID = 'the-ticket', ACCEPT = /^if you accept/i, REFUSE = /^if you refuse/i, LATE = /^only if/i;
const pick = (list, marks, skips) => { const t = (list || []).find(c => c.id === ID); return t?.groups?.length ? { t, state: g => (g ? branchState(t, marks[ID] || {}, skips[ID] || {}, g.key) : 'open') } : null; };
/** Hat Prapor den Koffer bekommen? Nur nach eigener Angabe. */
export const gaveCase = (list, marks = {}, skips = {}) => { const x = pick(list, marks, skips); return !!x && given(x.t).some(g => x.state(g) === 'yes'); };

/** skips ergaenzen: 'dy' (gilt) und 'dn' (gilt nicht), nur wo noch nichts entschieden ist. Eigene Angaben, Haken und das gewaehlte Ende gehen vor. Zum Speichern immer die urspruenglichen skips nehmen.
 *  free: ohne Vorgabe, nur die Folgen dessen, was schon gewaehlt ist (letzter Durchlauf vor Prestige 6). */
export function fastRoute(list, marks = {}, skips = {}, free = false) {
  const x = pick(list, marks, skips); if (!x) return skips;
  const { t, state } = x, out = {}, set = (g, on) => { if (state(g) === 'open') out[g.key] = on ? 'dy' : 'dn'; }, gave = gaveCase(list, marks, skips), end = (marks._ending || '').toLowerCase();
  const refuse = t.groups.find(g => REFUSE.test(g.text)), accept = t.groups.filter(g => ACCEPT.test(g.text));
  const other = !refuse || state(refuse) === 'no' || accept.some(g => state(g) === 'yes') || (!!end && end !== 'survivor' && state(refuse) !== 'yes');
  const caseSet = !free || gave || given(t).some(g => state(g) === 'no') || kept(t).some(g => state(g) === 'yes'), endSet = !free || other || end === 'survivor' || state(refuse) === 'yes';
  let part = '';
  for (const g of t.groups) {
    if (ACCEPT.test(g.text)) part = 'accept'; else if (REFUSE.test(g.text)) part = 'refuse';
    const ofCase = given(t).includes(g) ? gave : kept(t).includes(g) ? !gave : null;
    if (!part) { if (ofCase !== null && caseSet) set(g, gave); continue; }
    if (!endSet) continue;
    if (part === 'refuse') { if (other || LATE.test(g.text)) set(g, false); else if (g === refuse) set(g, true); else if (ofCase !== null && caseSet) set(g, ofCase); continue; }
    if (!other) set(g, false); else if (g === accept[0]) set(g, true);
    else if (end && end !== 'survivor') { // Wege hinter Kermans Angebot folgen aus dem gewaehlten Ende
      const fallen = end === 'fallen', dirt = /agree to find/i.test(g.text), stop = /refuse to hand/i.test(g.text);
      if (stop) set(g, end === 'debtor'); else if (dirt) set(g, !fallen); else if (ofCase !== null) { if (!fallen) set(g, false); else if (caseSet) set(g, ofCase); }
      else if (/refuse to find|^after /i.test(g.text)) set(g, fallen); else if (/^if player/i.test(g.text) && end !== 'savior') set(g, false);
    }
  }
  return { ...skips, [ID]: { ...skips[ID], ...out } };
}

/** Alle Wege mit Aufgaben und Material, ohne Empfehlung. Aus dem Wiki, Stand 12/2026. all: fuer jeden Weg; case: Entscheidung ueber den Koffer; ends: Enden. */
const CARD = ['Labs access keycard and a Black keycard (2 uses): master keycard from the safe in R22', 'Survive 30 minutes in The Lab in total', '40 Physical Bitcoin for Mechanic, then his reply takes 6 to 12 hours', "Encryption device from Elektronik's apartment on Streets", 'Blank RFID keycard, 23.5-hour craft at the Intelligence Center'];
export const WAYS = {
  all: ['Intelligence Center level 1, 2 to 6 hours until Mr. Kerman answers', 'Mechanic loyalty level 2', 'Labs access keycard and the signal jammer from The Lab', 'Workbench level 1 with a Toolset, 25-hour craft for the case', 'Final raid on Terminal through the intercom on Shoreline, between 21:00 and 06:00 in game'],
  case: [
    ['Keep the case', 'You open it yourself.', ['Nothing extra to get the case', 'Lowers your reputation with Prapor', 'Survivor: 500 instead of 300 million roubles, plus three tasks in 72 hours', 'Fallen: three extra hand-overs']],
    ['Give it to Prapor', 'You win it back through Lightkeeper.', ['Note from the camp on Lighthouse', 'Access to Lightkeeper (encoded DSP transmitter)', "3 TerraGroup “Blue Folders”", 'Yellow flare and 15 kills in one raid on Interchange', 'Survivor and Fallen without the extra tasks']],
  ],
  ends: [
    ['Survivor', 'Refuse Mr. Kerman.', ['500 million roubles if you kept the case, 300 million if you gave it away', 'Only if you kept it, within 72 hours: 4 evidence folders from The Lab saved to an SSD, 50 kills on Streets, 4 PMCs in one raid. Too late costs your Kappa container.']],
    ['Savior', 'Accept, find evidence, hand in everything.', [...CARD, 'Intelligence Center level 3 and Solar Power level 1', '8 major evidence, which come from other story chapters', '12 to 24 hours until Fence calls, Fence reputation 4.0', '5 PMCs in one raid on Interchange and 5 in one raid on Shoreline', 'BTR Driver reputation 0.4 (The Price of Independence, not Choose Your Friends Wisely)', 'Second blank RFID keycard, 5.5-hour craft']],
    ['Debtor', 'Accept, agree to find evidence, stop after 2 major evidence.', [...CARD, 'Intelligence Center level 3 and 2 major evidence', 'Access to Lightkeeper', 'Military flash drive with maps from Lighthouse, Woods, Customs, Ground Zero and Factory', '30 PMC kills on Woods and 100 PMC dogtags in one hand-over', '6 amulets from the marked rooms on Customs (1), Streets (2) and Reserve (3), with 6 marked keys', 'Lighthouse island stash key']],
    ['Fallen', 'Accept, refuse to find evidence.', [...CARD, 'Only if you kept the case: 50 military or advanced electronics, 40 repair kits and a Theta, Epsilon or Kappa container', 'Case with dangerous cargo from Reserve (RB-PKPTS key)', '1 million dollars, then 18 to 24 hours of waiting', 'Solar Power level 1', 'Second blank RFID keycard, 5.5-hour craft']],
  ],
};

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
export function routeStep(list, c, s, marks = {}, skips = {}, free = false) {
  if (c.id === 'falling-skies') return free ? null : /^keep-the-armored-case/.test(leaf(s.key)) && !gaveCase(list, marks, skips) ? { n: 0, total: 0, hint: KEEP, next: null } : null;
  const x = c.id === ID && pick(list, marks, skips); if (!x || x.state(x.t.groups.find(g => REFUSE.test(g.text))) !== 'yes') return null;
  const on = c.steps.filter(y => !y.opt && (!y.group || x.state(c.groups.find(g => g.key === y.group)) === 'yes')), i = on.indexOf(s); if (i < 0) return null;
  const k = leaf(s.key), gave = gaveCase(list, marks, skips), swipe = k === 'swipe-the-keycard-at-the-intercom-reader';
  const hint = swipe ? (s.group ? FIRST : LAST) : k === 'hand-over-the-cash-to-prapor' ? (gave ? '300 million roubles, no further tasks.' : '500 million roubles. Get Labs access and gear for Streets ready first: three tasks with a 72-hour limit follow.') : HINTS[k] || '';
  return { n: i + 1, total: on.length, hint, next: on.slice(i + 1).find(y => !marks[ID]?.[y.key]) || null };
}
