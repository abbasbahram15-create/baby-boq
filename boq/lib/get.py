# Fetches the libraries and fonts that lie inside the two programs (once; the files are kept in git).
#   python3 boq/lib/get.py
# The scripts must have the marks (sha384) that the app has always asked for; a changed file is refused.
import base64, hashlib, io, os, re, sys, tarfile, urllib.request
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(D, '..'))
import inside
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
def raw(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=120).read()
def get(u):
    m = re.match(r'https://cdn\.jsdelivr\.net/npm/((?:@[\w-]+/)?([\w-]+))@([\d.]+)/(.+)$', u)   # the same file out of the package at registry.npmjs.org
    if not m: return raw(u)
    t = tarfile.open(fileobj=io.BytesIO(raw('https://registry.npmjs.org/%s/-/%s-%s.tgz' % (m.group(1), m.group(2), m.group(3)))), mode='r:gz')
    return t.extractfile('package/' + m.group(4)).read()
src = ''.join(open(os.path.join(D, '..', f), encoding='utf8').read() for f in ('actions.js', 'features28.js', 'shell.html'))
for url, name in inside.LIBS.items():
    mark = re.search(re.escape(url) + r'"[^"]*"(sha384-[^"]+)"', src).group(1)
    b = get(url)
    if 'sha384-' + base64.b64encode(hashlib.sha384(b).digest()).decode() != mark: sys.exit('another file than the app expects: ' + url)
    open(os.path.join(D, name), 'wb').write(b); print(name, len(b))
# fonts: only the letters of the four languages (Latin with the Turkish ones, Arabic with the Kurdish ones)
css = get(re.search(r'href="(https://fonts\.googleapis\.com/css2[^"]+)"', src).group(1)).decode()
os.makedirs(os.path.join(D, 'fonts'), exist_ok=True); out = []; seen = {}
for sub, block in re.findall(r'/\* ([\w-]+) \*/\s*(@font-face \{[\s\S]*?\})', css):
    if sub not in ('latin', 'latin-ext', 'arabic'): continue
    u = re.search(r'url\((https://[^)]+)\)', block).group(1)
    if u not in seen:
        fam = re.search(r"font-family: '([^']+)'", block).group(1).replace(' ', ''); w = re.search(r'font-weight: (\d+)', block).group(1)
        n = '%s-%s-%s.woff2' % (fam, sub, w); b = get(u); open(os.path.join(D, 'fonts', n), 'wb').write(b); seen[u] = n; print(n, len(b))
    out.append(block.replace(u, '/lib/fonts/' + seen[u]))
open(os.path.join(D, 'fonts.css'), 'w').write('\n'.join(out) + '\n')
