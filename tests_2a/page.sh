#!/bin/bash
# A page of the online edition for the browser tests, on another server than the live one.
#   tests_2a/page.sh URL KEY OUT.html          readable, and the tests can call the app's own functions: window.__ev("text")
#   tests_2a/page.sh URL KEY OUT.html closed   as built (what a person gets)
#   tests_2a/page.sh URL KEY OUT.html pub      protected, as in the programs
#   tests_2a/page.sh URL KEY OUT.html pubopen  protected, and window.__ev reaches the app's own names all the same (tests_2a/pub_open.js); for all tests: HOW=pubopen node tests_2a/p1_store.js
set -e; D="$(cd "$(dirname "$0")/.." && pwd)"; URL=$1; KEY=$2; OUT=$(realpath -m "$3"); HOW=${4:-open}
case "$URL" in *ypsxbtwmnovpvrgfwmkm*) echo "page.sh: this is the live server" >&2; exit 1;; esac
cd "$D/boq"
if [ "$HOW" = pub ]; then T=$(mktemp --suffix=.html); BOQ_URL="$URL" BOQ_KEY="$KEY" BOQ_OUT="$T" python3 build.py boq-web >/dev/null; node --max-old-space-size=6000 scramble_web.js "$T" "$OUT" >/dev/null; rm -f "$T"
elif [ "$HOW" = pubopen ]; then T=$(mktemp --suffix=.html); BOQ_URL="$URL" BOQ_KEY="$KEY" BOQ_OUT="$T" python3 build.py boq-web >/dev/null; node "$D/tests_2a/pub_open.js" "$T" "$OUT" >/dev/null; rm -f "$T"
else BOQ_URL="$URL" BOQ_KEY="$KEY" BOQ_OUT="$OUT" python3 build.py boq-web >/dev/null
  if [ "$HOW" = open ]; then BOQ_URL="$URL" BOQ_KEY="$KEY" python3 - "$OUT" <<'P'
import sys; sys.path.insert(0,'.')
import csp
f=sys.argv[1]; s=open(f,encoding='utf8').read(); a='\n})();\n</script>\n</body></html>'
if s.count(a)!=1: sys.exit('page.sh: the end of the app script was not found')
s=s.replace(a,'\nwindow.__ev=t=>eval(t);'+a)
s=csp.apply(s).replace("'wasm-unsafe-eval'","'wasm-unsafe-eval' 'unsafe-eval'",1)   # eval only in this test page
open(f,'w',encoding='utf8').write(s)
P
  fi; fi
if grep -qF ypsxbtwmnovpvrgfwmkm "$OUT"; then rm -f "$OUT"; echo "page.sh: the live address was left in the page" >&2; exit 1; fi
echo "$OUT $(stat -c %s "$OUT")"
