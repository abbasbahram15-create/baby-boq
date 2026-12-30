# The content rule of the online edition: what the page may run, fetch and show. Everything else is refused by the browser part of the program.
# Used by build.py (boq-web) and by tests_mr/web_testpage.py. scramble_web.js keeps the rule and only makes the marks again.
import re, hashlib, base64
import inside
INLINE = re.compile(r'<script>([\s\S]*?)</script>')
META = re.compile(r'\n<meta http-equiv="Content-Security-Policy" content="[^"]*">')
HEAD = '<meta charset="utf-8">'
def rule(marks):
    # wasm-unsafe-eval: WebAssembly only (scanned PDF pages); new Function and eval stay refused.
    # connect-src blob: data: the Android program reads a finished file again to save it (wrappers/android/.../inject.js)
    # 'self' = the inner address of the program: libraries and fonts under /lib/ (inside.py)
    return ("default-src 'none'; script-src " + ' '.join(marks + ["'wasm-unsafe-eval'", "'self'"]) +
            "; style-src 'unsafe-inline' 'self'; font-src data: 'self'" +
            "; img-src 'self' data: blob:; connect-src " + inside.server()[0] + " blob: data:" +
            "; worker-src blob:; base-uri 'none'; form-action 'none'; object-src 'none'")
def apply(s):
    """the page with the rule, its marks made from the page's own inline scripts; an older rule is replaced"""
    s = META.sub('', s)
    code = INLINE.findall(s)
    if len(code) != 3: raise SystemExit('content rule: expected 3 inline scripts, found %d' % len(code))
    if '\r' in s: raise SystemExit('content rule: a carriage return in the page would change the marks')
    if s.count(HEAD) != 1: raise SystemExit('content rule: the head of the page was not found')
    # code[0] is supabase-js, which is inlined and fetches no program
    found = set(re.findall(r'https://[^"\'`\s<>\\]+\.m?js\b', s.replace(code[0], '')))
    if found: raise SystemExit('content rule: the page asks for a program file from outside: %s' % sorted(found))
    if inside.server()[0] not in code[1]: raise SystemExit('content rule: the address of the server is not in the page')
    marks = ["'sha256-" + base64.b64encode(hashlib.sha256(c.encode('utf8')).digest()).decode() + "'" for c in code]
    return s.replace(HEAD, HEAD + '\n<meta http-equiv="Content-Security-Policy" content="' + rule(marks) + '">')
