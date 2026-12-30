#!/bin/bash
# waits (at most $1 seconds) until something new is there: a suite line, a commit of a helper, a finished run
S=/tmp/claude-0/s/366196202297/scratchpad/s; T=${1:-540}; B="8sz 8im 7b-off"
sig(){ cat $S/step2a/join/7t8/list.txt $S/step2a/join/7t9*/list.txt $S/step2a/join/walk*/list.txt 2>/dev/null | wc -l; for b in $B; do git -C $S/wt/$b rev-parse HEAD; done; grep -c . $S/step2a/rel/ten.out 2>/dev/null | awk '{print ($1>40)}'; ls $S/step2a/rel/win 2>/dev/null | wc -l; }
a=$(sig); s=$(date +%s); while [ $(( $(date +%s)-s )) -lt $T ]; do sleep 10; b=$(sig); [ "$a" = "$b" ] || break; done
date -u +%H:%M; uptime | sed 's/.*load/load/'; tail -${2:-3} $S/step2a/join/7t8/list.txt; tail -1 $S/step2a/rel/ten.out | cut -c1-200; tail -2 $S/step2a/rel/win/run2.txt 2>/dev/null | cut -c1-200
for b in $B; do echo "$b $(git -C $S/wt/$b log --oneline -1 | cut -c1-140)"; done
python3 $S/check323/say.py wf_93cd58ed-bae 1 2>/dev/null | cut -c1-330
