#!/bin/bash
# Baut Tennis, Poker und Spuk aus quellen/<spiel>/ nach Konsole/Web/spiele/<spiel>/. Braucht Node.
cd "$(dirname "$0")" || exit 1; E="${ESBUILD:-npx --yes esbuild@0.25.0}"; F="--bundle --minify-syntax --minify-whitespace --format=iife --log-level=warning"; H='/* Erzeugt mit quellen/bauen.sh, nicht von Hand aendern */'
# Die Toene von Spuk stecken als Text in Skripten, weil die App keine Dateien nachladen darf. Die Musikschleifen braucht nur der Fernseher.
node -e 'const f=require("fs"),l=JSON.parse(f.readFileSync("spuk/audio/liste.json")),a={},b={};for(const n in l)(l[n][0].endsWith(".m4a")?b:a)[n]=f.readFileSync("spuk/audio/"+l[n][0]).toString("base64");const z="../Konsole/Web/spiele/spuk/";f.mkdirSync(z,{recursive:true});f.writeFileSync(z+"toene.js","window.SPUKTOENE="+JSON.stringify(a));f.writeFileSync(z+"toene-tv.js","window.SPUKSCHLEIFEN="+JSON.stringify(b))' || exit 1
node tennis/schlaege.mjs || exit 1      # alle Schlaege aus einer Aufnahme
# Tennis: Schlaege und Publikum, abgespielt vom Handy des Gastgebers
node -e 'const f=require("fs"),t={};for(const n of f.readdirSync("tennis/audio").sort())if(/\.(wav|m4a)$/.test(n))t[n.replace(/\..*/,"")]=f.readFileSync("tennis/audio/"+n).toString("base64");f.writeFileSync("../Konsole/Web/spiele/tennis/toene.js","window.TENNISTOENE="+JSON.stringify(t))' || exit 1
# Musik: jedes Stueck in einem eigenen Skript, geladen wird nur das gewaehlte
node -e 'const f=require("fs");for(const n of f.readdirSync("tennis/musik"))if(n==="house.m4a"){const i=n.slice(0,-4);f.writeFileSync("../Konsole/Web/spiele/tennis/musik-"+i+".js","(window.TENNISMUSIK ||= {})."+i+"="+JSON.stringify(f.readFileSync("tennis/musik/"+n).toString("base64")))}' || exit 1
node tennis/nah.mjs || exit 1      # Treffer fuer den Lautsprecher des Handys
for S in tennis poker spuk; do
  Z=../Konsole/Web/spiele/$S
  # Das ganze Spiel steckt in einer Funktion. Jeder Start baut es so frisch auf, und danach bleibt nichts zurueck.
  $E $S/spiel.js $F --global-name=SPIEL --outfile=$Z/spiel.js --banner:js="$H
(window.SPIELCODE ||= {}).$S = function (buehne, api) {" --footer:js='return SPIEL.default; };' && $E $S/handy.js $F --outfile=$Z/handy.js --banner:js="$H" || exit 1
  # gast.js: eigene Seite fuer Freunde im Browser, falls sie anders steuern als der Gastgeber
  if [ -f $S/gast.js ]; then $E $S/gast.js $F --outfile=$Z/gast.js --banner:js="$H" || exit 1; fi
  ls -la $Z/*.js | awk '{print $5, $9}'
done
