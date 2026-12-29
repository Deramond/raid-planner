// tarkov.dev liefert zeitweise fuer alle Karten keine lose Beute (zuletzt am 29.12.2026). Dann gelten die letzten guten Fundorte weiter. Kein DOM.
/** Fehlt die lose Beute aller Karten? Einzelne Karten ohne Beute sind normal. */
export const noLoot = maps => !Object.values(maps).some(m => m.lootLoose?.length);
/** Lose Beute je Karte zum Aufheben, nur was die Karte braucht. */
export const packLoot = maps => Object.fromEntries(Object.values(maps).filter(m => m.lootLoose?.length).map(m => [m.normalizedName, m.lootLoose.map(l => ({ position: l.position, items: l.items }))]));
/** Aufgehobene Beute einsetzen. */
export const fillLoot = (maps, saved) => { for (const m of Object.values(maps)) if (saved[m.normalizedName]) m.lootLoose = saved[m.normalizedName]; };
/** Kartendaten mit Beute: bei einer Luecke erst neu laden (der Zwischenspeicher kann den leeren Stand halten), sonst der letzte gute Stand. again() laedt neu, store: { get, put }. */
export async function withLoot(data, again, store) {
  if (noLoot(data.maps) && again) { const d = await again().catch(() => null); if (d?.maps && !noLoot(d.maps)) data = d; }
  if (!noLoot(data.maps)) await store.put(() => packLoot(data.maps)).catch(() => {});
  else { const old = await store.get().catch(() => null); if (old) fillLoot(data.maps, old); }
  return data;
}
