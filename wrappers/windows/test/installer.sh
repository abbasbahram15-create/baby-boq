#!/bin/bash
# The installer in Wine, with a stand-in for the program:   test/installer.sh        SHOT=folder: also takes pictures of the two questions
# Needs makensis, wine (64 and 32 bit), Xvfb and root (unshare -n: the test has no network).
set -u; HERE=$(cd "$(dirname "$0")" && pwd)
# a clean environment: with TMPDIR set, wine 9.0 of Ubuntu crashes at its start
if [ -z "${INSIDE_TEST:-}" ]; then exec env -i INSIDE_TEST=1 PATH="$PATH" HOME="$HOME" SHOT="${SHOT:-}" unshare -n xvfb-run -a -s "-screen 0 1100x700x24" "$0" "$@"; fi
D=$(mktemp -d /tmp/babyinst-XXXXXX); export WINEPREFIX=$D/w WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml,winemenubuilder.exe=" LC_ALL=C.UTF-8; fail=0; pass=0
trap 'wineserver -k 2>/dev/null; sleep 1; rm -rf "$D"' EXIT
ok() { if [ "$1" = "$2" ]; then pass=$((pass+1)); echo "PASS $3"; else fail=$((fail+1)); echo "FAIL $3   … is: $1, wanted: $2"; fi; }
yes_() { [ -e "$1" ] && echo there || echo gone; }
mkdir -p $D/s/dist/win-unpacked/{resources,locales}; cp "$HERE/../installer.nsi" $D/s/; cp -r "$HERE/../build" $D/s/; U=$D/s/dist/win-unpacked
makensis -V1 -DOUT=$D/stay.exe "$HERE/stay.nsi" || exit 1; cp $D/stay.exe $U/BABY-BOQ.exe; echo new > $U/resources/app.asar; echo x > $U/locales/ar.pak
(cd $D/s && makensis -V2 -DVERSION=1.0.0 installer.nsi) > $D/make.txt 2>&1 || { cat $D/make.txt; exit 1; }; ok "$(grep -ci warning $D/make.txt)" 0 "built without a warning"; S=$D/s/dist/BABY-BOQ-Setup.exe
wineboot -i > /dev/null 2>&1; wineserver -w; H=$(ls -d $D/w/drive_c/users/*/ | grep -v Public | head -1); [ -d "$H" ] || { echo "FAIL Wine does not start"; exit 1; }; P=$H/AppData/Local/Programs/BABY-BOQ; C=$D/w/drive_c/stay; mkdir -p $C
reg_() { wine reg query 'HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\BABY-BOQ' /v "$1" 2>/dev/null | tr -d '\r' | sed -n 's/.*REG_[A-Z]* *//p'; }
start() { rm -f $C/up.txt $C/asked.txt; echo -n "$1" > $C/refuse.txt; touch $C/asked.txt; (cd $P && exec wine BABY-BOQ.exe) > /dev/null 2>&1 & for i in $(seq 100); do [ -e $C/up.txt ] && return; sleep 0.2; done; ok no yes "the stand-in starts"; }
asked() { wc -c < $C/asked.txt; }; runs() { wine tasklist 2>/dev/null | grep -c BABY-BOQ; }; T() { local a=$(date +%s); "$@" > /dev/null 2>&1; echo $(($(date +%s)-a)); }

wine $S /S; ok "$(cat $P/resources/app.asar)" new "installed for him alone"; ok "$(yes_ "$(ls $H/Desktop/*.lnk 2>/dev/null)")" there "shortcut on the desktop"; ok "$(reg_ DisplayName) $(reg_ DisplayVersion)" "B.A.B.Y BOQ 1.0.0" "stands in the list of programs"
A="$H/AppData/Roaming/B.A.B.Y BOQ"; mkdir -p "$A/pages" "$H/Documents/B.A.B.Y BOQ/Copies"; echo typed > "$A/pages/state.json"; echo copy > "$H/Documents/B.A.B.Y BOQ/Copies/a.json"; echo old > $P/resources/old.js; echo old > $P/resources/app.asar

start 0; t=$(T wine $S /S); ok "$(asked) $(cat $P/resources/app.asar) $(yes_ $P/resources/old.js)" "1 new gone" "a program that closes: asked once, the new one is in, nothing old is left ($t s)"; ok $([ $t -lt 8 ] && echo quick) quick "and quickly"
echo old > $P/resources/app.asar; start 1; t=$(T wine $S /S); ok "$(asked) $(cat $P/resources/app.asar)" "2 new" "it refuses once (Stay): asked a second time, then it closes ($t s)"; ok $([ $t -ge 11 ] && [ $t -lt 22 ] && echo right) right "it had its twelve seconds"
echo old > $P/resources/app.asar; start 99; t=$(T wine $S /S); ok "$(asked) $(cat $P/resources/app.asar) $(runs)" "3 new 0" "it never closes: asked three times, then ended ($t s)"; ok $([ $t -ge 35 ] && [ $t -lt 60 ] && echo right) right "not before 36 seconds"
ok "$(cat "$A/pages/state.json") $(cat "$H/Documents/B.A.B.Y BOQ/Copies/a.json")" "typed copy" "what he typed and his copies are kept"

if [ -n "${SHOT:-}" ]; then mkdir -p "$SHOT"; start 99; wine $S > /dev/null 2>&1 & sleep 18; import -window root "$SHOT/question-1.png"; Q=$(wine tasklist 2>/dev/null | grep -c Setup); ok "$Q" 1 "the question stands there"; wine taskkill /F /IM BABY-BOQ-Setup.exe > /dev/null 2>&1
  sed 's/^  StrCpy \$1 0$/  StrCpy $1 1/' $D/s/installer.nsi > $D/s/second.nsi; (cd $D/s && makensis -V1 -DVERSION=1.0.0 second.nsi); wine $S > /dev/null 2>&1 & sleep 18; import -window root "$SHOT/question-2.png"; wine taskkill /F /IM BABY-BOQ-Setup.exe > /dev/null 2>&1; wine taskkill /F /IM BABY-BOQ.exe > /dev/null 2>&1; fi

wine "$P/Uninstall BABY-BOQ.exe" /S "_?=$(wine winepath -w $P | tr -d '\r')" > /dev/null 2>&1; ok "$(yes_ $P/resources) $(ls $H/Desktop/*.lnk 2>/dev/null | wc -l) $(reg_ DisplayName)" "gone 0 " "uninstalled"
ok "$(cat "$A/pages/state.json") $(cat "$H/Documents/B.A.B.Y BOQ/Copies/a.json")" "typed copy" "his work and his copies stay there"
for l in OPEN LAST; do for g in ENGLISH ARABIC TURKISH; do ok "$(grep -c "^LangString $l \${LANG_$g} " "$HERE/../installer.nsi")" 1 "question $l in $g"; done; ok "$(grep "^LangString $l \${LANG_ENGLISH}" "$HERE/../installer.nsi" | grep -oE '202B|202C|ێ' | sort -u | tr -d '\n')" "202B202Cێ" "question $l in Sorani"; done
echo "$pass pass, $fail fail"; [ $fail = 0 ]
