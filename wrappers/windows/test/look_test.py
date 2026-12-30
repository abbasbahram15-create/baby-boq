#!/usr/bin/env python3
"""look.py finds what must not be inside the finished program.   python3 test/look_test.py"""
import base64, json, os, shutil, struct, subprocess, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(HERE, '..'); REL = os.path.join(W, '..', 'release', 'release.py'); sys.dont_write_bytecode = True
def pack(files, out):                                                          # a small asar
    tree, body = {'files': {}}, b''
    for f, d in files.items():
        t = tree; *dirs, name = f.split('/')
        for x in dirs: t = t['files'].setdefault(x, {'files': {}})
        t['files'][name] = {'size': len(d), 'offset': str(len(body))}; body += d
    h = json.dumps(tree).encode(); pad = b'\0' * (-len(h) % 4); p = struct.pack('<II', len(h) + len(pad) + 4, len(h)) + h + pad; open(out, 'wb').write(struct.pack('<II', 4, len(p)) + p + body)
class T(unittest.TestCase):
    def setUp(s):
        s.d = tempfile.mkdtemp(prefix='look-'); s.addCleanup(shutil.rmtree, s.d); s.keys = s.d + '/keys'; subprocess.run([sys.executable, REL, 'keys', s.keys], check=True, capture_output=True); open(s.d + '/live.txt', 'w').write('https://live-of-this-test.supabase.co\nk\n')
        s.app = s.d + '/app'; s.root = s.d + '/win'; os.makedirs(s.app + '/lib'); os.makedirs(s.root + '/resources'); os.makedirs(s.root + '/locales'); [open(s.root + '/locales/%s.pak' % l, 'w').close() for l in ('ar', 'en-US', 'tr')]
        for f, t in {'page.html': '<p>x', 'page.json': '{}', 'lib/a.js': 'a'}.items(): open(s.app + '/' + f, 'w').write(t)
        for k in ('update', 'spare'): shutil.copy(s.keys + '/%s.pub' % k, s.app)
        s.F = {f: open(os.path.join(W, f), 'rb').read() for f in ('main.js', 'preload.js', 'pages.js', 'files.js', 'words.js', 'package.json', 'build/icon.png')}
    def go(s, kind='--test', **more):
        F = dict(s.F); 
        for d, _, L in os.walk(s.app):
            for f in L: p = os.path.join(d, f); F['app/' + os.path.relpath(p, s.app)] = open(p, 'rb').read()
        for f, d in more.get('put', {}).items():
            if d is None: del F[f]
            else: F[f] = d
        pack(F, s.root + '/resources/app.asar'); r = subprocess.run([sys.executable, W + '/look.py', s.root, s.app, kind], capture_output=True, text=True, env=dict(os.environ, BOQ_LIVE_FILE=s.d + '/live.txt', BOQ_PUB_DIR=s.keys)); s.assertNotIn('Traceback', r.stderr); return r.returncode, r.stdout + r.stderr
    def bad(s, word, **a): c, t = s.go(**a); s.assertEqual(c, 1, t); s.assertIn(word, t)
    def test_good(s): s.assertEqual(s.go()[0], 0, s.go()[1]); s.assertEqual(s.go('--live')[0], 0)
    def test_bad(s):
        s.bad('does not belong inside: test/hook.js', put={'test/hook.js': b'x'}); s.bad('missing: words.js', put={'words.js': None}); s.bad('not the same as staged', put={'app/page.html': b'y'}); s.bad('source map', put={'main.js.map': b'{}'})
        s.bad('source map', put={'words.js': s.F['words.js'] + b'\n//# sourceMappingURL=words.js.map'}); s.bad('secret key', put={'app/page.json': b'-----BEGIN PRIVATE KEY-----\nMI'}); s.bad('switches of the tests', put={'main.js': s.F['main.js'].replace(b'app.isPackaged ? {} : ', b'')}); s.bad('switches of the tests', put={'files.js': b'process.env'})
        s.bad('another public key', put={'app/update.pub': open(s.keys + '/spare.pub', 'rb').read()}); s.bad('live address stands', put={'app/page.html': b'live-of-this-test'}); open(s.root + '/locales/de.pak', 'w').close(); s.bad('languages')
    def test_secret_keys(s):                                                   # in every way a key can get into a file
        j = lambda role: b'.'.join(base64.urlsafe_b64encode(json.dumps(x).encode()).rstrip(b'=') for x in ({'alg': 'HS256'}, {'role': role})) + b'.abc'
        for d in (b'-----BEGIN EC PRIVATE KEY-----\r\nMH', b'k="-----BEGIN PRIVATE KEY-----\\nMI"', b'sb_secret_x1', b'k="' + j('service_role') + b'"'): s.bad('secret key: files.js', put={'files.js': s.F['files.js'] + b'\n// ' + d})
        s.assertEqual(s.go(put={'files.js': s.F['files.js'] + b'\n// ' + j('anon')})[0], 0, 'the public key of the server may stand there')
    def test_page_for_tests(s): open(s.app + '/page.html', 'w').write('window.__ev=1'); s.bad('page for tests', kind='--live'); s.assertEqual(s.go()[0], 0)
if __name__ == '__main__': unittest.main(warnings='ignore')
