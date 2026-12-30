#!/bin/bash
# Finds the programs that the server on this computer is made of and prints where they are, one NAME=path in each line (stack.js reads it).
# They stay outside git. Looked for in $BOQ_TOOLS, then in the work folder beside the work copies, then in ~/.cache/boq-tools; what can be fetched is fetched.
H="$(cd "$(dirname "$0")" && pwd)"; C="${BOQ_TOOLS:-$HOME/.cache/boq-tools}"; W=""
d="$H"; while [ "$d" != / ]; do [ -d "$d/step2/tools" ] && { W="$d/step2"; break; }; d="$(dirname "$d")"; done
first(){ for f in "$@"; do [ -e "$f" ] && { echo "$f"; return; }; done; }
stop(){ echo "srv/tools.sh: $1" >&2; exit 1; }

BIN="$(first ${BOQ_PG:+"$BOQ_PG"} /usr/lib/postgresql/16/bin)"; [ -n "$BIN" ] || stop "PostgreSQL 16 is missing (apt-get install postgresql-16)"   # BOQ_PG=<folder with initdb and postgres>: another version, for example 17.12 as the real server has it

REST="$(first "$C/postgrest" ${W:+"$W/tools/postgrest"})"
if [ -z "$REST" ]; then
  P="$(first ${W:+"$W/tools/pull.py"} "$C/pull.py")"; [ -n "$P" ] || stop "PostgREST 14.18 is missing: put it at $C/postgrest"
  mkdir -p "$C"; python3 -I "$P" postgrest/postgrest v14.18 bin/postgrest "$C/postgrest" >&2 || stop "PostgREST could not be fetched"; REST="$C/postgrest"
fi
case "$("$REST" --version)" in *" 14.18"*) ;; *) stop "$REST is not PostgREST 14.18";; esac

AUTH="$(first "$C/gotrue/auth" ${W:+"$W/testserver/gotrue/auth"})"; [ -n "$AUTH" ] || stop "the sign-in service of Supabase (2.200) is missing: put it with its folder migrations at $C/gotrue"
MODS="$(first "$H/node_modules/pg" "$C/node_modules/pg" ${W:+"$W/testserver/run/node_modules/pg"})"
if [ -z "$MODS" ]; then mkdir -p "$C"; (cd "$C" && npm install --no-save --no-audit --no-fund pg@8.23.1 >&2) || stop "the node package pg could not be fetched"; MODS="$C/node_modules/pg"; fi

echo "PG=$BIN"; echo "REST=$REST"; echo "AUTH=$AUTH"; echo "MODS=$(dirname "$MODS")"
