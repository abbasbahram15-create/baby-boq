#!/bin/bash
# steps.sh NAME EMULATORPORT WEBPORT LOG step…   runs the steps of wrappers/android/test on that simulated phone; files of the phone in run-NAME. R=1: also the real page
. $(dirname $(readlink -f $0))/env.sh; n=$1; e=$2; export PORT=$3; L=$4; shift 4; w=$A/run-$n; mkdir -p $w; unset BABY_STAGE HTTPS_PROXY HTTP_PROXY https_proxy http_proxy
export DECEMBER=$A/dec/wrappers/android SLOW=${SLOW:-2} REAL_MS=${REAL_MS:-300000}; [ -f $w/december.apk ] || cp $A/run/december.apk $w/ 2>/dev/null
if [ -n "${R:-}" ]; then (cd $W/../..; [ -f $w/real-page.html ] && [ -z "$(find boq -newer $w/real-page.html -name '*.js' | head -1)" ] || BOQ_COPYKEY=$A/copykey/copy.pub.pem bash tests_2a/page.sh http://127.0.0.1:$PORT sb_publishable_test $w/real-page.html) ; export REAL=$w/real-page.html; fi
exec nice -n 10 bash $W/test/run.sh $w emulator-$e "$@" > $A/$L 2>&1
