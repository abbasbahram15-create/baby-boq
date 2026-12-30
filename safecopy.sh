#!/bin/bash
# Private safe copy of everything, as one zip for the owner.  ./safecopy.sh NAME [full]
#   -> backup_NAME/BABY-safe-copy-PRIVATE-NAME.zip : the whole history of all branches, the guide sources, the finished files of the release;
#   with "full" also the installers and the Android signing key (as in the copy of 18 Dec).
# Stops when a private e-mail address stands in the history, in a commit's author or in the guide sources.
S="$(cd "$(dirname "$0")" && pwd)"; cd "$S" || exit 1; N=$1; [ -z "$N" ] && { echo "usage: safecopy.sh NAME [full]"; exit 1; }; D="$S/backup_$N"; P="$D/pkg"; rm -rf "$D"; mkdir -p "$P"
if git log --all --format='%ae%n%ce' | grep -qv '^noreply@users.noreply.github.com$' || [ -n "$(git log --all --oneline --pickaxe-regex -S'[A-Za-z0-9._%+-]+@gmail\.com')" ] || grep -rIlqE '[A-Za-z0-9._%+-]+@gmail\.com' guide docs/guide322 docs/sheet322; then echo "STOP: a private mail address stands in the history or in the guide sources"; exit 1; fi
git bundle create -q "$P/baby-engineering-work-all-branches.bundle" --all && git bundle verify -q "$P/baby-engineering-work-all-branches.bundle" || { echo "the bundle is not good"; exit 1; }
(cd guide && zip -qr "$P/guide-sources-3-languages.zip" . -x '__pycache__/*' 'bak_*/*' 'shots*/*' 'v29_pdfs/*' 'img_*full*/*' 'rv_*/*' 'state_*/*' '*.pdf')   # the finished guides stand in finished-files; the raw pictures are retaken with the scripts of the repository
mkdir -p "$P/finished-files"; J=wt/j
for f in "$J/boq/boq-takeoff.pub.html:BABY-Engineering-app-protected.html" "$J/boq/baby-boq.pub.html:BABY-BOQ-app-protected.html" "$J/boq/baby-boq-web.pub.html:BABY-BOQ-online-page-protected.html"; do a=${f%%:*}; b=${f##*:}; [ -f "$a" ] && cp "$a" "$P/finished-files/$b" || echo "missing: $a"; done
for f in guide/BABY-Engineering-User-Guide.pdf guide/BABY-Engineering-User-Guide-Arabic.pdf guide/BABY-Engineering-User-Guide-Kurdish.pdf guide/BABY-Engineering-Admin-Guide.pdf docs/sheet322/BABY-Engineering-What-Changed-*.pdf; do [ -f "$f" ] && cp "$f" "$P/finished-files/" || echo "missing: $f"; done
[ -d guide322 ] && for f in User-Guide User-Guide-Arabic User-Guide-Kurdish Admin-Guide; do cp "guide322/BABY-Engineering-$f.pdf" "$P/finished-files/" || echo "missing: guide322 $f"; done   # the new guides replace the old ones; not the loose parts _body, _cover, _feet
cp boq/boq-takeoff.pub.html "$P/finished-files/BABY-Engineering-app-3.2.1-as-online-now.html"   # to put the old version back if needed
if [ "$2" = full ]; then mkdir -p "$P/installers"; cp stagec/release/* "$P/installers/"; cp stagec/BABY-BOQ-signing-key-PRIVATE.zip "$P/"; fi
cat > "$P/README-RESTORE.txt" <<R
B.A.B.Y Engineering - safe copy "$N", made $(date -u '+%d %b %Y %H:%M') UTC. PRIVATE: do not share.

- baby-engineering-work-all-branches.bundle : the whole history with every branch. The newest state is the branch "repair322" (release 3.2.2).
  To open it on a computer with Git:  git clone -b repair322 baby-engineering-work-all-branches.bundle baby-engineering
  To put it into GitHub later: add your private GitHub repository as remote and push all branches.
- guide-sources-3-languages.zip : the texts and pictures of the user guides (English, Arabic, Kurdish).
- finished-files : the protected app pages and the finished PDF guides of this release.
$([ "$2" = full ] && echo "- installers : the Windows and Android programs. BABY-BOQ-signing-key-PRIVATE.zip : the Android signing key; without it no update of the Android app can be made. Never put it online." || echo "Not in this copy: the Windows and Android installers and the Android signing key. They did not change; keep your copy of 18 Dec.")
R
(cd "$D" && zip -qr "BABY-safe-copy-PRIVATE-$N.zip" pkg) ; ls -la "$D"/*.zip | awk '{print $5,$9}'; unzip -l "$D/BABY-safe-copy-PRIVATE-$N.zip" | tail -30 | awk '{print $1,$4}'
