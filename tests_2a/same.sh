#!/bin/bash
# The two other editions (full app, BOQ on claude.ai) must stay byte for byte as they were released with 3.2.3.
#   tests_2a/same.sh        -> "full same, boq same", or what differs (exit 1)
D="$(cd "$(dirname "$0")/.." && pwd)"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; bad=0; out=()
git -C "$D" archive release-3.2.3 boq | tar -x -C "$T"
for m in full boq; do
  (cd "$T/boq" && python3 build.py $m >/dev/null) || exit 2
  (cd "$D/boq" && BOQ_OUT="$T/new-$m.html" python3 build.py $m >/dev/null) || exit 2
  case $m in full) old="$T/boq/boq-takeoff.html";; *) old="$T/boq/baby-boq.html";; esac
  if cmp -s "$old" "$T/new-$m.html"; then out+=("$m same"); else out+=("$m CHANGED"); bad=1; diff "$old" "$T/new-$m.html" | cut -c1-300 | head -8; fi
done
echo "${out[0]}, ${out[1]}"; exit $bad
