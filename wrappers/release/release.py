#!/usr/bin/env python3
"""A new version of the page: number, name, packing, signature, one file for the owner.
© 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.

  release.py keys DIR                     makes update.pem/.pub and spare.pem/.pub, never over an existing file
  release.py make PAGE.html --n 7 --name 1.0.4 [--back LAST.html] --key DIR/update.pem --out DIR (--live | --test ADDRESS)

--live: for everybody. The page must be built for the address in boq/web_live.txt and for no other.
--test: the page is built for ADDRESS, and the live address must not be in it.
--back: the last good page once more, one number higher; the owner puts it up when the new one is bad.
Out: boq-7-<8 signs>.bin (the packed page) and BABY-BOQ-1.0.4.version (with --test: TEST-BABY-BOQ-1.0.4.version, so that nobody sends it) = {v:1, items:[{m, s, data}, ...]};
m = text of {app, n, name, file, bytes, sha256, bridge, back, form}, s = signature over m, data = the packed page."""
import argparse, base64, gzip, hashlib, json, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
LIVE_FILE = os.environ.get('BOQ_LIVE_FILE') or os.path.join(ROOT, 'boq', 'web_live.txt')
PUBS = os.environ.get('BOQ_PUB_DIR') or os.path.join(ROOT, 'wrappers', 'keys')
BRIDGE = 1; MOST = 8_000_000; MOST_OPEN = 20_000_000          # the programs take 8 MB packed, 20 MB unpacked
META = re.compile(r'<meta name="boq-page" content="([^"]*)">')

class No(Exception): pass

NAME = re.compile(r'\d{1,4}\.\d{1,4}\.\d{1,4}')

def openssl(*a, data=None):
    r = subprocess.run(['openssl', *a], input=data, capture_output=True)
    if r.returncode: raise No('openssl: ' + r.stderr.decode('utf8', 'replace').strip()[:300])
    return r.stdout

def put(path, data, mode=0o644):
    """a new file, never over an old one"""
    try: h = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, mode)
    except FileExistsError: raise No('there already: ' + path)
    with os.fdopen(h, 'wb') as f: f.write(data)

def keys(d):
    files = [os.path.join(d, k + e) for k in ('update', 'spare') for e in ('.pem', '.pub')]
    for f in files:
        if os.path.lexists(f): raise No('there already, nothing was made: ' + f)
    os.makedirs(d, mode=0o700, exist_ok=True); os.chmod(d, 0o700)
    for k in ('update', 'spare'):
        pem = openssl('genpkey', '-algorithm', 'EC', '-pkeyopt', 'ec_paramgen_curve:P-256', '-pkeyopt', 'ec_param_enc:named_curve')
        put(os.path.join(d, k + '.pem'), pem, 0o600); put(os.path.join(d, k + '.pub'), openssl('pkey', '-pubout', data=pem))
    # both public halves in one file, for wrappers/keys
    put(os.path.join(d, 'app.pub'), b'The two public keys that the programs carry (nothing secret; made by release.py keys).\n' + b''.join(k.encode() + b'\n' + open(os.path.join(d, k + '.pub'), 'rb').read() for k in ('update', 'spare')))
    print('made in %s: update.pem and spare.pem (secret, keep the spare one somewhere else), app.pub (goes to wrappers/keys/app.pub)' % d)

BLOCK = re.compile(r'^(update|spare)\s*\n(-----BEGIN PUBLIC KEY-----\n[A-Za-z0-9+/=\n]+-----END PUBLIC KEY-----)', re.M)
def pubs(d=None):
    """{update, spare}: the public keys that the programs carry, out of the one small file app.pub"""
    f = os.path.join(d or PUBS, 'app.pub')
    try: t = open(f, encoding='utf8').read().replace('\r\n', '\n')
    except FileNotFoundError: t = ''
    if 'PRIVATE' in t: raise No('a PRIVATE key stands in ' + f)
    k = dict(BLOCK.findall(t))
    if len(k) != 2: raise No('the public keys are not filled in yet: %s (see release.py keys)' % f)
    der = {x: openssl('pkey', '-pubin', '-outform', 'DER', data=(p + '\n').encode()) for x, p in k.items()}
    for x, b in der.items():
        if len(b) != 91 or b'\x2a\x86\x48\xce\x3d\x03\x01\x07' not in b: raise No('not a P-256 key: %s in %s' % (x, f))
    if der['update'] == der['spare']: raise No('update and spare are the same key in ' + f)
    return {x: p + '\n' for x, p in k.items()}
def pubs_out(d):
    k = pubs(); os.makedirs(d, exist_ok=True)
    for x, p in k.items(): open(os.path.join(d, x + '.pub'), 'w', newline='').write(p)

def live():
    try: u = open(LIVE_FILE, encoding='utf8').read().split('\n')[0].strip()
    except FileNotFoundError: raise No('the live address is not known: ' + LIVE_FILE)
    if not re.fullmatch(r'https://[a-z0-9.-]+', u): raise No('the live address looks wrong: ' + LIVE_FILE)
    return u

JWT = re.compile(r'eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+')
def secret(t):
    if 'PRIVATE KEY-----' in t: return 'a private key'
    if re.search(r'sb_secret_\w', t): return 'a secret key of the server'
    for b in JWT.findall(t):
        try: r = json.loads(base64.urlsafe_b64decode(b + '=' * (-len(b) % 4))).get('role')
        except Exception: continue
        if r not in (None, 'anon'): return 'a secret key of the server (%s)' % r
    return ''

def look(f, address, is_live):
    """the page as text, looked at: its own line in the head, one server and the right one, nothing secret, nothing of the tests"""
    t = open(f, 'rb').read().decode('utf8'); m = META.findall(t); q = re.fullmatch(r'(\d+)\|(%s)\|(\d+)' % NAME.pattern, m[0]) if len(m) == 1 else None
    if not q: raise No('%s: exactly one line <meta name="boq-page" content="number|name|form"> is needed' % f)
    if len(t.encode('utf8')) > MOST_OPEN: raise No('%s: too long for the programs' % f)
    why = secret(t)
    if why: raise No('%s: %s stands in the page' % (f, why))
    if 'sourceMappingURL=' in t: raise No('%s: the page names a source map' % f)
    ref = live().split('//')[1].split('.')[0]
    if not is_live and ref in t: raise No('%s: the live address stands in a page for tests' % f)
    if is_live and '__ev' in t: raise No('%s: this is a page for tests (window.__ev)' % f)
    csp = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)"', t); con = re.search(r'connect-src ([^;]*)', csp[1]) if csp else None
    to = {x for x in con[1].split() if '//' in x or '*' in x} if con else set()
    to |= set(re.findall(r'https?://[a-z0-9-]+\.supabase\.(?:co|in)\b', t))
    if to != {address}: raise No('%s: the page is built for another address: %s, expected %s' % (f, ', '.join(sorted(to)) or 'none', address))
    return t, int(q[1]), q[2], int(q[3])

def sign(key, text):
    s = openssl('dgst', '-sha256', '-sign', key, data=text)
    own = openssl('pkey', '-in', key, '-pubout')
    return s, own
def fits(pub, text, s):
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, 'p'), os.path.join(d, 's'); open(a, 'wb').write(pub); open(b, 'wb').write(s)
        return subprocess.run(['openssl', 'dgst', '-sha256', '-verify', a, '-signature', b], input=text, capture_output=True).returncode == 0

def item(t, n, name, form, back, key, is_live):
    t = META.sub('<meta name="boq-page" content="%d|%s|%d">' % (n, name, form), t); d = gzip.compress(t.encode('utf8'), 9, mtime=0)
    if len(d) > MOST: raise No('packed %d bytes: too long for the programs' % len(d))
    h = hashlib.sha256(d).hexdigest()
    m = json.dumps({'app': 'boq', 'n': n, 'name': name, 'file': 'boq-%d-%s.bin' % (n, h[:8]), 'bytes': len(d), 'sha256': h, 'bridge': BRIDGE, 'back': back, 'form': form}, separators=(',', ':'))
    s, own = sign(key, m.encode('utf8'))
    if not fits(own, m.encode('utf8'), s): raise No('the signature does not fit its own key')
    if is_live:
        by = [k for k, p in pubs().items() if fits(p.encode(), m.encode('utf8'), s)]
        if not by: raise No('no program would take this version: the key %s fits none of the public keys in %s' % (key, PUBS))
        if by == ['spare']: print('SIGNED WITH THE SPARE KEY: every program that sees this version never takes the update key again')
    return json.loads(m)['file'], d, {'m': m, 's': base64.b64encode(s).decode(), 'data': base64.b64encode(d).decode()}

def make(a):
    if not NAME.fullmatch(a.name): raise No('--name must read like 1.0.4')
    if not 1 <= a.n < 2147483646: raise No('--n: a number from 1 on')
    if a.live: address = live()
    else:
        address = a.test
        if live().split('//')[1].split('.')[0] in address: raise No('this is the live address: only with --live')
    t, was, _, form = look(a.page, address, a.live)
    if was > a.n: raise No('the page has the number %d already, higher than --n %d' % (was, a.n))
    L = [item(t, a.n, a.name, form, False, a.key, a.live)]
    if a.back:
        b, bn, bname, bform = look(a.back, address, a.live)
        if bn >= a.n: raise No('--back: its number %d is not lower than --n %d' % (bn, a.n))
        L.append(item(b, a.n + 1, bname, bform, True, a.key, a.live))
    os.makedirs(a.out, exist_ok=True); out = os.path.join(a.out, '%sBABY-BOQ-%s.version' % ('' if a.live else 'TEST-', a.name))
    F = [(os.path.join(a.out, f), d) for f, d, _ in L] + [(out, json.dumps({'v': 1, 'items': [i for _, _, i in L]}, separators=(',', ':')).encode('utf8'))]
    for f, _ in F:
        if os.path.lexists(f): raise No('there already, nothing was written: ' + f)
    for f, d in F: put(f, d)
    print('\n'.join('%s  %d bytes' % (f, len(d)) for f, d in F))

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = p.add_subparsers(dest='do', required=True)
    s.add_parser('keys').add_argument('dir'); s.add_parser('pubs', help='writes update.pub and spare.pub out of app.pub into a folder').add_argument('dir')
    m = s.add_parser('make'); m.add_argument('page'); m.add_argument('--n', type=int, required=True); m.add_argument('--name', required=True); m.add_argument('--back'); m.add_argument('--key', required=True); m.add_argument('--out', required=True)
    g = m.add_mutually_exclusive_group(required=True); g.add_argument('--live', action='store_true'); g.add_argument('--test', metavar='ADDRESS')
    a = p.parse_args()
    try: keys(a.dir) if a.do == 'keys' else pubs_out(a.dir) if a.do == 'pubs' else make(a)
    except (No, OSError, UnicodeDecodeError) as e: sys.exit('release.py: %s' % e)
if __name__ == '__main__': main()
