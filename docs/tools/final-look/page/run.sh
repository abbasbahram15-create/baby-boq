#!/bin/bash
S=/tmp/claude-0/-home-user/81b36bfa-1f94-5408-85cc-af8716fdeaa2/scratchpad
export BOQ_PG=/opt/boq-pg17/bin; bash $S/step2a/room.sh; export NODE_PATH=/opt/node-tools/node_modules:$S/tools/node_modules:/usr/local/lib/node_modules_global
cp $S/step2a/read-9r1/$1.js $S/wt/9r1/tests_2a/zz_$1.js; cd $S/wt/9r1; timeout ${MAX:-560} ${XV:+xvfb-run -a} node tests_2a/zz_$1.js 2>&1 | tee $S/step2a/read-9r1/$1.out | cut -c1-1500 | tail -${N:-90}
