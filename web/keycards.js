// Raeume in The Lab, die eine Keycard oeffnet. Kein DOM. Die Orte kommen aus den Schloessern von tarkov.dev, von Hand sind nur Farbe und Raumname (Wiki).
/** Schluessel-Id: [Farbname, Farbe, [[Kuerzel, Beschreibung, x, z]]]; x und z ordnen ein Schloss seinem Raum zu. */
export const CARDS = {
  '5c1d0f4986f7744bb01837fa': ['Black', '#15181a', [['G12', "Laboratory experiment's area", -131, -349], ['R22', "Kruglov's office with safe", -265, -373]]],
  '5c1d0c5f86f7744bb2683cf0': ['Blue', '#2f7de0', [['G11', 'Quarantine zone', -123, -407]]],
  '5c1d0dc586f7744baf2e7b79': ['Green', '#2fae55', [['G22', 'Laboratory block', -136, -347]]],
  '5c1d0efb86f7744baf2e7b7b': ['Red', '#dc3030', [['R23', 'Security arsenal', -257, -323]]],
  '5c1e495a86f7743109743dfb': ['Violet', '#9a4fe0', [['R23', 'Security post', -262, -317]]],
  '5c1d0d6d86f7744bb2683e1f': ['Yellow', '#f2cf2e', [['Alarm', 'Parking garage alarm system control room', -213, -377]]],
  '5efde6b4f5448336730dbd61': ['Blue marking', '#8fd0ff', [['Sanitar', "Sanitar's room", -130, -340]]],
  '6711039f9e648049e50b3307': ['Residential unit', '#f1f3f4', [['Unit 7', 'Residential unit no. 7 in the containment block', -117, -440]]],
};
const NEAR = 15; // Meter

/** Keycard-Raeume einer Karte: [{ key, card, color, short, name, p }]. Mehrere Schloesser desselben Raums ergeben eine Markierung in ihrer Mitte. */
export function cardRooms(info) {
  const out = [];
  for (const l of info.locks) {
    const c = CARDS[l.key], p = l.position; if (!c || !p) continue;
    const r = c[2].find(r => Math.hypot(r[2] - p.x, r[3] - p.z) < NEAR); if (!r) continue;
    const x = out.find(x => x.r === r); if (x) x.at.push(p); else out.push({ r, key: l.key, card: c[0], color: c[1], short: r[0], name: r[1], at: [p] });
  }
  const mid = (l, k) => l.reduce((s, p) => s + p[k], 0) / l.length;
  return out.map(({ r, at, ...x }) => ({ ...x, p: { x: mid(at, 'x'), y: mid(at, 'y'), z: mid(at, 'z') } }));
}
