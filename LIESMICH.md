# Konsole Neu: Testversion der Bedienung

Eigene Kopie von `konsole-app`, Stand 26.12.2026. Sie heißt auf dem iPhone „Konsole Neu“ und liegt neben der bisherigen App. Die Spiele sind dieselben, nur das Menü von Tennis ist neu. Deshalb hat sie eigene Quellen in `quellen/`, gebaut wird mit `quellen/bauen.sh`.

## Bedienung

**Startseite**

| Geste | Wirkung |
|---|---|
| Seitlich wischen | Auswahl bewegen |
| Tippen oder hochwischen | Spiel zum Fernseher schicken |
| Daumen halten | Cursor auf dem Fernseher. Beim Loslassen bleibt die gezeigte Karte ausgewählt, gestartet wird nichts |

**Im Spiel**

| Geste | Wirkung |
|---|---|
| Runterwischen | Holt das Spiel zurück und führt zur Startseite. Es wird angehalten, nicht beendet |
| Knopf „Pause“ unten | Pause. Liegt der Daumen länger als 0,6 s darauf, zählt es nicht |

Auf der Karte steht danach „Weiterspielen“, und vor dem Fortsetzen wird heruntergezählt. Es gibt immer nur ein angehaltenes Spiel. Wer ein anderes startet, wird einmal gefragt. Trennt sich der Fernseher oder wird die App beendet, ist es weg. Freunde kommen über „Freunde einladen“ dazu.

**Menüs in Spielen** bestehen aus sichtbaren Knöpfen auf dem Handy, ohne Wischen und Cursor. Der Fernseher zeigt nur an, was gewählt ist. Im Tennis-Menü wechselt ein Tipp auf ein Gesicht den Spieler, Ziehen tauscht zwei.

## Tennis: Stand und Ansagen

Nach jedem Punkt steht der Stand groß in der Mitte (`grosserStand` in `quellen/tennis/spiel.js`), und die Stadionsprecherin sagt ihn an. Sie sagt nur Spielstände, sonst nichts, auch nicht am Matchende. Die Ansagen sind echte Aufnahmen einer Sprecherin (`quellen/tennis/audio/sa-*.m4a`, zusammengesetzt mit `quellen/tennis/ansage/setze.py`). Sie stehen unter CC BY-SA 4.0, vor einer Veröffentlichung muss ihr Name in die App (siehe `audio/HERKUNFT.md`). Dass die Stimme aus der Halle kommt, macht `anlage` in `schwung.js`.

Eingeschlagen wird nur beim allerersten Mal, nach dem Kalibrieren, mit neuen Mitspielern oder über den Knopf „Einschlagen“ im Menü (`starteMatch`, gemerkt in `tennis3.eingespielt`). Auf dem Platz leuchtet nichts mehr, was zeigt, wohin der Ball soll oder geht: Zielfeld, Pfeil und Aufschlagfeld sind auf Wunsch entfernt.

Ein Match eröffnet immer der Spieler, auch das Einschlagen. Unter Freunden wechselt es bei der Revanche. Vor dem ersten Ball sind rund 9 Sekunden Ruhe (`begin`), danach wartet der Ball bis zu 15 Sekunden in der Hand, bis das Handy hochgeht (`game.geduld`).

## Tennis am Strand

Im Tennis-Menü wählt „Stadion / Strand“ den Platz. Der Strand hat einen sandfarbenen Court, hinten und links liegt das Meer, dazu kommen neun Leute am Rand. Regeln, Steuerung und Ballflug sind gleich.

- Alles, was man dort sieht, steht in `quellen/tennis/strand.js`: Meer und Sand in einem Shader, Palmen, Schirme, Boote, Leute (`hin(...)`). Umgeschaltet wird mit `setzeOrt` in `grafik.js`. Gebaut wird der Strand erst, wenn ihn jemand auswählt.
- Die Welt fällt nach außen leicht ab (`TIEFE`), und die Kamera schaut am Strand etwas höher (`meer` in `fuehre`, `spiel.js`). Sonst läge der Horizont über dem Bildrand.
- Statt Stadionrauschen läuft `audio/meer.m4a`, Jubel ist leiser, Hall und Echo sind fast aus (`publikum`, `rausche`, `ruf` in `schwung.js`).
- Noch ein Platz: Datei wie `strand.js`, dann `setzeOrt` in `grafik.js`, `ORTE` in `spiel.js`, je eine Zeile in `menue.js` und `handy.js`.

## Akku

Gemessen am 26.12.2026 auf dem iPhone 14 Pro, nur der Fernseherteil im Ballwechsel: Der Grafikchip war vorher 58 % der Zeit beschäftigt, danach 31 bis 45 %, beides bei 60 Bildern/s. Den Verbrauch in Prozent pro Stunde gibt es nur ohne Ladekabel, er ist noch nicht gemessen.

- **Handy dunkel:** Im Ballwechsel wird das Handy nach 4 s schwarz und auf 12 % Helligkeit gestellt (`spareStrom` in `handy.html`, `Licht` in `App.swift`). Ein kurzer Tipp, die Pause und das Menü machen es hell. Ein Spiel schaltet das mit `api.dunkel(true)` in seiner `handy.js` ein, bisher nur Tennis.
- **Auflösung:** höchstens 1600 Bildpunkte breit. Im Stromsparmodus 1440, heiß 1280, kritisch 1120 (`BREITE` und `spare` in `grafik.js`). Swift meldet das als Nachricht `waerme` an `tv.html`, die gibt es an `spare(m)` des Spiels weiter.
- **Sensor:** In der Pause läuft er nur mit 4 Werten pro Sekunde weiter und meldet nichts (Nachricht `sensorruht`). Ganz aus geht nicht, sonst ginge die Ausrichtung verloren. Die Schlägerhaltung geht nur bei schnellen Bewegungen 100-mal pro Sekunde zum Fernseher (`haltung` in `handy.js`).
- **Menü:** 30 Bilder/s (`gemach` in `spiel.js`). **Videowände:** 5 Bilder/s. **Himmel im Stadion:** einmal als Bild gerechnet.
- **Figuren:** Im Spiel und im Menü kommt ein mittleres Netz mit 40 % der Dreiecke (`figuren/mittel.js`), das feine nur in Nahaufnahmen. Nach jeder Änderung mit `formen.mjs` muss auch `node figuren/mittel.mjs` laufen.

## Zum Vergleichen

Unten auf der Startseite schaltet „Beim Halten / Immer an“ um, wann der Cursor da ist. Der Schalter (`#modus` in `handy.html`) fliegt raus, sobald die Entscheidung gefallen ist.

## Auf das iPhone bringen

`Konsole.xcodeproj` öffnen, iPhone auswählen, Startknopf drücken. Danach wie gewohnt per AirPlay verbinden.

## Wo was steht

| Stelle | Aufgabe |
|---|---|
| `zeigAn`, `zeigAus`, `HALTEN` in `handy.html` | Cursor an und aus, Haltezeit in ms |
| `plane` in `handy.html` | Reihenfolge der Spiele: zuletzt gespielt, übrige, „Kommt bald“ |
| `mitte(px, py)`, `ueber`, `zeigeEnde` in `tv.html` | Cursor erscheint auf der gewählten Karte, Trefferfläche, Auswahl beim Loslassen |
| `Magnet` in `tv.html` | Ahnt aus Ort und Tempo das gemeinte Feld (`f`) und zieht den Cursor hin. Spiele holen ihn mit `api.magnet()` |
| `ruhend`, `verwirf`, `starte` in `handy.html`, `halteAn`, `machWeiter` in `tv.html` | Spiel anhalten, fortsetzen, verwerfen |
| `quellen/tennis/menue.js` und `handy.js` | Tennis-Menü: Anzeige auf dem Fernseher, Knöpfe auf dem Handy |
| `heimweg`, `gewischt`, `ZUG` in `handy.html` | Runterwischen zur Startseite, ab welcher Strecke es gilt |
| `guckAn`, `guckEnde` in `tv.html`, `schau` in `avatar.js` | Die eigene Figur schaut dem Cursor nach |
| `imSpiel` in `App.swift` | Im Spiel kommt die Mitteilungszentrale erst beim zweiten Zug |

Ohne eigenes `konsole://`: Einladungen aus Safari öffnen weiter die bisherige App.
