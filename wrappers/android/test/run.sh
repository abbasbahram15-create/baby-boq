#!/bin/bash
# All tests of the Android program with one command:
#   run.sh WORK                    unit tests and what build.sh refuses (no phone, about two minutes)
#   run.sh WORK SERIAL [step …]    the same files made and tried on this phone, for example emulator-5554
# WORK is a folder outside the source; keys, pages and files for the phone are made in it and stay for the next run.
# HOST = boq/host.js of the source (the real bridge of the page). DECEMBER = the program of December (its folder wrappers/android).
# REAL = the real page, readable, for this address (tests_2a/page.sh http://127.0.0.1:18500 sb_publishable_test real.html), LIBS = its boq/lib: for the step real.
# START_MS, REAL_MS: how long a new page may take until it says "started" (slow phones); SLOW = 2: longer waits. The steps locked, full and dies need "adb root".
set -uo pipefail; H=$(dirname "$(readlink -f "$0")"); [ $# -ge 1 ] || { sed -n 2,8p "$0" | sed 's/^# \{0,1\}//'; exit 2; }
mkdir -p "$1" || exit 1; W=$(readlink -f "$1"); shift; case $W in "$(readlink -f "$H/../../..")"/*) echo "WORK must lie outside the source"; exit 1;; esac
export BABY_STAGE=${BABY_STAGE:-$H/../../windows/stage.py} PORT=${PORT:-18500}; HOST=${HOST:-$H/../../../boq/host.js}; G=$(command -v "${GRADLE:-gradle}" || echo "$H/../gradlew"); AT=http://127.0.0.1:$PORT
[ -f "$HOST" ] || { echo "HOST: boq/host.js is missing"; exit 1; }
if [ $# = 0 ]; then
  (cd "$H/.." && "$G" --console=plain -q testReleaseUnitTest lintRelease) 2>&1 | grep -v '^Picked up'; a=${PIPESTATUS[0]}
  python3 - "$H/../app/build/test-results/testReleaseUnitTest" <<'P'
import glob, re, sys
n = f = 0
for x in glob.glob(sys.argv[1] + '/*.xml'):
    m = re.search(r'<testsuite [^>]*', open(x, encoding='utf8').read())[0]; g = lambda k: int(re.search(k + r'="(\d+)"', m)[1]); n += g('tests'); f += g('failures') + g('errors')
print('rules: %d ok, %d failed' % (n - f, f))
P
  "$H/build_test.sh"; b=$?; [ $a = 0 ] && [ $b = 0 ]; exit
fi
export ANDROID_SERIAL=$1; shift; "$H/keys.sh" "$W/keys" || exit 1
export BOQ_PUB_DIR=$W/keys/page BABY_KEYSTORE=$W/keys/sign.p12 BABY_KEYSTORE_PASSWORD; BABY_KEYSTORE_PASSWORD=$(cat "$W/keys/pw")
# the live address, only so that the tools can refuse it; a stand-in where the source has none
export BOQ_LIVE_FILE=${BOQ_LIVE_FILE:-$H/../../../boq/web_live.txt}; [ -f "$BOQ_LIVE_FILE" ] || { BOQ_LIVE_FILE=$W/live.txt; printf 'https://live-of-this-test.supabase.co\nsb_publishable_live\n' > "$BOQ_LIVE_FILE"; }
python3 "$H/version.py" "$W" "$AT" "$HOST" "$W/lib" || exit 1
# a file for the phone is made again only when something of the program is newer
make() { local o=$W/$1; shift; if [ -f "$o" ] && [ -z "$(find "$H/../app/src/main" "$H/../app/src/trial" "$H/../app/build.gradle" "$W/page-1.0.0.html" -newer "$o" -type f | head -1)" ]; then return 0; fi; [ -f "$o" ] && mv "$o" "$o.before"; env "$@" "$H/../build.sh" "$W/page-1.0.0.html" "$W/lib" "$o" --test "$AT" --anon sb_publishable_test --trial | sed -n '/com.baby/p'; [ -f "$o" ]; }
make small.apk BABY_START_MS=${START_MS:-25000} || exit 1; make strange.apk BABY_MIN_WEBVIEW=999 || exit 1
if [ -n "${REAL:-}" ] && { [ ! -f "$W/real.apk" ] || [ -n "$(find "$REAL" "$H/../app/src" "$H/../app/build.gradle" -newer "$W/real.apk" -type f | head -1)" ]; }; then
  if [ -f "$W/real.apk" ]; then mv "$W/real.apk" "$W/real.apk.before"; fi
  BABY_START_MS=${REAL_MS:-300000} "$H/../build.sh" "$REAL" "${LIBS:-$H/../../../boq/lib}" "$W/real.apk" --test "$AT" --anon sb_publishable_test --trial | sed -n '/com.baby/p'; [ -f "$W/real.apk" ] || exit 1
fi
if [ ! -f "$W/december.apk" ]; then
  [ -n "${DECEMBER:-}" ] || { echo "DECEMBER is missing: the folder wrappers/android of the program of December"; exit 1; }
  (cd "$DECEMBER" && "$G" --console=plain -q assembleRelease && cp app/build/outputs/apk/release/app-release.apk "$W/december.apk") 2>&1 | grep -v '^Picked up'; [ -f "$W/december.apk" ] || exit 1
fi
exec node "$H/phone.js" "$W" "$@"
