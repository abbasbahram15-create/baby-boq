#!/bin/bash
# simulated Android 9 only: its painter counts forever over a removed window whose area ends at the largest number (fault of the software processor). The call is left out
. /tmp/claude-0/s/366196202297/scratchpad/s/step2a/and/env.sh; export ANDROID_SERIAL=emulator-5572
timeout 20 adb root; sleep 3; timeout 20 adb shell 'ls -Z /system/lib64/libsurfaceflinger.so; umount -l /system/lib64/libsurfaceflinger.so 2>/dev/null; mkdir -p /data/local/sf'
timeout 60 adb push $(dirname $0)/sf-fixed.so /data/local/sf/libsurfaceflinger.so | tail -1
timeout 60 adb shell 'chmod 644 /data/local/sf/libsurfaceflinger.so; chcon u:object_r:system_file:s0 /data/local/sf/libsurfaceflinger.so; mount -o bind /data/local/sf/libsurfaceflinger.so /system/lib64/libsurfaceflinger.so && echo mounted; stop; sleep 2; setprop sys.boot_completed 0; start'
t=$(date +%s); while :; do sleep 5; b=$(timeout 10 adb shell getprop sys.boot_completed | tr -d '\r'); [ "$b" = 1 ] && break; [ $(( $(date +%s)-t )) -gt 900 ] && break; done; echo "up after $(( $(date +%s)-t ))s [$b]"
