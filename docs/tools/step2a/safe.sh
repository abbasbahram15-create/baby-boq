#!/bin/bash
# safe.sh NUMBER "what is new" : one zip with every branch of the work, the plans and a short READ-ME; stops when the private address or a key is found
N=/tmp/claude-0/s/366196202297/scratchpad; S=$N/s; O=$N/out; NR=$1; NEW=$2; D=BABY-BOQ-safe-copy-$NR; rm -rf $O/$D $O/$D.zip; mkdir -p $O/$D
A=${PRIVATE:?the beginning of the private address, given by hand}
cd $S || exit 1
n=$(git log --all --format='%ae %ce %an %cn %B' | grep -cF "$A"); [ "$n" = 0 ] || { echo "PRIVATE ADDRESS IN A COMMIT"; exit 1; }
n=$(git rev-list --objects --all | cut -d' ' -f1 | git cat-file --batch 2>/dev/null | grep -acF "$A"); [ "$n" = 0 ] || { echo "PRIVATE ADDRESS IN $n PLACES"; exit 1; }
k=$(git rev-list --objects --all | grep -iE '\.(jks|keystore|p12|pfx)$|copy key\.txt|update\.key|private.*\.pem' ); [ -z "$k" ] || { echo "A KEY FILE: $k"; exit 1; }
k=$(git log --all -p --since=2026-12-25T21:00 --format=%h 2>/dev/null | grep -aE '^\+.*(BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|sb_secret_[A-Za-z0-9]|service_role.{0,6}eyJ)' | grep -avE "test|throwaway" | head -3); [ -z "$k" ] || { echo "LOOKS LIKE A KEY:"; echo "$k" | cut -c1-160; [ "$3" = ok ] || exit 1; }
git bundle create $O/$D/all-work.bundle --all >/dev/null 2>&1 && git bundle verify $O/$D/all-work.bundle 2>&1 | tail -1
# what the helpers have not committed yet: changed and new files of the copies in work (small ones), without keys and without the private address
for w in $S/wt/*/; do n=$(basename $w); git -C $w rev-parse --git-dir >/dev/null 2>&1 || continue; { git -C $w diff --name-only HEAD 2>/dev/null; git -C $w ls-files -o --exclude-standard 2>/dev/null; cd $w && ls tests_2a/*.js 2>/dev/null | while read f; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || echo "$f"; done; } | sort -u | while read f; do [ -f "$w$f" ] && [ ! -L "$w$f" ] && [ $(stat -c %s "$w$f") -lt 1500000 ] && case "$f" in *.pem|*.jks|*.keystore|*.p12|*.pfx|*key*.txt|node_modules/*|*/node_modules/*|*.png|*.zip|*.exe|*.apk) ;; *) mkdir -p "$O/$D/in-work/$n/$(dirname "$f")"; cp "$w$f" "$O/$D/in-work/$n/$f";; esac; done; done; cd $S
if [ -d $O/$D/in-work ]; then n=$(grep -rlaF "$A" $O/$D/in-work | wc -l); [ "$n" = 0 ] || { echo "PRIVATE ADDRESS IN in-work"; exit 1; }; k=$(grep -rlaE 'BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|sb_secret_[A-Za-z0-9]' $O/$D/in-work | grep -v test | head -3); [ -z "$k" ] || { echo "LOOKS LIKE A KEY IN $k"; [ "$3" = ok ] || exit 1; }; find $O/$D/in-work -type f | wc -l; fi
mkdir $O/$D/plans; cp docs/2026-12-25-step2a-design.md docs/2026-12-25-step2a-plan.md docs/2026-12-26-step2a-plan-b.md docs/2026-12-27-rebuild-guide.md $O/$D/plans/ 2>/dev/null
cat > $O/$D/READ-ME.txt <<R
B.A.B.Y BOQ, test version: safe copy number $NR, $(date -u '+%d %B %Y, %H:%M') UTC

WHAT IT IS
Everything I have built again so far, with every step. It is a safety copy for me, not an app:
there is nothing to install in it. Please keep it, and never pass it on (it holds the source).

NEW IN THIS COPY
$NEW

IF MY MACHINE IS LOST AGAIN
Attach this zip here in the chat. I go on from exactly this point.

Keep the older copies too: 23 December, 25 December, and the two key zips of 28 December
(they are not in here: the keys never travel together with the source).
R
cd $O && zip -qr $D.zip $D && ls -la $D.zip && sha256sum $D.zip | cut -c1-16
