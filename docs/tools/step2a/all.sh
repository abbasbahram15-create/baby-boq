#!/bin/bash
# all.sh COPY OUTFOLDER [suite…]   the page's test suites of a work copy one after the other
S=/tmp/claude-0/-home-user/81b36bfa-1f94-5408-85cc-af8716fdeaa2/scratchpad; export BOQ_PG=/opt/boq-pg17/bin; cd $S/wt/$1; O=$2; shift 2; mkdir -p $O; : > $O/list.txt
for t in ${@:-p0_inside p1_store p2_answers p3_two_devices p4_signup p5_accounts p6_offline p6_pub p7_versions p8_host p9_owner p9b_owner pa_join pb_same_project q1_prices q2_papers q3_bin q4_first q5_copy q6_vault q7_owner r1_first_hour r1_estimator r2_sizes r2_papers r3_version r3_ended}; do [ -f tests_2a/$t.js ] || { echo "$t is not there" >> $O/list.txt; continue; }
 bash $S/step2a/room.sh; s=$(date +%s); timeout 1800 node tests_2a/$t.js > $O/$t.out 2>&1; e=$?; echo "$t exit=$e $(( $(date +%s)-s )) s  $(grep -E 'pass|passed' $O/$t.out | tail -1 | cut -c1-90)" >> $O/list.txt; done; echo ALLDONE >> $O/list.txt
