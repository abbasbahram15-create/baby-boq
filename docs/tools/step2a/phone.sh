#!/bin/bash
# phone.sh start NAME PORT      a simulated phone in the background (p9 = Android 9, p14, p16 = Android 16); PORT 5570, 5572 …
# phone.sh boot NAME PORT SEC   waits until it is there; before Android's own programs begin: longer time limits (slow machine) and, when it lies on the phone, the repaired WebView
# phone.sh wv NAME PORT APK     puts this WebView in the place of the phone's own and starts Android again
# phone.sh off PORT
. $(dirname $(readlink -f $0))/env.sh; what=$1; n=$2; [ "$what" = off ] && { ANDROID_SERIAL=emulator-$2 timeout 20 adb emu kill; exit; }
port=$3; export ANDROID_SERIAL=emulator-$port ANDROID_I_WANT_MY_TCG=yes; unset HTTPS_PROXY HTTP_PROXY https_proxy http_proxy
place() { timeout 20 adb shell 'for p in /product/app/webview/webview.apk /system/app/webview/webview.apk /system/product/app/webview/webview.apk; do [ -e $p ] && { echo $p; break; }; done' | tr -d '\r'; }
case $what in
start) date +%s > $A/$n.start; exec setsid nohup nice -n 10 emulator -avd $n -no-window -no-audio -no-boot-anim -accel off -gpu swiftshader_indirect -no-snapshot -no-metrics -memory $(sed -n 's/^hw.ramSize *= *//p' $A/avd/$n.avd/config.ini) -cores 2 -port $port -skip-adb-auth > $A/$n.log 2>&1 &;;
boot) s=$(cat $A/$n.start); done=0; while [ $(( $(date +%s)-s )) -lt ${4:-1500} ]; do
  if [ $done = 0 ] && [ "$(timeout 8 adb shell whoami 2>/dev/null)" ]; then timeout 10 adb root >/dev/null 2>&1; sleep 3; timeout 8 adb shell 'setprop ro.hw_timeout_multiplier 20' && done=1 && echo "$(( $(date +%s)-s ))s limits"
   for i in 1 2 3 4 5 6; do P=$(place); timeout 20 adb shell "[ -s /data/local/wv/webview.apk ] && { grep -q webview.apk /proc/mounts || mount -o bind /data/local/wv/webview.apk $P; } && echo mounted" | grep mounted && break; sleep 5; done; fi
  [ "$(timeout 8 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && { echo "$(( $(date +%s)-s ))s booted"; exit 0; }; sleep 5; done; echo "no boot"; exit 1;;
wv) adb root; sleep 3; P=$(place); echo "place: $P"; adb shell "umount -l $P 2>/dev/null; mkdir -p /data/local/wv; rm -f /data/local/wv/webview.apk"; adb push $4 /data/local/wv/webview.apk | tail -1
  adb shell "chmod 644 /data/local/wv/webview.apk; chcon u:object_r:system_file:s0 /data/local/wv/webview.apk; mount -o bind /data/local/wv/webview.apk $P && echo mounted; stop; sleep 2; setprop sys.boot_completed 0; start"
  t=$(date +%s); while :; do sleep 8; b=$(timeout 10 adb shell getprop sys.boot_completed | tr -d '\r'); [ "$b" = 1 ] && break; [ $(( $(date +%s)-t )) -gt 1200 ] && break; done; echo "up after $(( $(date +%s)-t ))s [$b]"; adb shell dumpsys webviewupdate | head -8;;
esac
