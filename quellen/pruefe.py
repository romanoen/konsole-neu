#!/usr/bin/env python3
# Sucht Code, der versehentlich hinter einem // Kommentar auf derselben Zeile steht und deshalb nie laeuft.
# Aufruf: python3 quellen/pruefe.py [Dateien]
import glob, os, re, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/..')
dateien = sys.argv[1:] or [f for m in ('Konsole/Web/*.html', 'Konsole/Web/*.js', 'Konsole/Web/avatar/*.js', 'Konsole/Web/spiele/obst/*.js', 'quellen/poker/*.js', 'quellen/tennis/*.js') for f in glob.glob(m)]
fehler = 0
for d in dateien:
    for n, z in enumerate(open(d), 1):
        m = re.search(r'(?:^|\s)//\s(.*)$', z.rstrip())
        if m and re.search(r'\w\(.*\)\s*;?\s*\}*;?$', m[1]) and ';' in m[1]:
            fehler += 1; print(f'{d}:{n}: // {m[1][:160]}')
print(f'{fehler} verdächtige Zeilen' if fehler else 'Kein verschluckter Code'); sys.exit(bool(fehler))
