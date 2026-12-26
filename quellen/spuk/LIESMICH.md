> Dieser Text stammt vom eigenständigen Prototyp. In der Konsole entfallen `start.py`, `tv.html`, die Maus und `/solo`. `js/main.js` heißt hier `spiel.js`, `handy.html` heißt `handy.js`.

# Spuk – Prototyp

    python3 start.py

Mac und Handys müssen im selben WLAN sein. Im Browser einmal klicken (Ton), dann mit den Handys den Code scannen.
Safari warnt vor dem Zertifikat, weil der Mac es selbst erstellt hat: Details einblenden, Website trotzdem öffnen.
Fragt macOS nach eingehenden Verbindungen für Python: erlauben.

Hinweis: Das Spiel enthält Gewitterblitze und plötzliche laute Schreckmomente.

## Steuerung
| | Handy | Maus |
|---|---|---|
| Zeigen | Handy bewegen | Maus bewegen |
| Packen | Daumen irgendwo halten | Taste halten |
| Drehen | Handgelenk drehen | Q / E |
| Nach hinten / vorn | Daumen hoch / runter schieben | Mausrad |
| Werfen | schwingen und loslassen | schwingen und loslassen |
| Gedanken hören | Handy ans Ohr | Leertaste |
| Hand in die Mitte | Doppeltipp | – |

F zeigt die Bildrate. `https://<Adresse>:8443/solo` lässt das ganze Spiel auf dem iPhone laufen (Leistungstest).

## Wo man dreht
- `handy.html`, Funktion `lage`: Cursorgefühl. `gain` = Weite, `14+v*1.1` = Glättung, `56` = Winkel fürs Ohr.
- `js/einbrecher.js`, `schreck`: Schwierigkeit. `[.78, .8, .62, .5]` = Stärke der Schrecken bei 1 bis 4 Spielern.
- `js/main.js`, `regie`: Zeitplan der Bewohnerin. `nachspiel`: das Ende. `ROLLEN`, `TEILUNG`: wer was kann.
- `js/ton.js`, `vorn`: ab welcher Tiefe Stimmen vom Fernseher auf die Handys wandern.
- `js/world.js`: Raum, Möbel, Licht. `js/people.js`: Figuren und Hände.

## Herkunft
three.js und Rapier: Lizenzen in `lib/lizenzen`. qrcode-generator: MIT, Kazuhiko Arase.
Stimmen: erzeugt mit Piper aus den CC0-Stimmen Thorsten und Kerstin. Geräusche, Texturen und Modelle sind selbst erzeugt.
