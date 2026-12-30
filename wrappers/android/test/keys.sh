#!/bin/bash
# keys.sh DIR: throwaway keys for the tests: two signing keys for the file, two pairs for signed versions of the page. Never the real ones.
set -e; H=$(dirname "$(readlink -f "$0")"); D=$1; [ -n "$D" ] || { echo "keys.sh DIR" >&2; exit 2; }
STAGE=${BABY_STAGE:-$H/../../windows/stage.py}; umask 077; mkdir -p "$D"
[ -f "$D/pw" ] || head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$D/pw"
PW=$(cat "$D/pw"); export PW
for k in sign other; do
  [ -f "$D/$k.p12" ] || keytool -genkeypair -keystore "$D/$k.p12" -storetype PKCS12 -storepass:env PW -alias baby-boq -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Test $k" 2> /dev/null
done
[ -d "$D/page" ] || python3 "$(dirname "$STAGE")/../release/release.py" keys "$D/page" > /dev/null
