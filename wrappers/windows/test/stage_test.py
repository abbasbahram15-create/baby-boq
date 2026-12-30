#!/usr/bin/env python3
"""stage.py: what goes into the program.   python3 test/stage_test.py     Keys are made for the test and thrown away."""
import json, os, shutil, subprocess, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__)); TOOL = os.path.join(HERE, '..', 'stage.py'); REL = os.path.join(HERE, '..', '..', 'release', 'release.py')
LIVE = 'https://live-of-this-test.supabase.co'; TEST = 'https://stand-in.example.com'
def page(server=TEST, more='', n=1): return '<!doctype html><html><head><meta charset="utf-8">\n<meta name="boq-page" content="%d|1.0.%d|1">\n<meta http-equiv="Content-Security-Policy" content="connect-src %s blob:">\n<link rel="stylesheet" href="/lib/fonts.css"></head><body><script>var U="%s",K="sb_publishable_test",X="/lib/xlsx-0.20.3.js";%s</script></body></html>' % (n, n, server, server, more)
class T(unittest.TestCase):
    @classmethod
    def setUpClass(c):
        c.top = tempfile.mkdtemp(prefix='stage-'); c.keys = c.top + '/keys'; c.live = c.top + '/live.txt'; open(c.live, 'w').write(LIVE + '\nsb_publishable_live\n'); subprocess.run([sys.executable, REL, 'keys', c.keys], check=True, capture_output=True)
        c.lib = c.top + '/lib'; os.makedirs(c.lib + '/fonts')
        for f, t in {'xlsx-0.20.3.js': 'x', 'unused.js': 'u', 'get.py': 'p', 'fonts.css': '@font-face{src:url(/lib/fonts/a.woff2)}', 'fonts/a.woff2': 'f'}.items(): open(os.path.join(c.lib, f), 'w').write(t)
    @classmethod
    def tearDownClass(c): shutil.rmtree(c.top)
    def setUp(s): s.d = tempfile.mkdtemp(dir=s.top); s.out = s.d + '/app'
    def go(s, p, *a, lib=None, pubs=None):
        f = s.d + '/p.html'; open(f, 'w', encoding='utf8').write(p); a = a or ('--test', TEST, '--anon', 'sb_publishable_test')
        r = subprocess.run([sys.executable, TOOL, f, lib or s.lib, s.out, *a], capture_output=True, text=True, env=dict(os.environ, BOQ_LIVE_FILE=s.live, BOQ_PUB_DIR=pubs or s.keys)); s.said = r.stdout + r.stderr; return r.returncode
    def no(s, code, word): s.assertNotEqual(code, 0, s.said); s.assertRegex(s.said, word); s.assertNotIn('Traceback', s.said); s.assertFalse(os.path.exists(s.out + '/page.html'))
    def files(s): return sorted(os.path.relpath(os.path.join(d, f), s.out) for d, _, F in os.walk(s.out) for f in F)
    def test_good(s):
        p = page(n=4); s.assertEqual(s.go(p), 0, s.said); s.assertEqual(s.files(), ['lib/fonts.css', 'lib/fonts/a.woff2', 'lib/unused.js', 'lib/xlsx-0.20.3.js', 'page.html', 'page.json', 'spare.pub', 'update.pub'])
        s.assertEqual(json.load(open(s.out + '/page.json')), {'n': 4, 'name': '1.0.4', 'form': 1, 'server': TEST, 'key': 'sb_publishable_test'}); s.assertEqual(open(s.out + '/page.html').read(), p)
        for k in ('update.pub', 'spare.pub'): s.assertEqual(open(s.out + '/' + k).read().strip(), open(s.keys + '/' + k).read().strip())
    def test_live(s):
        s.no(s.go(page(LIVE)), 'live'); s.no(s.go(page(), '--live'), 'address'); s.no(s.go(page(LIVE), '--test', LIVE, '--anon', 'x'), 'live')
        s.assertEqual(s.go(page(LIVE, 'K="sb_publishable_live"'), '--live'), 0, s.said); s.assertEqual(json.load(open(s.out + '/page.json'))['key'], 'sb_publishable_live')
    def test_not_in_live(s): s.no(s.go(page(LIVE, 'window.__ev=1'), '--live'), 'test')
    def test_missing(s):
        s.no(s.go(page(more='Y="/lib/not-there.js"')), 'not-there'); l = s.d + '/lib'; shutil.copytree(s.lib, l); os.remove(l + '/fonts/a.woff2'); s.no(s.go(page(), lib=l), 'a.woff2')
        s.no(s.go(page(), pubs=s.d), 'not filled in'); s.no(s.go(page(), '--test', TEST), 'anon'); s.no(s.go(page(), '--test', TEST, '--anon', 'sb_secret_123'), 'secret')
    def test_old_things_go(s):
        s.go(page()); open(s.out + '/lib/old.js', 'w').write('x'); s.assertEqual(s.go(page()), 0, s.said); s.assertNotIn('lib/old.js', s.files())
        shutil.rmtree(s.out); os.mkdir(s.out); open(s.out + '/mine.txt', 'w').write('x'); s.no(s.go(page()), 'mine|not one of ours'); s.assertEqual(os.listdir(s.out), ['mine.txt'])
if __name__ == '__main__': unittest.main(warnings='ignore')
