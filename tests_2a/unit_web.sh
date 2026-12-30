#!/bin/bash
# The unit tests once more, on the files as the online edition gets them (its own answers and rules are in)
# SKIP: save_err (its table is web_answers) · log_lists, site_cols, many (lists of the full app and "Expand repeats", not in this edition) · web_marks, inside (they build the page themselves)
SKIP="save_err|log_lists|site_cols|many|web_marks|inside"
D=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
for f in "$D"/*; do [ "$(basename "$f")" = boq ] || ln -s "$f" "$T/"; done; mkdir "$T/boq"; cp -r "$D"/boq/tests "$T/boq/"; for f in "$D"/boq/*; do case "$f" in *.js|*/tests) ;; *) ln -s "$f" "$T/boq/" ;; esac; done
node -e 'const {cut}=require(process.argv[1]+"/boq/tests/web_src.js"),fs=require("fs"); for(const f of fs.readdirSync(process.argv[1]+"/boq").filter(f=>/\.js$/.test(f))) fs.writeFileSync(process.argv[2]+"/boq/"+f,cut(fs.readFileSync(process.argv[1]+"/boq/"+f,"utf8")));' "$D" "$T"
cd "$T/boq" && node --test $(ls tests/*.test.js | grep -vE "/($SKIP)\.test") > "$T/out.txt" 2>&1; grep -E "^ *not ok" "$T/out.txt" | grep -v "\.test\.js$" | sed 's/^ *//' ; grep -E "^# (tests|pass|fail)" "$T/out.txt"; [ -n "$1" ] && cp "$T/out.txt" "$1"; true
