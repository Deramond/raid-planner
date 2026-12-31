# Funktionsvergleich mit TarkovTracker

Stand: 25.12.2026. Grundlage waren die Seiten, Menüs und Einstellungen von TarkovTracker. Der Code hier ist selbst geschrieben; aus TarkovTracker (GPL-3.0) wurde nichts übernommen.

## Vorhanden

| Bereich | Umfang | Seite |
|---|---|---|
| Übersicht | Fortschritt für Quests, Kappa, Leuchtturmwärter, Hideout, Story und Prestige; nächste Quests mit Begründung; Kappa-Prognose; Aktivität; Verlauf; Bild zum Teilen | Übersicht |
| Quests | Status-Reiter, Filter nach Händler, Karte, Art und Schlüssel, Sortierung, gespeicherte Filter, Merken, Ausblenden, Links, vorherige und folgende Quests, Zähler zurücksetzen | Quests |
| Quest-Graph | Je Händler, Kappa, Leuchtturmwärter oder einzelne Kette; zwei Richtungen, Zoom | Quests > Graph |
| Karten | Etagen, PMC-, Scav- und gemeinsame Ausgänge, Übergänge, Startpunkte, Bosse mit Chance, verschlossene Türen, Schalter, Waffen, Gefahrenzonen, BTR-Fahrweg mit Haltepunkten, Beute-Container nach Art, Fundorte der Battlepass-Dokumente; Farben je Quest oder Zielart; nummerierte Orte aller Quests ohne Überlagerung, eng beieinander liegende als eine Blase „2/3/4“ mit einzeln klickbaren Nummern, die sich beim Hineinzoomen trennt (`bundle` in `web/mapview.js`), Zielgebiete als Fläche, Quest-Vorschau beim Klick; automatische Kartenwahl per Screenshot; Höhe über den Balken unter der Karte ziehbar (Doppelklick: Standard), Vollbild, Koordinaten, Tastatur | Nächster Raid |
| Raumnummern | Liegt ein Quest-Ziel in einem nummerierten Raum, steht die Nummer in Klammern dahinter, z. B. „(Room 206, two-story dorms)“, außer sie steht schon im Ziel. Tabelle nach dem Wiki in `web/rooms.js`; neue Quests bekommen sie aus dem Namen ihres Schlüssels | Quests, Nächster Raid |
| Teilbare Ziele | Zwei Personen als Symbol hinter Kill-Zielen, die auch Mitspieler der Gruppe erledigen können (Spiel ab 1.1.0.0), und hinter dem Questnamen, wenn das für mindestens ein Pflichtziel gilt. tarkov.dev liefert die Kennzeichnung nicht, deshalb Regel in `web/squad.js`: alle Kill-Ziele außer The Punisher und The Tarkov Shooter. Abweichungen im Spiel dort in `EXCEPT` eintragen | Quests, Nächster Raid |
| Keycard-Räume | Räume in The Lab, die eine Keycard öffnet, in der Farbe der Karte mit Raumkürzel; Standard an, Filter „Keycard rooms“. Klick zeigt in der Suche, wo es die Karte gibt. Orte aus den Schlössern von tarkov.dev, Farben und Raumnamen in `web/keycards.js` | Nächster Raid |
| Suche auf der Karte | Feld oben links: Schlüssel mit Tür und Fundorten, Items, Quest-Items, Figuren, Container, Ausgänge, Übergänge, Schalter, Waffen, Bosse, BTR-Haltepunkte; zeigt auch, was es nur auf anderen Karten gibt. Türen sind gelbe Fähnchen, Fundorte grüne Punkte. Orte aus den Spieldaten von tarkov.dev, bei Schlüsseln zusätzlich der Fundort-Text aus dem Wiki (`web/finder.js`, `web/v_find.js`) | Nächster Raid |
| Story | 10 Kapitel mit Zielen, Bedingungen und Enden; ✦ führt zum Ort auf der Karte | Story |
| Story-Marker | Violette ✦ nur für Schritte, die gerade dran sind; Umriss-✦ für Startorte noch nicht begonnener Kapitel (Filter „Startable story chapters“); Vorschau mit Hinweis | Next raid |
| Story-Filter | Active: laufende Kapitel mit aktuellem Schritt; Can start: Kapitel, die sich beginnen lassen, mit Ort; All: alles | Story |
| Story-Hinweis bei der Kartenwahl | Beim Ziel „Prestige“ steht unter dem Kartennamen, wenn die beste Karte nur wegen der Story vorn liegt, mit dem Schritt und der Karte, die nach Quests allein vorn läge. Dafür wird die Rangliste ohne Story nachgerechnet (`storyLead` in `web/logic.js`). Er entfällt, wenn die Karte auch so vorn läge, und im laufenden Raid auf ihr | Nächster Raid |
| Route und optionale Route | Orange: bester Raid pro Minute. Blau gepunktet: führt ab dem Ende der Route durch alle übrigen Quests der Karte; unter Filter abschaltbar. Haken „Include optional quests in the route“ im Quest-Menü (Standard aus): alle Quests der Karte auf der orangen Route, die Kartenwertung bleibt (`merge` in `web/logic.js`) |
| Eigene Quests hervorheben | Dicker Ring um die Markierungen eigener Quests, Standard an und rot; Schalter und Farbe in den Einstellungen unter „Maps“. Quests, die nur Mitspieler haben, behalten den Ring in deren Farbe | Next raid | Next raid |
| Required items | Schlüssel, Ausrüstung und Mitbringsel für den Raid als Liste unter der Karte | Next raid |
| Kill-Gebiete | Abschuss-Ziele mit Gebiet: Pistole und Fläche statt Nummer, kein Wegpunkt | Next raid |
| Team | Position immer, Quests wahlweise; Mitspieler mit Blickrichtung und Spur auf der Karte, gemeinsame Kartenwertung, Route und nächste Raids, wahlweise alle gleich, Rückstand aufholen oder ein Spieler zuerst; Tool als Zip für Mitspieler | Team |
| Karten ignorieren | Unter „Maps“ angehakte Karten fehlen in Rangliste, Vorschau, Suchen, Bossliste und Kartenauswahl. Quests, die ohne sie nicht fertig werden, fallen aus der Planung und stehen am Ende der Questliste (`blockedQuests` in `web/logic.js`). Angeheftete Quests bleiben, ein laufender Raid wird immer gezeigt, Items dafür bleiben auf der Behalten-Liste. Beim Ziel „Prestige“ warnt ein großer Hinweis, wenn eine ignorierte Karte das nächste Prestige verhindert, mit Knopf zum Zurückholen (`prestigeStops` in `web/logic.js`, `storyStops` in `web/progress.js`, `viewStops` in `web/v_profile.js`) | Einstellungen, Nächster Raid |
| Koffer-Entscheidung | Beim Ziel „Prestige“ rät ein großer Hinweis, den gepanzerten Koffer am Ende von Falling Skies zu behalten: kürzester Weg zum Ticket. Er erscheint ab dem Schritt, der den Koffer holt, und nur, wenn das nächste Prestige das Ticket verlangt (4 bis 6). Er nennt, was für The Ticket noch vorzubereiten ist; vor Prestige 6 ohne Empfehlung. Zwei Knöpfe („I kept the case“, „I gave it to Prapor“) schließen Falling Skies ab und wählen den Weg in The Ticket; ist das Kapitel schon fertig, fragt der Hinweis nach (`caseChoice` und `caseRoute` in `web/progress.js`, Text von Hand in `viewCase` in `web/v_profile.js`) | Nächster Raid, Story |
| Schnellster Weg durch The Ticket | Vorgabe, solange nichts anderes gewählt ist: Koffer behalten, Mr. Kerman ablehnen, Ende „Survivor“. Jeder Schritt darauf trägt die Marke „Fastest route, step x of y“, oft mit Tipp (Wartezeit, Vorbereitung) und dem nächsten Schritt. Eigene Angaben, Haken und ein anderes Ende unter „Your ending“ gehen vor. Die Vorgabe wird nur berechnet, nie gespeichert (`fastRoute`, `routeStep` und Tipps in `web/ticket.js`, Anzeige `routeNote` und `viewRoute` in `web/v_profile.js`, lesen über `routes()` in `web/core.js`) | Story, Nächster Raid |
| Alle Wege durch The Ticket | Im letzten Durchlauf (Prestige 5, nächstes Ziel 6) gibt es keine Vorgabe. Stattdessen stehen Koffer-Entscheidung und alle vier Enden mit Aufgaben, Material, Kosten und Wartezeiten nebeneinander. Der Planer folgt nur eigenen Angaben; aus einem gewählten Ende ergeben sich die Bedingungen dahinter (`lastRun` in `web/core.js`, `free` in `fastRoute` und Tabelle `WAYS` in `web/ticket.js`, Anzeige `viewWays` in `web/v_profile.js`) | Story, Nächster Raid |
| Gym-Erinnerung | Orangener Balken über der Karte, sobald wieder trainiert werden kann. Training steht nicht in den Spiel-Logs, deshalb zählt der Klick auf „I trained“; ein Prestige setzt den Timer zurück (`gymTimer` in `web/progress.js`); Wartezeit (Standard 24 Stunden) und Abschalten in den Einstellungen unter „Display“ | Nächster Raid |
| Crafts | Rangliste nach Geld oder Crafting-Erfahrung pro Stunde, dazu je Station die drei besten Rezepte zum günstigen Leveln, mit Flohmarktpreisen (24-Stunden-Schnitt) von tarkov.dev | Crafts |
| Rucksackplaner | Automatik: Waffen nach Größe oder Namen angeben, dazu Ziel (meiste freie Plätze, günstigste, leichteste), Hauptrucksack, Zahl zusätzlicher Rucksäcke und Westen, Budget, freie Plätze und Bezugsquellen, wahlweise alle samt nicht käuflicher Teile, die das Ergebnis dann nennt (Anzahlen stehen auf 3, je ein Knopf „Unlimited“ hebt sie auf; die Suche endet dann, wenn nichts mehr passt, oder nach 12 Sekunden); das Tool sucht die beste Verschachtelung und zeichnet jedes Teil mit Buchstabe und Fächern. Von Hand: Teile hinzufügen, ziehen, drehen (R), in andere Behälter legen; ein automatisches Ergebnis lässt sich übernehmen. Liste aller Rucksäcke und Westen mit Maßen, Gewinn beim Verschachteln, Händler, Tausch, Flohmarkt oder nicht käuflich; eigener Bestand zählt in der Automatik als kostenlos. Packen und Suche in `web/bag.js` (Strahlsuche, also sehr gute, nicht bewiesen beste Lösungen), Ansicht in `web/v_bag.js`. Maße, Filter und Preise von tarkov.dev; die Anordnung der Westenfächer und Maße bei geklapptem Schaft liefert es nicht. Höchstens 5 Behälter ineinander, weil das Spiel seit 0.16.8.0 ab 7 löscht | Backpack |
| Quest-Menü | Seitenleiste neben der Karte ein- und ausklappbar | Next raid |
| Gegenstände | Bedarf aus Quests und Hideout, Buchen auf den dringendsten Bedarf, Behalten oder Verkaufen, Preise bei Händlern, Herstellung, Tausch | Gegenstände |
| Hideout | Stufen, Teile, Voraussetzungen, Herstellungen, Startstufen je Spielversion | Hideout |
| Hideout-Planung | Unter „Plan an upgrade“ eine oder mehrere Zielstationen mit Stufe wählen, gemeinsame Voraussetzungen zählen einmal: alle dafür nötigen Ausbauten in Baureihenfolge, die Items, die im Raid gefunden sein müssen, und getrennt die kaufbaren. Gebaute Stufen und gebuchte Teile zählen nicht mehr mit (`hideoutPlan` in `web/progress.js`, `viewPlan` in `web/v_world.js`) | Hideout |
| Händler | Stufe und Ansehen berechnet, von Hand korrigierbar | Händler |
| Prestige | Aus den Logs erkannt; Bedingungen, Belohnungen, Mitnahme-Fläche | Profil |
| Archiv | Eingaben werden bei Prestige und Neustart archiviert und lassen sich zurückholen; Durchläufe im Vergleich | Profil |
| Fertigkeiten, Erfolge | Eintragen oder aus dem tarkov.dev-Profil holen | Profil |
| Log-Prüfung | Automatisch alle 4 Sekunden; Widersprüche, Spielversionen, Konten, Pause, Startdatum | Einstellungen |
| Sicherungen | Täglich automatisch, von Hand, als Datei; vor jedem Zurücksetzen und Import. Die Datei enthält auch Quests, Raids und Prestige aus den Logs und reicht so für den Umzug auf einen anderen PC; dort zählen sie mit den neuen Logs zusammen, Doppeltes einmal (`packLogs`, `mergeLogs` in `web/progress.js`) | Einstellungen |
| Import | Eigene Sicherung, TarkovTracker-Sicherung, tarkov.dev-Profil | Einstellungen |
| Nachschlagen | Munition, Panzerplatten, Bosse, Saison-Modifikatoren, Links | Nachschlagen |
| Bedienung | Suche über alles, Rückgängig, eigene Tastenkürzel, Privatmodus, Einrichtung, Stream-Overlay | überall |

Zusätzlich, ohne Gegenstück bei TarkovTracker: Kartenempfehlung mit Punktzahl, Route und Packliste, Vorschau auf die nächsten sechs Raids, Raid-Uhr nach deinen Screenshots.

Nur für einen Raid: Quests auslassen ("Not this raid") und den Ausgang wählen, wenn Quests verschiedene verlangen. Beides endet mit dem nächsten Raid.

Ziel „Prestige“ im Quest-Menü (ersetzt „Kappa“): Auf der Route stehen nur Quests, die das nächste Prestige verlangt, samt ihren Vorgängern, dazu die Pflichtschritte der dafür nötigen Story-Kapitel und selbst angeheftete Quests. Kartenwahl und Vorausplanung richten sich danach. Alle übrigen Quests kommen auf die optionale Route, solange das nötige Level fehlt nach Erfahrung geordnet. Der Story-Stand kommt aus den Haken unter „Story“, da die Logs ihn nicht enthalten. Das „Ticket“ für Prestige 4 und 5 gilt als erreicht, sobald der gepanzerte Koffer im Kapitel The Ticket geöffnet ist. Darunter steht, was für das nächste Prestige noch offen ist. Die Prestige-Quest „New Beginning“ und die Story-Bedingungen, die tarkov.dev für PvE nicht liefert, stehen in `web/prestige.js`; die Ziele für Prestige 5 und 6 stammen aus nur einer Quelle.
BTR-Fahrweg (Karte > Filter > „BTR path and stops“, Standard aus): alle Strecken, die der BTR auf Woods, Streets und Lighthouse nehmen kann; welche er fährt, wechselt je Raid. Die Linien stehen in `web/btr.js`: Routen nach TarkovQuestie, Verlauf auf den Straßen der Karte berechnet, Haltepunkte auf Lighthouse ungefähr.

Battlepass-Dokumente (Karte > Filter > „Battle Pass“, Standard aus): Fundorte der acht Dokumentarten, zusammen oder einzeln wählbar. Die Orte kommen zur Laufzeit aus der losen Beute von tarkov.dev, `web/passdocs.js` kennt nur die Item-Ids je Saison. Je Karte gilt die neueste Saison, für die es dort Orte gibt; ist das nicht die laufende, sagt es der Filter. Stand 29.12.2026 liefert tarkov.dev nur Orte aus Saison 1 und für End of the Line und Terminal keine. Eine neue Saison braucht dort je Art eine weitere Item-Id. Liefert tarkov.dev für alle Karten keine lose Beute, lädt `web/lootgap.js` neu und nimmt sonst den letzten guten Stand aus dem Browser; das gilt auch für die Fundorte der Kartensuche.

BTR live: Ist die Ebene an und läuft ein Raid auf einer dieser Karten, fährt der BTR als Symbol mit. Das ist eine Schätzung: Das Spiel schreibt bei fast jeder Abfahrt von einem Haltepunkt eine Zeile ins output-Log, aber ohne Ort. `web/btrlive.js` vergleicht die Abstände der Abfahrten mit den vier Routen der Karte und berechnet daraus Route, letzten Halt und laufende Position. Solange mehrere Routen passen, erscheinen mehrere Symbole mit Prozentangabe. Klick auf einen Haltepunkt meldet „BTR steht gerade hier“ und legt die Route schneller fest; ein zweiter Klick nimmt es zurück. Tempo und Haltezeiten sind an Abfahrten echter Raids geeicht.
Benötigte Items sind abwählbar: Route und Kartenwertung lassen dann weg, was sie braucht. Gilt, bis das Item wieder angehakt wird.

Items der Mitspieler sind einblendbar (Waffen, Ausrüstung, Schlüssel, Quest-Items je Karte, auch für Quests, die überall gehen).

Pflichtausrüstung wird vollständig angezeigt: jedes Kleidungsstück, jede Waffe und jeder vorgeschriebene Aufsatz einzeln.

Schlüssel sind je Ziel zugeordnet (alle nötig oder einer reicht) und werden gegen die Schlösser der Karte geprüft. Bekannte Fehler in den Quest-Daten korrigiert die Tabelle `FIX` in `web/logic.js`.

Items für optionale Quest-Ziele stehen in einer eigenen, abwählbaren Liste; die Route plant diese Ziele nicht ein.

Verlangt eine Quest einen Ausgang mit Bedingung (Geld fürs Auto, grüne Leuchtpatrone, Eispickel und Paracord, Schlüssel, Zugangskarte), stehen die Items dafür bei den benötigten Items und sind ebenso abwählbar. Was die Daten nicht nennen, steht in `EXIT_NEEDS` und `TRANSIT_NEEDS` in `web/logic.js`.

Die Karte wechselt selbst auf die passende Etage: bei jedem neuen Screenshot auf die eigene, beim Öffnen einer Markierung auf deren Etage. Eine von Hand gewählte Etage bleibt bis dahin stehen.

Screenshot-Ordner aufräumen (Settings > Live position > „Clean up position screenshots“, Standard an): Screenshots mit Position im Namen verschwinden eine Minute nach der Aufnahme, die Position bleibt auf der Karte. Ältere als das Einschalten (oder der Wechsel des Ordners) und alle anderen Dateien bleiben liegen. Lokale Version: Papierkorb, Zustand in `data/shotclean.txt`. Website: endgültig gelöscht, weil Browser keinen Papierkorb kennen; dafür braucht es einmal die Schreibfreigabe, die Leiste oben bietet sie an („Allow cleanup“ / „No thanks“).

Figuren-Route (Haken „Add figurine route“ im Quest-Menü unter „Include quests not accepted yet“, Standard aus): nimmt die bekannten Fundorte der Tarko-Figuren als eigene Stationen in den Laufweg auf, der Ausgang bleibt am Ende. Darunter lassen sich die Figuren einzeln oder je Klasse (PMC, Scav, Boss, Trader, Other) abwählen und der Umweg je Ort begrenzen. Mehrere Fundorte im selben Gebäude (`BUILDINGS` in `web/figurines.js`) teilen sich eine Markierung mit Anzahl; ihre Vorschau listet sie nach Etage. Ein Klick auf eine Markierung zeigt die Screenshots des Orts, „Checked this spot“ nimmt ihn bis zum Ende des nächsten Raids heraus. Schlüssel für verschlossene Räume stehen bei den benötigten Items. Die Orte stehen in `web/figurines.js`: Beschreibung und Bilder aus dem Escape from Tarkov Wiki (die Bilder werden von dort geladen, nicht kopiert), Koordinaten selbst verortet, ungefähre mit `near`. Die Wahl der Karte und die Quest-Auswahl ändern sich dadurch nicht.

## Anders gelöst

- **Team:** ohne Anmeldung, nur mit Einladungscode. Verschlüsselt (AES-GCM, Schlüssel aus dem Code) über die öffentlichen MQTT-Vermittler EMQX und HiveMQ; ein eigener Vermittler ist möglich. Austausch über Dateien geht weiterhin.
- **Story-Texte:** aus dem Wiki. Der Datensatz von TarkovTracker ist nicht öffentlich.
- **Story-Orte:** von Hand in `web/storymap.js` gepflegt, da tarkov.dev sie nicht liefert. „Exact location“ stammt aus Türen, Ausgängen und Quest-Orten der Spieldaten, „Approximate location“ ist aus den Lagekarten im Wiki umgerechnet. Ziele ohne klaren Ort haben keinen Marker.
- **Versteckte Quest-Bedingungen:** Welche Quests für manche Freischaltungen zählen, ist nicht öffentlich. Dafür gibt es „Im Spiel verfügbar“.

## Fehlt

- **Lager-Scan aus Screenshots** (Gegenstände per Bilderkennung zählen)
- **Oberfläche in anderen Sprachen:** nur Englisch. Quest- und Gegenstandsnamen gibt es in 16 Sprachen.

## Entfällt, weil das Tool lokal läuft

Anmeldung, Cloud-Abgleich, API-Schlüssel, Discord-Verknüpfung, Ranglisten, öffentliche Profile, Unterstützer- und Verwaltungsseiten.

## Aufbau für neue Funktionen

- `server/Server.cs`: Logs, Screenshots, Zwischenspeicher, Sicherungen
- `web/core.js`: Zustand, Laden, Berechnen, Speichern; Änderungen immer über `edit()`, damit Rückgängig funktioniert
- `web/logic.js`: Quest-Status und Raid-Planung; `web/progress.js`: Prestige, Hideout, Gegenstände, Story
- `web/relay.js`: verschlüsselte Verbindung; `web/team.js`: Stand senden, prüfen, ablegen
- `web/crafts.js`: Bewertung der Crafts
- `web/bag.js`: Rucksäcke packen und Kombinationen suchen
- `web/api.js`, `web/logparse.js`: Web-Version, liest Logs und Screenshots im Browser und speichert dort
- `.github/workflows/pages.yml`: veröffentlicht `web` bei jedem Push auf GitHub Pages
- `web/v_*.js`: je Ansicht eine Datei mit `view`, `act` (Klicks) und `chg` (Eingaben)
- `web/tests.html`: Tests, im Browser unter `/tests.html`
