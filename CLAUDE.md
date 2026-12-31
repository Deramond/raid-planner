# Raid Planner

Quest-, Karten- und Team-Planer für Escape from Tarkov. Website: https://deramond.github.io/raid-planner/

Funktionsumfang, Datenquellen und Dateien je Aufgabe stehen in `FUNKTIONEN.md`. Vor größeren Änderungen dort nachlesen und die Datei bei neuen Funktionen ergänzen.

## Zusammenarbeit
- Mit dem Nutzer Deutsch sprechen. Die Oberfläche des Tools bleibt vollständig **Englisch**.
- Gewünschte Änderungen werden gebaut, getestet, auf `main` gepusht und online geprüft. Danach an **Strg+F5** erinnern.
- Bei „erst planen“ nichts umsetzen.

## Regeln
- Das Repo ist **öffentlich**. Nie Fortschritt, Logs, Konto-IDs, Einladungscodes oder andere persönliche Daten einchecken. `data/` und `.claude/` bleiben ignoriert.
- Spielordner und Logs nur lesen, nie verändern. Einzige Ausnahme: das Aufräumen neuer Positions-Screenshots im Screenshot-Ordner.
- Anfragen an fremde Dienste ohne persönliche Angaben (User-Agent `eft-raid-planer/1.0`).
- Bilder und Texte aus dem Wiki werden von dort geladen, nicht ins Repo kopiert.

## Technik
- Reine ES-Module in `web/`: kein Build, keine Pakete, kein Node nötig.
- Zwei Ausgaben, ein Code: Website (GitHub Pages, Speicher im Browser) und lokale Version (`server/Server.cs`, Port 4780, Speicher in `data/`). `web/api.js` trennt beide. `?web` in der Adresse erzwingt lokal die Browser-Ausgabe.
- `web/logparse.js` und `LogParser` in `server/Server.cs` müssen dasselbe Ergebnis liefern; immer beide ändern.
- Die lokale Version läuft unter Windows PowerShell 5.1 (`Add-Type`, also alte C#-Syntax).

## Konventionen
- Ansichten (`web/v_*.js`) exportieren `view`, `act` (Klicks), `chg` und `inp` (Eingaben). Rückruf: `r('calc' | 'save' | 'tab', arg)`.
- Fortschritt nur über `edit(label, [[bereich, id, wert]], anzahl)` ändern, sonst fehlt Rückgängig.
- Einstellungen: `pref(k)` / `PREFS`, je Karte `mpref(k)` / `MAPPREFS`, je Spielmodus `per(k)`.
- `logic.js`, `finder.js`, `crafts.js`, `bag.js`, `prestige.js` und `relay.js` bleiben ohne DOM, damit sie testbar sind.
- Code-Kommentare auf Deutsch ohne Umlaute.

## Testen
Nicht mit dem echten Stand testen: `web` und `server` in einen leeren Ordner außerhalb des Repos kopieren und dort starten. Der Server legt sein `data` neben `server` an.

```powershell
& "<Kopie>\server\start.ps1" -Port 4781 -NoBrowser
```

- `http://localhost:4781/tests.html`: warten, bis unten „0 Fehler“ steht. Neue Logik bekommt dort einen Test.
- `powershell -File tests\server.ps1`: prüft das Lesen der Logs in `server/Server.cs` mit erfundenen Daten, ohne Server.
- `http://localhost:4781/#raid`: Änderung im Browser ansehen, auch in Handybreite und mit `?web`. Die Konsole muss fehlerfrei sein.
- Der Browser hält alte Module fest: geänderte Dateien mit `fetch(datei, { cache: 'reload' })` neu holen.

## Veröffentlichen
Ein Push auf `main` startet `.github/workflows/pages.yml`, nach etwa einer Minute ist `web/` online. Status: `gh run list -L 1`. Spieldaten kommen zur Laufzeit von tarkov.dev; neue Quests brauchen meist keine Code-Änderung.

## Entscheidungen des Nutzers
- Nur ein Design, keine weiteren Themes.
- Dailies und Weeklies werden nicht angezeigt.
- Alle Quests einer Karte zeigen: Hauptroute orange, der Rest auf der optionalen Route blau. Ein Haken nimmt alles auf die Hauptroute.
- Eigene Quests haben auf der Karte einen dicken Ring, standardmäßig an und rot, Farbe einstellbar.
- Quest-Nummern, die sich beim aktuellen Zoom überdecken, stehen zusammen in einer Langloch-Blase („2/3/4“). Sobald sie beim Hineinzoomen nebeneinander passen, sind es wieder einzelne Kreise.
- Exfils und Transits stehen immer am Ende der Route.
- Kill-Ziele mit Gebiet bekommen Pistole und Fläche, keinen Wegpunkt.
- Benötigte Items sind einzeln abwählbar, die Route passt sich an. Items optionaler Ziele stehen in einer eigenen Liste.
- Über der Karte steht keine Leiste mit dem nächsten Ziel („Next: …“).
- Das Mausrad zoomt die Karte nicht, nur die Knöpfe + und −.
- Story: nur aktive Schritte zeigen, startbare Kapitel per Filter. Ziele ohne klaren Ort bekommen keinen Marker.
- Ziel „Prestige“: nur Quests und Story-Schritte, die das nächste Prestige zwingend verlangt.
- The Ticket: Der schnellste Weg (Koffer behalten, Ende „Survivor“) ist die Vorgabe und steht an jedem Schritt. Ausnahme: Vor Prestige 6 wird nichts vorausgewählt, der Planer fasst nur alle Wege mit Aufgaben und Material zusammen.
- Zusätzliches wie Figuren-Route und BTR ist abschaltbar und standardmäßig aus.
- Positions-Screenshots werden standardmäßig aufgeräumt (abschaltbar), nur neue und nie andere Dateien. Auf der Website erst nach einem Klick auf „Allow cleanup“, weil der Browser die Freigabe verlangt und endgültig löscht.
- Keycard-Räume in The Lab sind in der Farbe ihrer Karte markiert, standardmäßig an.
- Quest-Ziele in nummerierten Räumen zeigen die Raumnummer in Klammern hinter dem Text.
- Das Symbol für teilbare Team-Ziele steht nur bei Kill-Zielen, nicht bei Orten, Extrahieren oder Benutzen.
- Rucksackplaner: Einstellbare Anzahlen stehen standardmäßig auf 3 und haben je einen Knopf „Unlimited“.
- Kartensuche: Treffer getrennt nach „This map“ und „Other maps“.

## Von Hand gepflegte Daten
Nach Spiel-Patches prüfen: `storymap.js`, `prestige.js`, `figurines.js`, `btr.js`, `floors.js`, `maps.js`, `passdocs.js` (neue Saison), `keycards.js`, `rooms.js`, `squad.js` (nur allein lösbare Quests), `ticket.js` (Weg und Tipps) sowie `FIX`, `EXIT_NEEDS` und `TRANSIT_NEEDS` in `logic.js` und der Text zur Koffer-Entscheidung (`viewCase` in `v_profile.js`).

## Noch offen
- Prestige-Route und Live-BTR sind nicht in einem echten Raid geprüft, ebenso wenig die Such-Fundorte im Spiel.
- Die Karte `end-of-the-line` hat bei tarkov.dev (Stand 28.12.2026) weder Zeichnung noch Quests oder Container. Sie erscheint als 50-m-Raster (`plain` in `maps.js`). Gibt es dort eine Zeichnung, `svg` oder `tiles` samt Projektion und Etagen eintragen, `plain` und den Hinweis in `note` entfernen. Der Plan im Wiki ist schräg gezeichnet und taugt nicht als Untergrund.
