#!/bin/bash
# What build.sh refuses, and what a good file looks like (about two minutes). Everything lies in a new folder under /tmp, which stays there
# for looking; the keys in it are made here and belong to nothing.
H=$(dirname "$(readlink -f "$0")"); B=$H/../build.sh; export BABY_STAGE=${BABY_STAGE:-$H/../../windows/stage.py}
W=$(mktemp -d /tmp/android-build-XXXXXX) || exit 1; bash "$H/keys.sh" "$W/keys" || exit 1
export BOQ_PUB_DIR=$W/keys/page BABY_KEYSTORE=$W/keys/sign.p12 BABY_KEYSTORE_PASSWORD BABY_QUICK=1 BOQ_LIVE_FILE=$W/live.txt; BABY_KEYSTORE_PASSWORD=$(cat "$W/keys/pw")
KEY=sb_publishable_test; AT=http://127.0.0.1:18500; LIVE=https://live-of-this-test.supabase.co; printf '%s\n%s\n' $LIVE sb_publishable_live > "$W/live.txt"
mkdir -p "$W/lib/fonts" "$W/lib2/fonts" "$W/none" "$W/half" "$W/priv"; echo 'window.LIB=1' > "$W/lib/one-1.js"; cp "$W/lib/one-1.js" "$W/lib2/"; echo '-----BEGIN EC PRIVATE KEY-----' > "$W/lib2/two-2.js"
page() { printf '<!doctype html>\n<html><head><meta charset="utf-8">\n<meta name="boq-page" content="3|1.0.2|1">\n<meta http-equiv="Content-Security-Policy" content="default-src '"'none'"'; connect-src %s blob: data:">\n</head><body>%s<script src="/lib/one-1.js"></script></body></html>' "$1" "${2:-}"; }
page $AT > "$W/good.html"; page $LIVE > "$W/live.html"; page $AT "$LIVE" > "$W/mixed.html"; page $AT '-----BEGIN PRIVATE KEY-----' > "$W/pk.html"
sed '/^spare/,$d' "$W/keys/page/app.pub" > "$W/half/app.pub"; cat "$W/keys/page/app.pub" "$W/keys/page/update.pem" > "$W/priv/app.pub"
ok=0; bad=0; i=0; T=(--test $AT --anon $KEY)
yes() { ok=$((ok+1)); echo "  ok   $1"; }
fail() { bad=$((bad+1)); echo "  FAIL $1"; echo "$2" | tail -5 | sed 's/^/       /'; }
# no NAME WORDS [VAR=value…] PAGE LIB [way…]: must be refused, with these words, and no file may be there
no() {
  local n=$1 want=$2 o c e=(); shift 2; while [[ $1 =~ ^(-u|[A-Z_]+(=.*)?)$ ]]; do e+=("$1"); shift; done
  i=$((i+1)); o=$(env "${e[@]}" "$B" "$W/$1" "$W/$2" "$W/no-$i.apk" "${@:3}" 2>&1); c=$?
  if [ $c -ne 0 ] && echo "$o" | grep -qiE -- "$want" && ! echo "$o" | grep -q Traceback && [ ! -e "$W/no-$i.apk" ]; then yes "refused: $n"; else fail "refused: $n (code $c)" "$o"; fi
}
no "no signing key" "BABY_KEYSTORE is missing" -u BABY_KEYSTORE good.html lib "${T[@]}"
no "a signing key that is not there" "no such file" BABY_KEYSTORE=$W/none/x good.html lib "${T[@]}"
no "no password" "PASSWORD is missing" -u BABY_KEYSTORE_PASSWORD good.html lib "${T[@]}"
no "a wrong password" "not built" BABY_KEYSTORE_PASSWORD=wrong-one good.html lib "${T[@]}"
no "public keys not filled in" "public keys are not filled in" BOQ_PUB_DIR=$W/none good.html lib "${T[@]}"
no "only one public key" "public keys are not filled in" BOQ_PUB_DIR=$W/half good.html lib "${T[@]}"
no "a private key among the public ones" "PRIVATE" BOQ_PUB_DIR=$W/priv good.html lib "${T[@]}"
no "live address in a page for tests" "live address" mixed.html lib "${T[@]}"
no "page of another server" "another address" good.html lib --test http://127.0.0.1:18501 --anon $KEY
no "test page as the live one" "another address" good.html lib --live
no "live server called a test" "live" live.html lib --test $LIVE --anon $KEY
no "live and open to looking" "never made" live.html lib --live --trial
no "live with another signing key than the real one" "wrong key" live.html lib --live
no "secret key of the server" "secret" good.html lib --test $AT --anon sb_secret_abc
no "private key in the page" "private key" pk.html lib "${T[@]}"
no "private key in a library" "private key" good.html lib2 "${T[@]}"
no "a library is missing" "one-1.js" good.html none "${T[@]}"
o=$("$B" "$W/good.html" "$W/lib" "$W/good.apk" "${T[@]}" 2>&1); c=$?
[ $c = 0 ] && echo "$o" | grep -q "com.babyengineering.boq, version 100 (1.0.0), release" && echo "$o" | grep -q "only for trials" && yes "a good file; it says that the key is not the real one" || fail "a good file" "$o"
s=$(sha256sum < "$W/good.apk"); o=$("$B" "$W/good.html" "$W/lib" "$W/good.apk" "${T[@]}" 2>&1); c=$?
[ $c != 0 ] && echo "$o" | grep -q "there already" && [ "$s" = "$(sha256sum < "$W/good.apk")" ] && yes "never over a file that is there" || fail "never over a file that is there" "$o"
D=$(ls -d "${ANDROID_HOME:-/opt/android-sdk}"/build-tools/36.* | tail -1); X=$("$D/aapt2" dump xmltree --file AndroidManifest.xml "$W/good.apk"); R=$("$D/aapt2" dump badging "$W/good.apk")
echo "$X" | grep -q debuggable && fail "no debugging switch" "" || yes "no debugging switch"
echo "$X" | grep -q networkSecurityConfig && fail "no way without a certificate" "" || yes "no way without a certificate"
P=$(echo "$X" | grep -A1 'E: uses-permission' | grep -oE 'permission\.[A-Z_]+' | sed 's/permission\.//' | sort -u | paste -sd' '); [ "$P" = "ACCESS_NETWORK_STATE INTERNET WRITE_EXTERNAL_STORAGE" ] && yes "three permissions, no more" || fail "three permissions, no more" "$P"
echo "$R" | grep -qE "^(minSdk|sdk)Version:'28'" && echo "$R" | grep -q "targetSdkVersion:'36'" && yes "Android 9 to 16" || fail "Android 9 to 16" "$(echo "$R" | grep -i sdk)"
echo "build: $ok ok, $bad failed ($W)"; [ $bad = 0 ]
