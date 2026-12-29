// Raumnummern zu Quest-Zielen, deren Ort in einem nummerierten Raum liegt. Kein DOM. Von Hand nach dem Wiki; neue Quests bekommen die Nummer aus ihrem Schluessel.
/** Ziel-Id: Raum. Was nach dem Komma steht (Fluegel, Gebaeude), entfaellt, wenn es schon im Ziel steht. */
export const ROOMS = {
  // Customs
  '5a3fb73b86f77458e0324376': 'Room 206, two-story dorms', // Operation Aquarius
  '5969fa4886f7741ddb481544': 'Room 114, two-story dorms', // Pharmacist
  '597a0be986f774273b74f673': 'Room 220, three-story dorms', '597a0bb486f77426d66c0634': 'Room 220, three-story dorms', // Chemical - Part 2
  '66dad1f22edc2103eb176de8': 'Room 212, three-story dorms', // Is This a Reference?
  // Raum des Champions: hat selbst keine Nummer
  '664ef2e5c11296c444642040': 'between rooms 209 and 211, three-story dorms', '6658eb28849643547f210708': 'between rooms 209 and 211, three-story dorms', '67e993b1ac26bf29380a320e': 'between rooms 209 and 211, three-story dorms',
  // Shoreline, Health Resort
  '5a68760f86f7743cc55d8709': 'Room 306, west wing', // Health Care Privacy - Part 2
  '5a2819c886f77460ba564f38': 'Room 108, east wing', '5a3ba76486f7744d39436da2': 'Room 108, east wing', // Tracker
  '5a2e958d86f77416be092111': 'Room 328, east wing', // Wet Job - Part 5
  '5a3ba62786f7742c9d4f5ee9': 'Room 220, east wing', '5a3ba65f86f7743af1475f11': 'Room 219, west wing', // I Need More Power
  '5a28183186f774398675d127': 'Room 306, east wing', // Cargo X
  '5d357e0e86f7745b3f307c56': 'Room 303, west wing', '5d357e8786f7745b5e66a51a': 'Room 303, west wing', // Nostalgia
  '5f0488c590eea473df674002': 'Room 110, east wing', // Chemistry Closet
  '5a2806f886f774513d3e69f5': 'Room 321, east wing', '666733e3f2c2969cf600991b': 'Room 321, east wing', // Weapons Circulation, Small Business - Part 3
  // Streets of Tarkov
  '63a7d8665199ab1f7d4a7747': 'Room 215', '639136fa9444fb141f4e6eef': 'Room 215', // Watching You
  '63a7cd3aee7b4d0d5507baee': 'Room 206', '6a5a95f70cfa2d5efcf39d77': 'Room 206', // Debtor, House Arrest
  '63a7d767f32fa1316250c3da': 'Cell 1', // House Arrest
  '63a7d8f404d3dc28a52a2104': 'Apartment 10', '639135bbc115f907b14700a7': 'Apartment 10', '63a7da6f5199ab1f7d4a774a': 'Apartment 10', // Audiophile, Ballet Lover
  '63a7d2acee7b4d0d5507baf2': 'Apartment 8', '639c359f0a20a7001f00c7a8': 'Apartment 8', '63a7d315f32fa1316250c3d2': 'Apartment 10', '639c39807c1532d85b0162a9': 'Apartment 10', // Spotter
  // The Lab
  '63a7cfe104d3dc28a52a20fc': 'Room G12', '639ae49a5e3c9b787264d675': 'Room O21', // Following the Bread Crumbs
  '6672e47f25ab92726912c3e5': 'Room O11', // Quality Standard
};
/** Raum aus den Schluesseln des Ziels, nur wenn alle denselben nennen. */
function fromKeys(o, item) {
  const l = new Set(Object.values(o.need || {}).flat(2).map(k => { const n = item(k), m = /\b(room|apartment) (\d+)\b/i.exec(n), w = /\b(east|west) wing\b/i.exec(n); return m ? (/^r/i.test(m[1]) ? 'Room ' : 'Apartment ') + m[2] + (w ? ', ' + w[0].toLowerCase() : '') : ''; }));
  return l.size === 1 ? [...l][0] : '';
}
/** Text fuer die Klammer hinter einem Ziel. Leer, wenn es keinen Raum gibt oder die Nummer schon im Ziel steht. */
export function roomOf(o, item) {
  const r = ROOMS[o.id] || fromKeys(o, item); if (!r) return '';
  const [room, ...more] = r.split(', '), low = o.text.toLowerCase();
  if (room.match(/\w*\d+/g).every(n => new RegExp(`\\b${n}\\b`, 'i').test(o.text))) return '';
  return [room, ...more.filter(x => !low.includes(x))].join(', ');
}
