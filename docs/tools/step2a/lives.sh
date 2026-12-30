#!/bin/bash
# lives.sh FROM TO : which lives fail, each with its reason
cd /tmp/claude-0/-home-user/81b36bfa-1f94-5408-85cc-af8716fdeaa2/scratchpad/wt/7a-sto/boq
seq $1 $2 | xargs -P 4 -I{} sh -c 'WR_SEEDS=100000 WR_SEED={} timeout 60 node tests/web_random.test.js 2>&1 | grep -E "^    seed" | head -1 | cut -c1-190'
