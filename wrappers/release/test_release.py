#!/usr/bin/env python3
"""release.py: python3 wrappers/release/test_release.py      Keys are made for the test and thrown away."""
import base64, gzip, hashlib, json, os, re, shutil, stat, subprocess, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__)); TOOL = os.path.join(HERE, 'release.py')
LIVE = 'https://live-of-this-test.supabase.co'; TEST = 'https://stand-in.example.com'
def page(n=1, name='1.0.0', form=1, server=TEST, more=''):
    return ('<!doctype html>\n<html><head><meta charset="utf-8">\n<meta name="boq-page" content="%s|%s|%s">\n'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src %s blob: data:; base-uri \'none\'">\n'
            '</head><body>کوردی<script>var CFG={url:"%s"};%s</script></body></html>' % (n, name, form, server, server, more))

class T(unittest.TestCase):
    @classmethod
    def setUpClass(c):
        c.top = tempfile.mkdtemp(prefix='rel-'); c.keys = os.path.join(c.top, 'keys'); c.live = os.path.join(c.top, 'live.txt')
        open(c.live, 'w').write(LIVE + '\nsb_publishable_nothing\n'); c.run_(c, 'keys', c.keys)
    @classmethod
    def tearDownClass(c): shutil.rmtree(c.top)
    def run_(s, *a, pubs=None, env=None):
        e = dict(os.environ, BOQ_LIVE_FILE=s.live, BOQ_PUB_DIR=pubs or s.keys, **(env or {}))
        r = subprocess.run([sys.executable, TOOL, *a], capture_output=True, text=True, env=e); s.said = r.stdout + r.stderr; return r.returncode
    def setUp(s): s.d = tempfile.mkdtemp(dir=s.top); s.out = os.path.join(s.d, 'out')
    def file(s, name, text): f = os.path.join(s.d, name); open(f, 'w', encoding='utf8', newline='').write(text); return f
    def make(s, p, *a, n='7', name='1.0.4', key='update.pem', way=('--test', TEST), **k):
        f = p if os.path.isabs(p) else s.file('page.html', p)
        return s.run_('make', f, '--n', n, '--name', name, '--key', os.path.join(s.keys, key), '--out', s.out, *way, *a, **k)
    def bundle(s, name='1.0.4'): return json.load(open(os.path.join(s.out, 'TEST-BABY-BOQ-%s.version' % name), encoding='utf8'))
    def refused(s, code, word):
        s.assertNotEqual(code, 0, s.said); s.assertRegex(s.said, word); s.assertNotIn('Traceback', s.said)
        s.assertEqual(os.listdir(s.out) if os.path.isdir(s.out) else [], [], 'nothing is written after a refusal')

    def test_keys(s):
        s.assertEqual(sorted(os.listdir(s.keys)), ['app.pub', 'spare.pem', 'spare.pub', 'update.pem', 'update.pub'])
        s.assertEqual(stat.S_IMODE(os.stat(s.keys).st_mode), 0o700)
        for k in ('update', 'spare'): s.assertEqual(stat.S_IMODE(os.stat(os.path.join(s.keys, k + '.pem')).st_mode), 0o600)
        before = {f: open(os.path.join(s.keys, f)).read() for f in os.listdir(s.keys)}
        s.assertNotEqual(s.run_('keys', s.keys), 0); s.assertRegex(s.said, 'there already')
        s.assertEqual(before, {f: open(os.path.join(s.keys, f)).read() for f in os.listdir(s.keys)})
        s.assertNotIn('PRIVATE', before['app.pub'] + before['update.pub'] + before['spare.pub'])
        s.assertIn(before['update.pub'].strip(), before['app.pub']); s.assertIn(before['spare.pub'].strip(), before['app.pub'])
    def test_keys_one_there_already(s):
        d = os.path.join(s.d, 'k'); os.mkdir(d); open(os.path.join(d, 'spare.pub'), 'w').write('old')
        s.assertNotEqual(s.run_('keys', d), 0); s.assertEqual(os.listdir(d), ['spare.pub'])

    def test_version(s):
        old = page(6, '1.0.3', 2); s.assertEqual(s.make(old), 0, s.said); b = s.bundle(); s.assertEqual(b['v'], 1); s.assertEqual(len(b['items']), 1)
        i = b['items'][0]; m = json.loads(i['m']); d = base64.b64decode(i['data'])
        s.assertEqual(list(m), ['app', 'n', 'name', 'file', 'bytes', 'sha256', 'bridge', 'back', 'form'])
        s.assertEqual((m['app'], m['n'], m['name'], m['bridge'], m['back'], m['form']), ('boq', 7, '1.0.4', 1, False, 2))
        s.assertEqual((m['bytes'], m['sha256'], m['file']), (len(d), hashlib.sha256(d).hexdigest(), 'boq-7-%s.bin' % hashlib.sha256(d).hexdigest()[:8]))
        s.assertEqual(open(os.path.join(s.out, m['file']), 'rb').read(), d)
        new = gzip.decompress(d).decode('utf8'); s.assertIn('content="7|1.0.4|2"', new)
        s.assertEqual(new.replace('7|1.0.4|2', '6|1.0.3|2'), old, 'nothing else of the page changes')
        # the signature, looked at with openssl alone
        a, z = os.path.join(s.d, 'm'), os.path.join(s.d, 's'); open(a, 'wb').write(i['m'].encode('utf8')); open(z, 'wb').write(base64.b64decode(i['s']))
        ok = lambda k: subprocess.run(['openssl', 'dgst', '-sha256', '-verify', os.path.join(s.keys, k), '-signature', z, a], capture_output=True).returncode == 0
        s.assertTrue(ok('update.pub')); s.assertFalse(ok('spare.pub')); open(a, 'ab').write(b' '); s.assertFalse(ok('update.pub'))
    def test_same_page_same_file(s):
        s.make(page()); a = [f for f in os.listdir(s.out) if f.endswith('.bin')]; s.out += '2'; s.make(page()); s.assertEqual(a, [f for f in os.listdir(s.out) if f.endswith('.bin')])
    def test_back(s):
        last = page(6, '1.0.3', 1, more='var old=1'); s.assertEqual(s.make(page(6, '1.0.3', 2), '--back', s.file('last.html', last)), 0, s.said)
        i, k = s.bundle()['items']; m, q = json.loads(i['m']), json.loads(k['m'])
        s.assertEqual((m['n'], m['back'], q['n'], q['name'], q['back'], q['form']), (7, False, 8, '1.0.3', True, 1))
        s.assertEqual(gzip.decompress(base64.b64decode(k['data'])).decode('utf8'), last.replace('6|1.0.3|1', '8|1.0.3|1'))
        s.assertEqual(len(os.listdir(s.out)), 3)
    def test_never_over_an_old_file(s):
        s.make(page()); was = s.bundle(); s.assertNotEqual(s.make(page(more='var x=2')), 0); s.assertRegex(s.said, 'there already'); s.assertEqual(s.bundle(), was); s.assertEqual(len(os.listdir(s.out)), 2)

    def test_wrong_pages(s):
        for p, word in [('<html></html>', 'boq-page'), (page() + '<meta name="boq-page" content="1|1.0.0|1">', 'boq-page'), (page(name='new'), 'boq-page'),
                        (page(more='//# sourceMappingURL=x.map'), 'source'), (page(more='-----BEGIN PRIVATE KEY-----'), 'private key'), (page(more='-----BEGIN EC PRIVATE KEY-----'), 'private key'),
                        (page(more='var k="sb_secret_abc123"'), 'secret'), (page(server='https://other.example.com'), 'other.example.com'),
                        (page(more='x="https://another-one.supabase.co"'), 'another-one'), (page() + 'x' * 20_000_001, 'long')]:
            with s.subTest(word=word, p=p[-60:]): s.refused(s.make(p), word)
    def test_service_key(s):
        j = '.'.join(base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=') for x in ({'alg': 'HS256', 'typ': 'JWT'}, {'iss': 'supabase', 'role': 'service_role'})) + '.abcdefghijk'
        s.refused(s.make(page(more='var k="%s"' % j)), 'secret')
    def test_wrong_words(s):
        for n in ('0', '-1', 'x', '2147483647'): s.refused(s.make(page(), n=n), '--n')
        for w in ('1.0', '1.0.4b', '../1.0.4', ''): s.refused(s.make(page(), name=w), 'name|--name')
        s.refused(s.make(page(9)), 'number'); s.refused(s.make(page(), '--back', s.file('l.html', page(7))), 'number')
        s.refused(s.make(page(), way=()), 'live'); s.refused(s.make(page(), way=('--live', '--test', TEST)), 'not allowed')
        s.refused(s.make(page(), key='update.pub'), 'openssl|key')

    def test_live_only_with_live(s):
        s.refused(s.make(page(server=LIVE)), 'live'); s.refused(s.make(page(server=LIVE), way=('--test', LIVE)), 'live')
        s.refused(s.make(page(more='/* live-of-this-test */')), 'live'); s.refused(s.make(page(), way=('--live',)), 'address')
        s.refused(s.make(page(server=LIVE, more='window.__ev=t=>eval(t)'), way=('--live',)), 'test')
        s.refused(s.make(page(server=LIVE), '--back', s.file('l.html', page()), way=('--live',)), 'address')
        s.assertEqual(s.make(page(server=LIVE), way=('--live',)), 0, s.said); s.assertIn('BABY-BOQ-1.0.4.version', os.listdir(s.out))
    def test_a_test_says_so_in_its_name(s):
        s.make(page()); s.assertEqual([f for f in os.listdir(s.out) if f.endswith('.version')], ['TEST-BABY-BOQ-1.0.4.version'])
    def test_the_way_back_is_named(s):
        # files.sh stops before anything is made, and says what is missing
        def files(*a): r = subprocess.run(['bash', os.path.join(HERE, 'files.sh'), s.keys, s.out, '--test', TEST, '--anon', 'k', *a], capture_output=True, text=True, timeout=60, env=dict(os.environ, BOQ_LIVE_FILE=s.live)); s.said = r.stdout + r.stderr; return r.returncode
        old = s.file('old.html', page(1)); s.refused(files('next', '9.0.1'), 'way back.*page\\.html.*same'); s.refused(files('next', '9.0.1', 'same', old), 'not both'); s.refused(files(old), 'next'); s.refused(files('same'), 'next')
        s.refused(files('next', '9.0.1', os.path.join(s.d, 'none.html')), 'no file'); s.refused(files('next', '9.0.1', os.path.join(s.d, 'no', 'none.html')), 'no file')
        s.refused(files('next', '9.0.1', s.file('high.html', page(9000))), 'number'); s.refused(files('next', '9.0.1', s.file('x.html', '<html></html>')), 'boq-page'); s.refused(files('next', '9.0.1', s.file('o.html', page(server='https://other.example.com'))), 'another address')
        s.refused(files('next', '9.0', old), '1\\.0\\.1'); s.assertFalse(os.path.exists(s.out))
    def test_live_only_with_our_keys(s):
        s.assertEqual(s.make(page(server=LIVE), way=('--live',), key='spare.pem'), 0, s.said); s.assertRegex(s.said, 'SPARE'); shutil.rmtree(s.out)
        other = os.path.join(s.d, 'other'); s.run_('keys', other)
        s.refused(s.make(page(server=LIVE), way=('--live',), pubs=other), 'no program would take')
    def test_keys_not_filled_in(s):
        s.refused(s.make(page(server=LIVE), way=('--live',), pubs=s.d), 'not filled in')
        open(os.path.join(s.d, 'app.pub'), 'w').write('NOT FILLED IN YET.\n'); s.refused(s.make(page(server=LIVE), way=('--live',), pubs=s.d), 'not filled in')
    def test_pubs(s):
        o = os.path.join(s.d, 'assets'); s.assertEqual(s.run_('pubs', o), 0, s.said)
        for k in ('update.pub', 'spare.pub'): s.assertEqual(open(os.path.join(o, k)).read().strip(), open(os.path.join(s.keys, k)).read().strip())
        a = open(os.path.join(s.keys, 'app.pub')).read(); p = os.path.join(s.d, 'p'); os.mkdir(p); B = re.findall(r'-----BEGIN.*?END PUBLIC KEY-----', a, re.S)
        for text, word in [('update\n%s\nspare\n%s\n' % (B[0], B[0]), 'same'), ('update\n%s\n' % B[0], 'not filled in'), (a + open(os.path.join(s.keys, 'spare.pem')).read(), 'PRIVATE'), (a.replace(B[1][30:50], 'A' * 20), 'key')]:
            open(os.path.join(p, 'app.pub'), 'w').write(text); s.assertNotEqual(s.run_('pubs', os.path.join(s.d, 'q'), pubs=p), 0, text); s.assertRegex(s.said, word); s.assertFalse(os.path.exists(os.path.join(s.d, 'q', 'update.pub')))
    def test_with_CRLF(s):
        # a file that went through a Windows editor
        p = os.path.join(s.d, 'p'); os.mkdir(p); open(os.path.join(p, 'app.pub'), 'wb').write(open(os.path.join(s.keys, 'app.pub'), 'rb').read().replace(b'\n', b'\r\n'))
        s.assertEqual(s.run_('pubs', os.path.join(s.d, 'q'), pubs=p), 0, s.said)

if __name__ == '__main__': unittest.main(warnings='ignore')
