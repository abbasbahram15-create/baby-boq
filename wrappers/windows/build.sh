#!/bin/bash
# Makes the Windows file:   build.sh PAGE.html LIBS (--live | --test ADDRESS --anon KEY)      ->  dist/BABY-BOQ-Setup.exe
#   PAGE = the online edition of the page, protected (boq/build.py pub); LIBS = boq/lib. LINUX=1: only the program for Linux, for test/packed.js.
# Needs node 22, makensis, python3 with cryptography; the public keys in wrappers/keys/app.pub. The version (name and programNumber) stands in package.json.
# © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
set -euo pipefail
[ $# -ge 3 ] || { sed -n '2,4p' "$0"; exit 2; }
P=$(realpath "$1"); L=$(realpath "$2"); shift 2; cd "$(dirname "$0")"; KIND=$1
python3 stage.py "$P" "$L" app "$@"
[ -d node_modules/electron-builder ] || npm ci --no-audit --no-fund
rm -rf dist; if [ -n "${LINUX:-}" ]; then O=linux; else O=win; fi
npx --no-install electron-builder --$O dir --x64 --publish never
python3 look.py dist/$O-unpacked app "$KIND"
[ $O = linux ] && exit 0
V=$(node -p 'require("./package.json").version'); makensis -V2 "-DVERSION=$V" installer.nsi; ls -la dist/BABY-BOQ-Setup.exe; sha256sum dist/BABY-BOQ-Setup.exe
