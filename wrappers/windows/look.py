#!/usr/bin/env python3
"""Looks into the finished program before anybody gets it.   look.py dist/win-unpacked APP (--live | --test)
© 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
APP = the folder that stage.py made. Stops the build when something is inside that must not be, or something is missing."""
import json, os, re, struct, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'release')); sys.dont_write_bytecode = True
import release as R
CODE = {'main.js', 'preload.js', 'pages.js', 'files.js', 'words.js', 'package.json', 'build/icon.png'}
def asar(f):
    b = open(f, 'rb').read(); size, n = struct.unpack('<I', b[4:8])[0], struct.unpack('<I', b[12:16])[0]; out = {}
    def walk(d, at):
        for k, v in d['files'].items():
            if 'files' in v: walk(v, at + k + '/')
            elif v.get('unpacked') or 'link' in v: out[at + k] = None
            else: o = 8 + size + int(v['offset']); out[at + k] = b[o:o + v['size']]
    walk(json.loads(b[16:16 + n]), ''); return out
def look(root, app, live):
    bad = []; F = asar(os.path.join(root, 'resources', 'app.asar')); want = CODE | {'app/' + os.path.relpath(os.path.join(d, f), app).replace(os.sep, '/') for d, _, L in os.walk(app) for f in L}
    for f in sorted(set(F) - want): bad.append('does not belong inside: ' + f)
    for f in sorted(want - set(F)): bad.append('missing: ' + f)
    for f, d in F.items():
        if f.startswith('app/') and f in want and d != open(os.path.join(app, f[4:]), 'rb').read(): bad.append('not the same as staged: ' + f)
    for f, p in (('app/' + k + '.pub', p) for k, p in R.pubs().items()):
        if F.get(f, b'').decode().strip() != p.strip(): bad.append('another public key: ' + f)
    host = R.live().split('//')[1].encode() if os.path.isfile(R.LIVE_FILE) else None
    if live and not host: bad.append('the live address is not known here')
    for f, d in F.items():
        if d is None: continue
        if f.endswith('.map') or re.search(rb'//[#@] ?sourceMappingURL=', d) and not f.startswith('app/lib/'): bad.append('source map: ' + f)
        if re.search(rb'PRIVATE KEY-----(?:\s|\\[rn])|sb_secret_[A-Za-z0-9]|service_role["\']', d) or 'server' in R.secret(d.decode('latin1').replace('PRIVATE KEY-----', '')): bad.append('secret key: ' + f)
        if not live and host and host.split(b'.')[0] in d: bad.append('the live address stands in a test version: ' + f)
        if live and f == 'app/page.html' and b'__ev' in d: bad.append('page for tests')
    m = F.get('main.js') or b''
    if b'const T = app.isPackaged ? {} : process.env;' not in m or sum((F.get(f) or b'').count(b'process.env') for f in CODE) != 1: bad.append('the switches of the tests can be reached')
    if not isinstance(json.loads(F.get('package.json') or b'{}').get('programNumber'), int): bad.append('no program number')
    L = sorted(x[:-4] for x in os.listdir(os.path.join(root, 'locales')) if x.endswith('.pak'))
    if L != ['ar', 'en-US', 'tr']: bad.append('languages: ' + ', '.join(L))
    return bad, F
if __name__ == '__main__':
    if len(sys.argv) != 4 or sys.argv[3] not in ('--live', '--test'): sys.exit(__doc__)
    try: bad, F = look(sys.argv[1], sys.argv[2], sys.argv[3] == '--live')
    except (R.No, OSError) as e: sys.exit('look.py: %s' % e)
    if bad: sys.exit('look.py: ' + '\n         '.join(bad))
    print('looked inside: %d files, nothing that does not belong there' % len(F))
