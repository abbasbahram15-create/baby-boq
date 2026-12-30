#!/bin/bash
# starts the simulated Android 9, repairs its painter, runs the step with the real page
A=$(dirname $(readlink -f $0)); $A/phone.sh start p9 5572 & sleep 8; for P in $(pgrep -f "qemu.*p9"); do for t in $(ls /proc/$P/task 2>/dev/null); do renice -n -10 -p $t > /dev/null 2>&1; done; done
$A/phone.sh boot p9 5572 99999; bash $A/fix9/sf.sh; sleep 20; R=1 nice $A/steps.sh p9 5572 18510 p9-real.log real; echo finished
