// Kartenprojektion (Werte aus dem Open-Source-Projekt the-hideout/tarkov-dev).
// tf = [scaleX, marginX, scaleY, marginY], bounds = [[x,z],[x,z]] in Spielkoordinaten.
const tiles = 'https://assets.tarkov.dev/maps/';
export const MAPS = {
  'ground-zero': { name: 'Ground Zero', svg: 'GroundZero.svg', rot: 180, tf: [0.524, 167.3, 0.524, 65.1], bounds: [[249, -124], [-99, 364]], base: 'Ground_Level', floors: ['Underground_Level', 'Second_Floor', 'Third_Floor'] },
  factory: { name: 'Factory', svg: 'Factory.svg', rot: 90, tf: [1.629765625, 119.85296406250002, 1.629765625, 139.41015156250003], bounds: [[77, -64.5], [-65.5, 67.4]], base: 'Ground_Floor', floors: ['Basement', 'Second_Floor', 'Third_Floor'] },
  customs: { name: 'Customs', svg: 'Customs.svg', rot: 180, tf: [0.23896557775529176, 168.6241482183996, 0.23896557775529176, 136.3617596092633], bounds: [[698, -307], [-372, 237]], base: 'Ground_Level', floors: ['Underground_Level', 'Second_Floor', 'Third_Floor'] },
  woods: { name: 'Woods', svg: 'Woods.svg', rot: 180, tf: [0.1855, 112.95, 0.1855, 167.85], bounds: [[646, -914], [-761, 442]], base: 'Ground_Level', floors: [] },
  shoreline: { name: 'Shoreline', svg: 'Shoreline.svg', rot: 180, tf: [0.16, 83.2, 0.16, 111.1], bounds: [[504, -415], [-1056, 618]], base: 'Ground_Level', floors: ['Underground_Level', 'Second_Floor', 'Third_Floor'] },
  interchange: { name: 'Interchange', svg: 'Interchange.svg', rot: 180, tf: [0.23344884187488602, 149.40725879992706, 0.23344884187488602, 129.91593048969543], bounds: [[598, -442], [-433, 426]], base: 'Ground_Level', floors: ['First_Floor', 'Second_Floor'] },
  reserve: { name: 'Reserve', svg: 'Reserve.svg', rot: 180, tf: [0.395, 122, 0.395, 137.65], bounds: [[289, -274], [-303, 272]], base: 'Ground_Level', floors: ['Bunkers'] },
  lighthouse: { name: 'Lighthouse', svg: 'Lighthouse.svg', rot: 180, tf: [0.2, 0, 0.2, 0], bounds: [[515, -998], [-545, 725]], base: 'Ground_Level', floors: [] },
  'streets-of-tarkov': { name: 'Streets of Tarkov', svg: 'StreetsOfTarkov.svg', rot: 180, tf: [0.38, 0, 0.38, 0], bounds: [[323, -295], [-280, 532]], base: 'Ground_Level', floors: ['Underground_Level', 'Second_Floor', 'Third_Floor', 'Fourth_Floor', 'Fifth_Floor'] },
  'the-lab': { name: 'The Lab', tiles: tiles + 'labs_v4/1st/{z}/{x}/{y}.png', tile: 175, rot: 270, tf: [0.575, 281.2, 0.575, 193.7], bounds: [[-80, -477], [-287, -193]], floors: [] },
  'the-labyrinth': { name: 'The Labyrinth', tiles: tiles + 'labyrinth/main/{z}/{x}/{y}.png', rot: 270, tf: [2.115, 85.5, 2.115, 128], bounds: [[-52, -37], [53, 76]], floors: [] },
  terminal: { name: 'Terminal', svg: 'Terminal.svg', rot: 180, tf: [0.2612244897959184, 109.71428571428572, 0.2612244897959184, 143.67346938775512], bounds: [[463, -580], [-433, 475]], base: 'Ground_Level', floors: [] },
  icebreaker: { name: 'Icebreaker', tiles: 'https://maps.tarkov.dev/icebreaker/0_infirmary/{z}/{x}/{y}.png', rot: 180, tf: [1.4151464897733554, 30.99170812603648, 1.4151464897733554, 128.35378662244335], bounds: [[21.9, -90.7], [-22.1, 90.2]], floors: [] },
  // Noch keine Zeichnung mit Koordinaten: Raster statt Bild. Sobald tarkov.dev eine hat, svg oder tiles eintragen und plain entfernen.
  'end-of-the-line': { name: 'End of the Line', plain: true, rot: 180, tf: [0.5, 0, 0.5, 0], bounds: [[100, -110], [-205, 230]], floors: [], plan: 'https://escapefromtarkov.fandom.com/wiki/End_of_the_Line#Ingame_Map',
    note: 'There is no drawing for this map yet. Markers are at their real positions on a 50 m grid, but tunnels and upper levels overlap. You get here by transit from Woods, or directly with the item under “Required items”. Flooded Basement: lower the water in the train station control room first, no backpack allowed.' },
};

// Varianten derselben Karte zaehlen als eine Raid-Entscheidung.
const VARIANT = { 'night-factory': 'factory', 'ground-zero-21': 'ground-zero', 'ground-zero-tutorial': 'ground-zero', 'the-lab-dark': 'the-lab' };
export const mapKey = n => VARIANT[n] || n;

export const PRESET = {
  sandbox_start_preset: 'ground-zero', sandbox_preset: 'ground-zero', sandbox_high_preset: 'ground-zero',
  shopping_mall: 'interchange', customs_preset: 'customs', factory_day_preset: 'factory', factory_night_preset: 'factory',
  woods_preset: 'woods', shoreline_preset: 'shoreline', laboratory_preset: 'the-lab', city_preset: 'streets-of-tarkov',
  lighthouse_preset: 'lighthouse', rezerv_base_preset: 'reserve', end_of_line_preset: 'end-of-the-line',
};
export function presetToMap(p) {
  if (PRESET[p]) return PRESET[p];
  // Laengere Namen zuerst, sonst wird 'labyrinth' als 'lab' erkannt.
  const word = k => k.replace('the-', '').split('-')[0];
  const hit = Object.keys(MAPS).sort((a, b) => word(b).length - word(a).length).find(k => p.includes(word(k)));
  return hit || null;
}

export function project(key, x, z) {
  const m = MAPS[key], a = m.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [m.tf[0] * (x * c - z * s) + m.tf[1], -m.tf[2] * (x * s + z * c) + m.tf[3]];
}
