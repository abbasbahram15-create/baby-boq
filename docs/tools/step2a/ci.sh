#!/bin/bash
# ci.sh COPY "title" [files...] : commit in a work copy (all changed and new files under boq srv tests_2a wrappers supabase docs, or only the given ones)
S=/tmp/claude-0/-home-user/81b36bfa-1f94-5408-85cc-af8716fdeaa2/scratchpad; cd $S/wt/$1 || exit 1; T=$2; shift 2
if [ $# -gt 0 ]; then git add -f "$@"; else git add -A boq srv tests_2a wrappers supabase docs 2>/dev/null; fi
A=${PRIVATE:?the beginning of the private address, given by hand}; n=$(git diff --cached | grep -cF "$A"); [ "$n" = 0 ] || { echo "PRIVATE ADDRESS FOUND"; exit 1; }
git -c user.name="B.A.B.Y Engineering" -c user.email="noreply@users.noreply.github.com" commit -qm "$T

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01AKRMtSrNY12c6qQovRuDfF"; git log --oneline -1 | cat
