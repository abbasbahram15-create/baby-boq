#!/usr/bin/env python3
"""version.py WORK SERVER HOST.js LIBOUT: the pages and signed versions of the phone tests (REAL: the real page, for its next version), with the throwaway keys in WORK/keys/page. Never the real keys."""
import base64, hashlib, json, os, subprocess, sys
work, server, host, lib = sys.argv[1:5]; H = os.path.dirname(os.path.abspath(__file__)); stage = os.environ.get('BABY_STAGE') or os.path.join(H, '../../windows/stage.py')
tool = os.path.join(os.path.dirname(stage), '../release/release.py'); K = os.path.join(work, 'keys', 'page')
t = open(os.path.join(H, 'page.html'), encoding='utf8').read(); h = open(host, encoding='utf8').read(); up = os.path.join(work, 'up'); os.makedirs(up, exist_ok=True); os.makedirs(os.path.join(lib, 'fonts'), exist_ok=True)
open(os.path.join(lib, 'test-lib.js'), 'w').write('window.TESTLIB=1;\n')
def page(name, mode=''):
    f = os.path.join(work, 'page-%s%s.html' % (name, mode)); x = t.replace('%%SERVER%%', server).replace('%%HOST%%', h).replace('%%NAME%%', name).replace('%%MODE%%', mode)
    if not os.path.isfile(f) or open(f, encoding='utf8').read() != x: open(f, 'w', encoding='utf8').write(x)      # an unchanged page keeps its time: run.sh makes no new file for the phone
    return f
def make(src, n, name, key, d):
    d = os.path.join(work, d)
    if not os.path.isdir(d): subprocess.run([sys.executable, tool, 'make', src, '--n', str(n), '--name', name, '--key', os.path.join(K, key + '.pem'), '--out', d, '--test', server], check=True, stdout=subprocess.DEVNULL)
    i = json.load(open(os.path.join(d, 'TEST-BABY-BOQ-%s.version' % name), encoding='utf8'))['items'][0]; m = json.loads(i['m']); open(os.path.join(up, m['file']), 'wb').write(base64.b64decode(i['data'])); return {'m': i['m'], 's': i['s']}
page('1.0.0'); notes = {}; N = os.path.join(work, 'notes.json')
for n, name, mode, key in [(2, '1.0.2', '', 'update'), (3, '1.0.3', 'silent', 'update'), (4, '1.0.4', '', 'update'), (5, '1.0.5', 'hang', 'update'), (6, '1.0.6', '', 'update'), (7, '1.0.7', '', 'spare'), (8, '1.0.8', '', 'update')]: notes[n] = make(page(name, mode), n, name, key, 'v%d' % n)
real = os.environ.get('REAL')                                                        # the next version of the real page, made as the owner makes it
if real: notes['real'] = make(real, 2, '1.0.1', 'update', 'real-' + hashlib.sha256(open(real, 'rb').read()).hexdigest()[:8])
elif os.path.isfile(N): notes.update({k: v for k, v in json.load(open(N)).items() if k == 'real'})
json.dump(notes, open(N, 'w')); print('versions', *notes)
