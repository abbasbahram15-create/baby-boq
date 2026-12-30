#!/bin/bash
# waits until this machine has room for one more browser test (2.3 GB free memory, and not more than 9 programs that want a processor), at most 15 minutes
for i in $(seq 1 180); do a=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); l=$(cut -d. -f1 /proc/loadavg); [ "$a" -gt 2300 ] && [ "$l" -lt 9 ] && exit 0; sleep 5; done; echo "room.sh: only $a MB free, load $l, after 15 minutes" >&2; exit 0
