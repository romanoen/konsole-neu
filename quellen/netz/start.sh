#!/bin/bash
# Server der App am Mac starten. Danach die Handyseite mit ?netz im Browser oeffnen.
cd "$(dirname "$0")" && Z="${TMPDIR:-/tmp}/konsole-netz" && swiftc -swift-version 5 -O main.swift ../../Konsole/Netz.swift -o "$Z" && exec "$Z" ../../Konsole/Web
