#!/bin/bash
# The tests of the server. srv/run.sh all, or srv/run.sh t1 t6. Each test starts a server of its own and removes it. Ends with "N checks, 0 failures".
H="$(cd "$(dirname "$0")" && pwd)"; O="$(mktemp -d)"; trap 'rm -rf "$O"' EXIT; export OUT="$O/copy.json"
[ "$1" = all ] || [ $# = 0 ] && set -- t1 t2 t3 t4 t5 t6 tf tl t7 t8 t9 tr ts
N=0; F=0
for t in "$@"; do f="$(ls "$H/$t"*.js | head -1)"; echo "=== $(basename "$f")"
  timeout "${T:-600}" node "$f" >"$O/out" 2>&1; r=$?; if [ -n "$V" ]; then cat "$O/out"; else grep -vE '^(PASS|---|$)|^[0-9]+ pass, 0 fail' "$O/out"; fi
  p=$(grep -c '^PASS ' "$O/out"); b=$(grep -c '^FAIL ' "$O/out"); [ $r != 0 ] && [ $b = 0 ] && { b=1; echo "    stopped with $r"; }; N=$((N+p+b)); F=$((F+b)); done
echo "$N checks, $F failures"; [ $F = 0 ]
