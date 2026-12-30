// Welche Kill-Ziele Mitspieler der Gruppe fuer einen erledigen koennen (seit Patch 1.1.0.0). Kein DOM. Von Hand gepflegt.
// Das Spiel kennzeichnet das je Ziel (isNotGroupProgress), tarkov.dev liefert das Feld nicht. Regel nach echten Spieldaten:
// Das Feld gibt es nur bei Zaehl-Zielen (Kills, Orte, Extrahieren, Benutzen), und dort ist fast alles teilbar. Finden, Abgeben, Platzieren und Markieren haben es nicht.
// Auf Wunsch des Nutzers steht das Symbol nur bei Kill-Zielen, obwohl das Spiel auch Orte, Extrahieren und Benutzen teilt.
const TYPES = new Set(['shoot']);
/** Laut Patchnotes nur allein, erkannt am Titel der Wiki-Seite. „Aehnliche Questreihen“ nennt der Entwickler nicht; hier ergaenzen, sobald bekannt. */
const SOLO = /\/wiki\/The_(Punisher|Tarkov_Shooter)_-_Part_/;
/** Einzelne Ziele, die von der Regel abweichen. Ziel-Id: Symbol ja/nein. */
export const EXCEPT = {};
export const squadHelp = (o, wiki) => EXCEPT[o.id] ?? (TYPES.has(o.type) && !SOLO.test(wiki || ''));
