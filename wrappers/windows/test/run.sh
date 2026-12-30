#!/bin/bash
# All tests of the Windows program:   PAGE=<readable page, see real.js> LIBS=<boq/lib> test/run.sh
# Needs node_modules (npm ci), Xvfb, python3 with cryptography, makensis, wine (64 and 32 bit) and root for installer.sh. About 10 minutes. The live project is never reached.
set -u; cd "$(dirname "$0")/.."; : "${LIBS:=$(realpath -m ../../boq/lib)}"; export LIBS; bad=0
one() { echo; echo "#### $*"; "$@" || { bad=$((bad+1)); echo "#### FAILED: $*"; }; }
one node --test --test-reporter=dot test/pages.test.js test/files.test.js
one python3 ../release/test_release.py; one python3 test/stage_test.py; one python3 test/look_test.py
one test/installer.sh
one xvfb-run -a node test/app.js
if [ -n "${PAGE:-}" ]; then one xvfb-run -a node test/real.js; else bad=$((bad+1)); echo "#### real.js not run: PAGE is missing"; fi
one xvfb-run -a node test/packed.js
echo; [ $bad = 0 ] && echo "ALL PASS" || { echo "$bad PARTS FAILED"; exit 1; }
