#!/bin/bash
# webcopy.sh COPY TARGET : the sources as the online edition gets them, for single unit tests
D=$1; T=$2; rm -rf "$T"; mkdir -p "$T/boq"
for f in "$D"/*; do [ "$(basename "$f")" = boq ] || ln -s "$f" "$T/"; done; cp -r "$D"/boq/tests "$T/boq/"; for f in "$D"/boq/*; do case "$f" in *.js|*/tests) ;; *) ln -s "$f" "$T/boq/" ;; esac; done
node -e 'const {cut}=require(process.argv[1]+"/boq/tests/web_src.js"),fs=require("fs"); for(const f of fs.readdirSync(process.argv[1]+"/boq").filter(f=>/\.js$/.test(f))) fs.writeFileSync(process.argv[2]+"/boq/"+f,cut(fs.readFileSync(process.argv[1]+"/boq/"+f,"utf8")));' "$D" "$T"
