#!/bin/bash
# Starts the server of the app on the Mac. Then open these pages in one browser:
#   ios/Console/Web/tv.html
#   ios/Console/Web/phone.html?network     friends can join here with the link from the QR code
set -e
cd "$(dirname "$0")"
program="${TMPDIR:-/tmp}/console-dev-server"
swiftc -swift-version 5 -O main.swift ../../ios/Console/PartyServer.swift -o "$program"
exec "$program" "${1:-../../ios/Console/Web}"
