// Orte der Story-Ziele. tarkov.dev kennt sie nicht, deshalb hier von Hand gepflegt.
// Exakt: Tuer, Ausgang, Schluessel oder Quest-Ort aus den Spieldaten. near(): aus den Lagekarten im Wiki umgerechnet, auf etwa 10 bis 40 m genau.
// Ziele ohne eindeutigen Ort (mehrere Fundorte, nur Kapiteltext) fehlen mit Absicht.
const at = (map, x, y, z, hint) => ({ map, p: { x, y, z }, hint, near: false }), near = (map, x, y, z, hint) => ({ map, p: { x, y, z }, hint, near: true });

const PLANE = near('woods', -246, 15, -44, 'Crashed plane on the eastern side'), INTERCOM = near('shoreline', -923, -57, 271, 'Intercom at the watchtower in front of the Terminal. Keep away from the wall.');
const KEEPER = near('lighthouse', 353, 17, 548, 'Third floor of the lighthouse building, needs the encoded DSP transmitter');
const BEAR = near('lighthouse', -74, 20, 484, 'BEAR camp on the hill at the south road'), CHALET = near('lighthouse', -83, 21, -82, 'Northern blue chalet');
const ISLAND = at('shoreline', 236, -64, 442, 'House on the island'), GNEZDO = near('interchange', -366, 25, -48, 'Outpost east of the mall'), CAROUSEL = near('interchange', 70, 28, -275, 'Inside the mall, opposite the IDEA checkout');
const RYABINA = near('woods', 39, 10, -338, 'Outpost north of the sawmill'), GRAVE = near('woods', -436, 5, -43, 'Grave near the ZB-016 extraction');
const DORM314 = at('customs', 181, 7, 184, 'Three-story dorms, third floor, Dorm room 314 marked key'), DORM110 = at('customs', 231, 1, 159, 'Two-story dorms, first floor, room 110'), BUNKHOUSE = at('customs', 87, 2, -107, "Needs Reshala's bunkhouse key");
const MARKED_STREETS = [at('streets-of-tarkov', -133, 10, 273, 'Abandoned factory marked key'), at('streets-of-tarkov', 186, 1, 227, 'Mysterious room marked key')];
const MARKED_RESERVE = [at('reserve', -158, -8, 73, 'RB-BK marked key'), at('reserve', 190, -6, -225, 'RB-VO marked key'), at('reserve', -120, -13, 28, 'RB-PKPM marked key')];
const SERVERS = at('the-lab', -127, 1, -311, 'Server room on the first level, next to the hangar'), LECTURE = near('the-lab', -210, 1, -305, 'Lecture hall R16, first level'), O23 = near('the-lab', -143, 5, -408, 'Office O23, second level'), SAFE = at('the-lab', -261, 5, -373, "Kruglov's office R22, needs the black keycard");
const VICTIM = at('streets-of-tarkov', -57, 10, -146, "Third floor behind the Klimov mall, Cult victim's apartment key"), TORTURE = at('lighthouse', -302, 1, -314, "Cultist torture house. The apartment key spawns here too.");
const ZMEISKY = at('streets-of-tarkov', 101, 1, 129, 'Zmeisky 3, first floor, entrance from the backyard'), CHEKANNAYA = near('streets-of-tarkov', 228, 3, 231, 'Chekannaya 13 apartment building');
const POST = at('streets-of-tarkov', 23, 3, 107, 'Rus Post office and the post car in front of it'), CARDINAL = at('streets-of-tarkov', 132, 4, -25, 'Cardinal complex, second floor, apartment 1'), HIDDEN = at('streets-of-tarkov', 145, 4, -36, "Hidden room in A.P.'s apartment, green reprogrammed keycard");
const STORAGE = at('factory', -20, -2, 44, 'Tunnels next to the Camera Bunker Door, TerraGroup storage room keycard'), KORD = at('interchange', -204, 19, -355, 'Basement of the power station, restored Arshavin pass'), SORDI = near('shoreline', -708, -27, 98, 'Radio tower towards the Road to Customs');
const AP = near('shoreline', -290, 3, -90, 'Health resort, east wing, room 305'), TOWER = at('woods', 221, 25, -707, 'Scav bunker under the cellular tower'), DOCS = near('customs', 128, 2, -118, 'Ditch between the Scav base and the laboratory');
const SMUGGLERS = [at('shoreline', -592, -20, -118, 'Smuggler base'), at('interchange', 439, 32, 146, 'Smuggler base')], AMG = near('reserve', -121, 0, 18, 'In and around the helicopter at the parade ground; can also spawn in the black bishop basement');
const ENGINE_KEY = at('icebreaker', -1, 19, 25, 'Medical room on level 1, next to the engineer'), ENGINE = at('icebreaker', 11, 17, 26, 'Locked door on level 0, engine room keycard');
const OBSERVATION = at('the-labyrinth', 9, 1, 8, 'Observation room key');
const ULTRA = { ...near('interchange', 187, 22, -52, 'Fire into the sky anywhere in the marked area'), area: [[290, -319], [84, -319], [84, 215], [290, 215]].map(([x, z]) => ({ x, z })) };

/** Kapitel -> [Ziele (letzter Teil des Schluessels), Orte]. only: Kartenzuordnung aus dem Wiki ersetzen statt ergaenzen. */
export const SPOTS = {
  tour: [
    [['locate-the-entrance-to-the-port-terminal', 'find-a-way-to-contact-the-soldiers-at-the-terminal', 'use-the-intercom-to-contact-the-port-garrison'], [INTERCOM]],
    [['locate-the-entrance-to-the-facility-on-factory'], [at('factory', -27, -3, -43, 'Transit to The Lab in the sewer tunnel')], 1],
    [['locate-the-entrance-to-the-facility-on-streets-of-tarkov'], [at('streets-of-tarkov', 210, -7, 82, 'Transit to The Lab, underground at Klimova 16A')], 1],
    [['search-the-top-management-offices-in-the-lab'], [at('the-lab', -165, 5, -344, "Manager's office O21, second level")]],
    [['search-the-server-room-in-the-lab'], [SERVERS]],
    [['locate-the-escape-path-through-the-drainage-system-in-the-lab'], [at('the-lab', -123, -4, -258, 'Basement, at the Sewage Conduit extraction')]],
  ],
  'falling-skies': [
    [['locate-the-fallen-plane', 'retrieve-the-plane-s-flight-recorder', 'retrieve-the-armored-case', 'find-any-additional-clues'], [PLANE]],
    [['retrieve-the-flash-drive-from-one-of-the-g-wagon-suvs'], [near('shoreline', 368, -58, 314, 'G-Wagon next to the Tunnel extraction, driver side running board')]],
    [['leave-the-flight-recorder-in-the-specified-spot'], [ISLAND]],
    [['hand-over-the-flight-crew-s-transcript-to-prapor', 'hand-over-elektronik-s-secure-flash-drive-to-prapor'], [at('shoreline', 406, -52, -44, "Find it here first: chairman's house in the abandoned village")]],
  ],
  'the-ticket': [
    [['locate-the-camp-of-prapor-s-people-on-lighthouse', 'find-any-clues-about-prapor-s-people-s-intentions'], [BEAR]],
    [['gain-access-to-lightkeeper', 'talk-to-lightkeeper', 'bring-the-found-items-to-lightkeeper', 'report-to-lightkeeper', 'hand-over-the-military-flash-drive-with-compiled-data-to-lightkeeper', 'hand-over-100-pmc-dogtags-to-lightkeeper', ...['first', 'second', 'third', 'fourth', 'fifth', 'sixth'].map(n => `stash-the-${n}-amulet-in-lightkeeper-s-stash-room-on-lighthouse`)], [KEEPER]],
    [['launch-a-yellow-signal-flare-in-front-of-ultra-s-main-entrance-on-interchange'], [ULTRA]],
    [['obtain-the-experimental-signal-jammer'], [near('the-lab', -231, 5, -346, 'Possible spot: round table R21, second level'), { ...LECTURE, hint: 'Possible spot: lecture hall R16, first level' }, near('the-lab', -98, 1, -430, 'Possible spot: eastern glass laboratory in the containment block')]],
    [['obtain-the-laboratory-master-pass'], [SAFE]],
    [['collect-the-rfid-card-encryption-device-to-activate-kruglov-s-keycard'], [at('streets-of-tarkov', 227, -3, 68, "Klimova 14A, Elektronik's key, under the coffee table")]],
    [['arrive-at-the-entrance-pathway-to-the-port-terminal', 'swipe-the-keycard-at-the-intercom-reader'], [INTERCOM], 1],
    [['obtain-the-amulet-from-the-marked-room-on-customs'], [DORM314]],
    [['obtain-the-amulet-from-the-first-marked-room-on-streets-of-tarkov', 'obtain-the-amulet-from-the-second-marked-room-on-streets-of-tarkov'], MARKED_STREETS],
    [['obtain-the-amulet-from-the-first-marked-room-on-reserve', 'obtain-the-amulet-from-the-second-marked-room-on-reserve', 'obtain-the-amulet-from-the-third-marked-room-on-reserve'], MARKED_RESERVE],
  ],
  batya: [
    [['locate-the-traces-of-the-bear-special-squad', 'locate-and-obtain-the-bogatyr-squad-patch'], [at('customs', 503, 16, 92, 'Cabin on the hill, one of four possible places'), at('woods', 196, 12, -596, 'BRDM of the cargo convoy, one of four possible places'), near('reserve', -60, 15, 28, 'Upper roof of the airspace control center, one of four possible places'), { ...BEAR, hint: 'BEAR camp, one of four possible places' }]],
    [['locate-the-ryabina-outpost', 'find-more-information-about-the-bogatyr-squad', 'locate-and-obtain-a-keepsake-of-one-of-the-bogatyrs'], [RYABINA]],
    [['locate-the-carousel-outpost', 'find-the-bogatyr-squad-s-personal-notes', 'learn-more-about-strelets', 'learn-more-about-taran', 'locate-and-obtain-a-personal-item-of-one-of-the-bogatyrs', 'learn-more-about-voevoda', 'find-voevoda-s-personal-belongings', 'locate-and-obtain-the-squad-commander-s-recorder'], [CAROUSEL]],
    [['locate-the-gnezdo-outpost', 'search-the-gnezdo-outpost', 'investigate-the-bear-camp-east-of-the-ultra-mall-on-interchange'], [GNEZDO]],
    [['locate-the-ambush-spot', 'obtain-more-information-about-the-bogatyr-squad', 'inspect-moreman-s-body', 'locate-and-obtain-moreman-s-phone', 'locate-and-obtain-a-dogtag-of-one-of-the-bogatyrs'], [GRAVE]],
    [['gain-access-to-lightkeeper', 'bring-all-the-bogatyr-squad-s-items-to-lightkeeper', 'talk-to-lightkeeper', 'wait-for-lightkeeper-to-prepare-the-documents-on-the-unheard'], [KEEPER]],
    [['locate-the-traces-of-the-traitors', 'investigate-the-bear-camp-on-lighthouse'], [BEAR]],
    [['investigate-the-command-bunker-on-reserve'], [at('reserve', -115, -12, 34, 'Command bunker')]],
    [['figure-out-how-the-cultists-are-connected-to-the-general'], [{ ...ISLAND, hint: "House on the island: Voevoda's photo" }, at('woods', 196, 1, -7, 'Marked circle west of the sawmill: the note'), { ...DORM314, hint: 'The note can also be here, Dorm room 314 marked key' }]],
  ],
  'the-unheard': [
    [['learn-more-about-terragroup-s-activities', 'learn-more-about-the-fuel-mentioned-in-the-note'], [near('the-lab', -160, 1, -390, 'Laboratory next to the dome, first level'), O23]],
    [['find-more-information-about-the-special-catalyst-shipment'], [near('factory', -1, 1, -18, 'On a yellow barrel next to the hole in the floor')]],
    [['locate-rzhevsky-s-service-vehicle-and-obtain-his-personal-belongings'], [near('streets-of-tarkov', 22, 2, 367, 'Car near the LexOs dealership, drive on the center console')]],
    [['locate-and-obtain-the-documents-on-the-blue-ice-fuel-catalyst-research', 'find-as-much-information-as-possible-about-the-plans-of-the-unheard'], [STORAGE]],
    [['learn-more-about-a-p-s-activities', 'learn-more-about-a-p-s-role'], [{ ...LECTURE, hint: 'Two audio tapes in lecture hall R16' }]],
    [['search-for-any-mention-of-a-p-in-the-lab'], [{ ...O23, hint: 'Whiteboard in office O23' }, { ...SAFE, hint: 'Whiteboard in the admin office R22' }]],
    [['locate-a-p-s-room-in-the-health-resort', 'obtain-a-p-s-personal-belongings', 'obtain-a-p-s-data-storage-device'], [AP]],
    [['access-a-p-s-corporate-apartment', 'investigate-a-p-s-apartment'], [CARDINAL]],
    [['access-the-hidden-room-in-a-p-s-apartment', 'study-the-terragroup-documentation-in-a-p-s-office', 'study-the-role-of-the-blue-ice-catalyst-in-the-unheard-s-protocol', 'learn-more-about-the-unheard-s-protocol', 'figure-out-how-the-unheard-are-connected-to-tarkov'], [HIDDEN]],
  ],
  'blue-fire': [
    [['locate-and-obtain-the-device-fragment'], [at('streets-of-tarkov', 63, 8, 301, 'LexOs, second floor, Car dealership closed section key'), { ...MARKED_STREETS[1], hint: 'Or here: Mysterious room marked key' }]],
    [['plant-the-hacking-device-in-the-server-room-in-the-lab'], [SERVERS]],
    [['find-a-lead-on-item-1156'], [at('ground-zero', -18, 31, 59, 'TerraGroup building, office 4, science office key'), { ...CHALET, hint: 'Northern blue chalet, bookshelf near the central stairs' }, near('the-lab', -180, 5, -405, 'Office O22, second level')]],
    [['investigate-the-rus-post-office', 'locate-the-rus-post-car', 'obtain-the-blueprint-for-item-1156'], [POST]],
  ],
  'they-are-already-here': [
    [['locate-a-place-connected-to-the-eye-of-the-world', 'learn-more-about-the-cultist-s-victim-from-the-torture-room', 'obtain-the-key-to-the-apartment'], [TORTURE]],
    [['locate-the-cult-victim-s-apartment', 'investigate-the-victim-s-apartment', 'obtain-the-victim-s-first-audio-tape', 'obtain-and-read-the-book-that-the-cultists-planted-with-igor'], [VICTIM]],
    [['obtain-more-information-about-the-eye-of-the-world'], [DORM314, MARKED_STREETS[0], ...MARKED_RESERVE]],
    [['locate-the-place-marked-with-the-eye-of-the-world-on-lighthouse', 'investigate-the-ransacked-cultist-room-in-the-chalet', 'locate-the-victim-s-belongings', 'locate-and-obtain-the-key-mentioned-in-the-victim-s-note'], [{ ...CHALET, hint: 'Northern blue chalet, southern bedroom upstairs. The keycard is on the ATV opposite.' }]],
    [['locate-the-place-marked-with-the-eye-of-the-world-on-woods', 'investigate-the-cultists-house-marked-with-the-eye-of-the-world'], [near('woods', -126, 11, -692, 'House in the northern village')]],
    [['locate-the-place-marked-with-the-eye-of-the-world-on-shoreline', 'investigate-the-area-around-the-sordi-communications-tower', 'repair-the-sordi-tower'], [SORDI]],
    [['gain-access-to-ngo-cobalt-s-secret-facility', 'restore-power-at-the-station', 'turn-on-the-cooling-system-in-the-server-room', 'install-a-flash-drive-to-download-the-data', 'investigate-arrs-station-14-4-kord-thoroughly', 'find-a-way-to-disconnect-the-station-from-external-agents', 'restore-the-arrs-station-to-backup-settings', 'check-that-the-station-power-is-turned-on', 'collect-the-flash-drive-from-the-arrs-station'], [KORD]],
  ],
  'accidental-witness': [
    [['figure-out-where-kozlov-lived', 'read-the-note-on-kozlov-s-door', 'find-out-what-kozlov-was-involved-in', 'access-kozlov-s-room', 'investigate-kozlov-s-room'], [DORM110]],
    [['access-skier-s-accomplice-s-apartment', 'learn-more-about-skier-s-accomplice', 'investigate-the-apartment', 'read-the-documents-in-skier-s-accomplice-s-apartment'], [ZMEISKY]],
    [['locate-anastasia-s-apartment', 'learn-more-about-anastasia', 'investigate-the-entrance-of-anastasia-s-building'], [CHEKANNAYA]],
    [['locate-courier-pasha', 'search-the-ambush-spot', 'obtain-courier-pasha-s-belongings'], [near('customs', 264, 1, 159, 'Next to the two-story dorms, by the bicycle')]],
    [['locate-reshala-s-stash', 'investigate-reshala-s-bunkhouse', 'obtain-reshala-s-work-notes'], [BUNKHOUSE]],
    [['locate-kozlov-s-hideout', 'locate-and-obtain-kozlov-s-evidence'], [near('shoreline', 315, -54, 125, 'House 3 in the west village, flower bed next to the entrance')]],
  ],
  'the-labyrinth': [
    [['locate-the-entrance-to-the-underground-facility-beneath-the-health-resort'], [at('shoreline', -195, -10, -83, 'Health resort, west wing basement, Knossos LLC facility key')], 1],
    [['figure-out-what-happened-to-the-bear-squad', 'locate-the-traces-of-the-bear-squad-in-the-labyrinth'], [near('the-labyrinth', -14, 1, -24, 'Food container in front of spawn chamber 2')]],
    [['investigate-the-bear-squad-regroup-spot-at-item-1156'], [near('the-labyrinth', -8, 1, 27, 'Prototype weapon area')]],
    [['locate-the-squad-leader', 'gather-more-information-about-the-squad'], [at('the-labyrinth', 17, 0, 7, 'At the torture room')]],
    [['investigate-the-5-lab-staff-bodies'], [near('the-labyrinth', -6.5, 0, 31.5, 'Body 1'), near('the-labyrinth', -14, 0, 53, 'Body 2'), near('the-labyrinth', 12.7, 0, 33.6, 'Body 3'), { ...OBSERVATION, hint: 'Body 4, Observation room key' }, near('the-labyrinth', -5.4, 0, 9.8, 'Body 5')]],
    [['access-the-locked-office', 'listen-to-the-audio-tape-from-the-office'], [OBSERVATION]],
    [['locate-and-obtain-the-labyrinth-facility-research-report'], [near('shoreline', -272, -62, 493, 'Drain pipe next to the pier')]],
  ],
  boreas: [
    [['locate-the-equipment-under-the-cellular-tower-on-woods', 'repair-the-equipment-under-the-cellular-tower-on-woods'], [TOWER]],
    [['locate-and-obtain-the-paradigm-shipping-documentation'], [near('lighthouse', 34, 12, -849, 'Warehouse at the freight yard, table next to the lamp')]],
    [['launch-a-yellow-signal-flare-at-the-woods-transit-on-reserve'], [at('reserve', 216, -6, -202, 'Transit to Woods')], 1],
    [['hand-over-the-amg-10-fluid-to-prapor'], [AMG]],
    [['locate-and-obtain-skier-s-reports-on-customs'], [DOCS]],
    [['burn-skier-s-reports-on-customs'], [at('customs', 205, 2, -118, 'Fire barrel in the living quarters of the Scav base')]],
    [['eliminate-any-15-targets-at-the-smugglers-territories', 'eliminate-any-10-targets-at-the-smugglers-territories'], SMUGGLERS],
    [['board-the-smuggler-hovercraft-on-shoreline-or-lighthouse'], [at('shoreline', -316, -64, 526, 'Transit to the Icebreaker'), at('lighthouse', 147, 0, -183, 'Transit to the Icebreaker')]],
    [['locate-and-obtain-the-engine-room-keycard'], [ENGINE_KEY]],
    [['access-the-engine-room', 'reach-the-engine-room'], [ENGINE]],
    [['plant-the-hacking-device-in-the-server-room-in-the-lab'], [SERVERS]],
  ],
};
/** Wo sich ein Kapitel beginnen laesst. Kapitel ohne Eintrag starten bei einem Haendler oder im Hideout. */
export const STARTS = {
  batya: [near('customs', 203, 8, -127, 'Scav base, second floor, mattress below the graffiti'), at('reserve', -16, 20, 185, 'Radome on top of the white queen radar station'), near('shoreline', -151, 0, -307, 'Bunker north of the health resort'), near('woods', 267, 24, -446, 'Mattresses on top of the big rock at the USEC camp')],
  'the-unheard': [near('streets-of-tarkov', 54, 2, -66, 'TerraGroup security post, surveillance room, note on the desk'), near('streets-of-tarkov', -35, 3, -118, 'TerraGroup office, note on the cabinet next to the meeting room door'), at('ground-zero', -18, 31, 59, 'TerraGroup building, office 4, science office key. Only on Ground Zero from level 21.')],
  'blue-fire': [near('woods', -202, 5, 216, 'Green container at the Scav base, leaflet on the cabinet'), near('interchange', 480, 28, 146, 'Tent near Path to River, leaflet'), near('interchange', 262, 22, -90, 'Tent on the highway, leaflet'), near('interchange', 23, 28, -130, 'EMERCOM medical unit inside ULTRA, leaflet'), near('the-labyrinth', -8, 1, 27, 'Table in the prototype weapon area, note')],
  'they-are-already-here': [DORM314, ...MARKED_RESERVE, at('woods', -89, 13, -718, 'Marked circle in the northern village'), { ...ISLAND, hint: 'House on the island, note on the floor' }],
  'accidental-witness': [near('customs', 208, 1, 172, 'White scribbled-on car between the dormitories')],
  'the-labyrinth': [at('shoreline', -195, -10, -83, 'Transit in the west wing basement, Knossos LLC facility key')],
};
export const leaf = key => key.split('/').pop().replace(/~\d+$/, '');

/** Ergaenzt jedes Ziel um spots und die daraus bekannten Karten. */
export function locate(chapters) {
  for (const c of chapters) {
    c.starts = STARTS[c.id] || [];
    const by = {}; for (const [slugs, spots, only] of SPOTS[c.id] || []) for (const s of slugs) by[s] = { spots, only };
    for (const s of c.steps) { const x = by[leaf(s.key)]; s.spots = x?.spots || []; if (x) s.maps = [...new Set([...(x.only ? [] : s.maps), ...x.spots.map(p => p.map)])]; }
    // Prapors Beweisordner liegen alle in The Lab, je an drei moeglichen Orten.
    if (c.id === 'the-ticket') for (const s of c.steps) if (/^(convert-the-evidence-folders|obtain-the-item-folder-with-terragroup)/.test(leaf(s.key)) && !s.maps.includes('the-lab')) s.maps.push('the-lab');
    // Das Wiki nennt diese Oberziele vor dem Jammer, sie gehen aber erst mit ihm. Die Schluessel bleiben, damit alte Haken weiter gelten.
    if (c.id === 'the-ticket') {
      const late = c.steps.filter(s => ['unlock-the-armored-case', 'obtain-the-ticket'].includes(s.key)), rest = c.steps.filter(s => !late.includes(s)), i = rest.findIndex(s => s.key === 'use-the-experimental-signal-jammer-to-unlock-the-case');
      if (i >= 0) c.steps = [...rest.slice(0, i + 1), ...late, ...rest.slice(i + 1)];
    }
  }
  return chapters;
}
