#!/bin/bash
# The Android file. © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
#
#   build.sh PAGE.html LIBS OUT.apk --live                            the file for everybody
#   build.sh PAGE.html LIBS OUT.apk --test ADDRESS --anon KEY         the same file for a server of our own
#   ... --test ADDRESS --anon KEY --trial                             only for the simulated phones: can be looked into from outside
#
# LIBS = boq/lib of the source. The page is looked at by ../windows/stage.py, the same eyes for both programs; it says so when a public key
# is missing (../keys/app.pub). The signing key comes from outside and is never copied:
#   BABY_KEYSTORE, BABY_KEYSTORE_PASSWORD, BABY_KEY_ALIAS (usual: baby-boq), BABY_KEY_PASSWORD (usual: the same)
# With --live the finished file must carry the certificate in certificate.sha256 (the key made on 28 December 2026): a file signed with another key goes over none that is out.
set -uo pipefail; FROM=$PWD; cd "$(dirname "$(readlink -f "$0")")" || exit 1; HERE=$PWD
no() { echo "build.sh: $*" >&2; exit 1; }
[ $# -ge 4 ] || { sed -n 4,12p "$0" | sed 's/^# \{0,1\}//'; exit 2; }
abs() { case $1 in /*) echo "$1";; *) echo "$FROM/$1";; esac; }
PAGE=$(abs "$1"); LIBS=$(abs "$2"); OUT=$(abs "$3"); shift 3; LIVE=; TRIAL=; WAY=()
while [ $# -gt 0 ]; do case $1 in
  --live) LIVE=1; WAY+=(--live); shift;;
  --test) [ $# -ge 2 ] || no "--test ADDRESS"; WAY+=(--test "$2"); shift 2;;
  --anon) [ $# -ge 2 ] || no "--anon KEY"; WAY+=(--anon "$2"); shift 2;;
  --trial) TRIAL=1; shift;;
  *) no "what is $1?";;
esac; done
[ "$LIVE" ] && [ "$TRIAL" ] && no "a file that can be looked into is never made for the live server"
[ -e "$OUT" ] && no "there already: $OUT"
[ -d "$(dirname "$OUT")" ] || no "no folder: $(dirname "$OUT")"
[ -f "$PAGE" ] || no "no page: $PAGE"
[ -d "$LIBS" ] || no "no folder with the libraries: $LIBS"
[ -n "${BABY_KEYSTORE:-}" ] || no "BABY_KEYSTORE is missing: the file with the signing key"
[ -f "$BABY_KEYSTORE" ] || no "BABY_KEYSTORE: no such file"
[ -n "${BABY_KEYSTORE_PASSWORD:-}" ] || no "BABY_KEYSTORE_PASSWORD is missing"
case $(readlink -f "$BABY_KEYSTORE") in "$(readlink -f "$HERE/../..")"/*) no "the signing key lies inside the source: take it out first";; esac
SDK=${ANDROID_HOME:-/opt/android-sdk}; export ANDROID_HOME=$SDK
BT=$(ls -d "$SDK"/build-tools/36.* 2>/dev/null | tail -1); [ -n "$BT" ] || no "Android build-tools 36 are missing in $SDK"
G=$(command -v "${GRADLE:-gradle}" || echo "$HERE/gradlew")
export LC_ALL=C.UTF-8   # without it Java knows no file name with Kurdish or Arabic letters, and the tests of the copies fail
STAGE=${BABY_STAGE:-$HERE/../windows/stage.py}; [ -f "$STAGE" ] || no "missing: $STAGE"

# laid ready in Gradle's own folder app/build, which git does not see; stage.py empties its folder itself
T=$HERE/app/build/ready; mkdir -p "$T" || no "no folder $T"; export BABY_ASSETS=$T/assets
python3 "$STAGE" "$PAGE" "$LIBS" "$BABY_ASSETS" "${WAY[@]}" || no "the page is not taken, nothing was built"
if [ "$TRIAL" ]; then K=trial; DO=(packageTrial --rerun assembleTrial)
elif [ -z "$LIVE" ] && [ "${BABY_QUICK:-}" ]; then K=release; DO=(packageRelease --rerun assembleRelease)
else K=release; DO=(testReleaseUnitTest lintRelease packageRelease --rerun assembleRelease); fi
"$G" --console=plain -q --max-workers=2 "${DO[@]}" > "$T/log" 2>&1 || { grep -v '^Picked up' "$T/log" | tail -40 >&2; no "not built"; }
A=$HERE/app/build/outputs/apk/$K/app-$K.apk; [ -f "$A" ] || no "not signed: $(ls "$HERE/app/build/outputs/apk/$K")"

# the finished file is looked at once more, from outside
"$BT/apksigner" verify --print-certs "$A" > "$T/cert" 2> "$T/err" || { cat "$T/err" >&2; no "the signature is not good"; }
[ "$(grep -c 'certificate SHA-256 digest' "$T/cert")" = 1 ] || no "exactly one signer is expected"
CERT=$(grep 'certificate SHA-256 digest' "$T/cert" | grep -oE '[0-9a-f]{64}'); OLD=$(tr -d ' \n' < certificate.sha256)
if [ "$CERT" != "$OLD" ]; then
  [ "$LIVE" ] && no "wrong key: this file could not be installed over the ones that are out (certificate $CERT, expected $OLD)"
  echo "signed with another key than the real one: only for trials"
fi
"$BT/aapt2" dump badging "$A" > "$T/badge" 2> "$T/err" || no "the file cannot be read"
grep -q "^package: name='com.babyengineering.boq' " "$T/badge" || no "wrong package name"
CODE=$(sed -n "s/^package:.* versionCode='\([0-9]*\)'.*/\1/p" "$T/badge"); [ "${CODE:-0}" -gt 1 ] || no "the version code must be above 1"
[ "$K" = release ] && grep -q '^application-debuggable' "$T/badge" && no "the file can be looked into"
python3 - "$A" "$BABY_ASSETS" <<'P' || no "something stands in the file that must not be there"
import os, re, sys, zipfile
z = zipfile.ZipFile(sys.argv[1]); N = z.namelist(); bad = []
for n in N:
    d = z.read(n)
    if b'PRIVATE KEY-----' in d: bad.append(n + ': a private key')
    if re.search(rb'sb_secret_\w', d): bad.append(n + ': a secret key of the server')
    if re.search(r'\.(pem|p12|jks|keystore|env)$', n): bad.append(n)
    if n.endswith('.so'): bad.append(n + ': machine code')
for r, _, F in os.walk(sys.argv[2]):
    for f in F:
        p = os.path.join(r, f); n = 'assets/' + os.path.relpath(p, sys.argv[2])
        if n not in N or z.read(n) != open(p, 'rb').read(): bad.append('missing or changed: ' + n)
if bad: print('\n'.join(bad), file=sys.stderr)
sys.exit(bool(bad))
P
cp "$A" "$OUT" || no "cannot write $OUT"
echo "$OUT"
echo "$(sed -n "s/^package: name='\([^']*\)' versionCode='\([^']*\)' versionName='\([^']*\)'.*/\1, version \2 (\3)/p" "$T/badge"), $K, $(stat -c %s "$OUT") bytes"
echo "certificate SHA-256 $CERT"
echo "file SHA-256 $(sha256sum "$OUT" | cut -c1-64)"
