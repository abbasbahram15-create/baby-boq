#!/bin/bash
# All files of one version with one command. © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
#
#   files.sh KEYS OUT (--live | --test ADDRESS --anon KEY) [windows] [android] [next NAME (BACK.html | same)]
#
# KEYS = a folder outside the source: update.pem (release.py keys), sign.p12 or the keystore of December with the file sign.env beside it
#        (BABY_KEYSTORE=…, BABY_KEYSTORE_PASSWORD=…, BABY_KEY_ALIAS=…); the public halves app.pub and copy.pub.pem must stand in wrappers/keys already (--live),
#        or in KEYS (--test).
# OUT  = a new folder. It gets page.html (protected), BABY-BOQ-Setup.exe, BABY-BOQ.apk, and with "next 1.0.1" the version after it: BABY-BOQ-1.0.1.version
#        (with --test: TEST-BABY-BOQ-1.0.1.version, never for people). sums.txt = sha256 of everything.
# next : the file also carries the way back, the page that everybody gets again with "Go back". It must be named:
#        BACK.html = the page.html of the version that everybody has now (keep the folder of every version), or
#        same      = nothing has changed but the number, so this source is the way back too (to try the way of a new version once).
# Nothing is sent anywhere. Nothing is written over.
set -euo pipefail; H=$(cd "$(dirname "$(readlink -f "$0")")" && pwd); R=$(cd "$H/../.." && pwd); no() { echo "files.sh: $*" >&2; exit 1; }
[ $# -ge 3 ] || { sed -n '4,15p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
K=$(readlink -f "$1"); O=$(realpath -m "$2"); shift 2; WAY=(); LIVE=; WIN=; AND=; NEXT=; BACK=; SAME=
while [ $# -gt 0 ]; do case $1 in
  --live) LIVE=1; WAY=(--live); shift;;
  --test) [ $# -ge 4 ] && [ "$3" = --anon ] || no "--test ADDRESS --anon KEY"; export BOQ_URL=$2 BOQ_KEY=$4; WAY=(--test "$2" --anon "$4"); shift 4;;
  windows) WIN=1; shift;; android) AND=1; shift;; next) [ $# -ge 2 ] || no "next NAME, for example: next 1.0.1"; NEXT=$2; shift 2;;
  *.html) [ -f "$1" ] || no "no file $1"; BACK=$(readlink -f "$1"); shift;; same) SAME=1; shift;; *) no "what is $1?";; esac; done
[ ${#WAY[@]} -gt 0 ] || no "--live or --test ADDRESS --anon KEY"
[ "$NEXT" ] || [ -z "$BACK$SAME" ] || no "a way back goes only with: next NAME"
[ -z "$NEXT" ] || [ "$BACK$SAME" ] || no "next $NEXT needs its way back: add the page.html of the version that everybody has now, or the word same if nothing has changed but the number"
[ -z "$BACK" ] || [ -z "$SAME" ] || no "BACK.html or same, not both"
[ -z "$NEXT" ] || [[ $NEXT =~ ^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$ ]] || no "the name of a version reads like 1.0.1"
[ -f "$K/update.pem" ] || no "no update.pem in $K"
case $K/ in "$R"/*) no "the keys lie inside the source: take them out first";; esac
case $O/ in "$R"/*) no "OUT lies inside the source";; esac
[ -e "$O" ] && no "there already: $O"
if [ "$LIVE" ]; then
  unset BOQ_URL BOQ_KEY BOQ_VERSION BOQ_COPYKEY BOQ_WA BOQ_PUB_DIR BOQ_LIVE_FILE
  # a file for people comes only out of a state that is written down
  [ -z "$(git -C "$R" status --porcelain --untracked-files=no)" ] || no "the source has changes that are not committed"
else export BOQ_PUB_DIR=$K; [ -f "$K/copy.pub.pem" ] && export BOQ_COPYKEY=$K/copy.pub.pem; fi
V=${BOQ_VERSION:-$(head -1 "$R/boq/web_version.txt")}; N=${V%%|*}; A=${V#*|}; NAME=${A%%|*}; FORM=${V##*|}
# the page for the way back is looked at before anything is made: the right server, nothing of the tests, a lower number
[ -z "$BACK" ] || python3 -B -c 'import sys; sys.path.insert(0, sys.argv[1]); import release as r
try:
    n = r.look(sys.argv[2], r.live() if sys.argv[4] == "--live" else sys.argv[5], sys.argv[4] == "--live")[1]
    if n > int(sys.argv[3]): raise r.No("%s has the number %d, it must be lower than %d" % (sys.argv[2], n, int(sys.argv[3]) + 1))
except (r.No, OSError, UnicodeDecodeError) as e: sys.exit("files.sh: the way back: %s" % e)' "$H" "$BACK" "$N" "${WAY[@]}"
mkdir -p "$O"
echo "== page $V"
page() { local t; t=$(mktemp --suffix=.html); (cd "$R/boq" && BOQ_VERSION=$1 BOQ_OUT=$t python3 build.py boq-web && node --max-old-space-size=6000 scramble_web.js "$t" "$2") | tail -2; rm -f "$t"; [ -s "$2" ] || no "the page was not made"; }
page "$V" "$O/page.html"
# the version of the two programs and the number in their first page must agree with each other
W=$(node -p 'require(process.argv[1]).version' "$R/wrappers/windows/package.json"); [ "$W" = "$NAME" ] || echo "note: the Windows program calls itself $W, its first page $NAME"
if [ "$WIN" ]; then echo "== Windows"; bash "$R/wrappers/windows/build.sh" "$O/page.html" "$R/boq/lib" "${WAY[@]}" 2>&1 | tail -4; cp "$R/wrappers/windows/dist/BABY-BOQ-Setup.exe" "$O/"; fi
if [ "$AND" ]; then echo "== Android"; [ -f "$K/sign.env" ] || no "no sign.env in $K"
  set -a; . "$K/sign.env"; set +a; case ${BABY_KEYSTORE:-} in /*) ;; ?*) export BABY_KEYSTORE=$K/$BABY_KEYSTORE;; esac
  bash "$R/wrappers/android/build.sh" "$O/page.html" "$R/boq/lib" "$O/BABY-BOQ.apk" "${WAY[@]}"; fi
if [ "$NEXT" ]; then echo "== next version $NEXT"; page "$((N+1))|$NEXT|$FORM" "$O/page-$NEXT.html"
  python3 "$H/release.py" make "$O/page-$NEXT.html" --n $((N+1)) --name "$NEXT" --back "${BACK:-$O/page.html}" --key "$K/update.pem" --out "$O" "${WAY[@]:0:$([ "$LIVE" ] && echo 1 || echo 2)}"; fi
(cd "$O" && sha256sum -- * > "${TMPDIR:-/tmp}/sums.$$" && mv "${TMPDIR:-/tmp}/sums.$$" sums.txt); echo "== done"; cat "$O/sums.txt"
