#!/usr/bin/env python3
"""What goes into the program: app/ with the page, its number, the libraries and the two public keys.
© 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.

  stage.py PAGE.html LIBS OUT (--live | --test ADDRESS --anon KEY)

LIBS = boq/lib of the source. The page is looked at with the same eyes as in wrappers/release/release.py; the public keys come from wrappers/keys/app.pub."""
import argparse, json, os, re, shutil, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'release')); sys.dont_write_bytecode = True
import release as R
OURS = {'page.html', 'page.json', 'update.pub', 'spare.pub', 'lib'}
def stage(page, libs, out, address, anon, is_live):
    if is_live: address = R.live(); anon = open(R.LIVE_FILE, encoding='utf8').read().split('\n')[1].strip()
    elif R.live().split('//')[1].split('.')[0] in address: raise R.No('this is the live address: only with --live')
    if not anon or not re.fullmatch(r'[A-Za-z0-9._-]+', anon): raise R.No('--anon: the publishable key of the server is needed')
    if R.secret('"%s"' % anon) or anon.startswith('sb_secret'): raise R.No('--anon: this is a secret key')
    t, n, name, form = R.look(page, address, is_live); keys = R.pubs()
    want = set(re.findall(r'/lib/((?:fonts/)?[\w@-][\w.@-]*\.(?:js|mjs|css|woff2))', t))
    for c in [x for x in want if x.endswith('.css')]:
        f = os.path.join(libs, c); want |= set(re.findall(r'/lib/((?:fonts/)?[\w@-][\w.@-]*\.woff2)', open(f, encoding='utf8').read())) if os.path.isfile(f) else set()
        if os.path.isfile(f): want |= {os.path.normpath(os.path.join(os.path.dirname(c), x)) for x in re.findall(r'url\(["\']?(?!/|data:|https?:)([^)"\']+\.woff2)', open(f, encoding='utf8').read())}
    lost = sorted(x for x in want if not os.path.isfile(os.path.join(libs, x)))
    if lost: raise R.No('the page asks for files that are not in %s: %s' % (libs, ', '.join(lost)))
    if os.path.isdir(out) and set(os.listdir(out)) - OURS: raise R.No('%s is not one of ours: %s' % (out, ', '.join(sorted(set(os.listdir(out)) - OURS))))
    shutil.rmtree(out, ignore_errors=True); os.makedirs(os.path.join(out, 'lib', 'fonts'))
    for d in ('', 'fonts'):
        for f in sorted(os.listdir(os.path.join(libs, d))):
            if re.fullmatch(r'[\w@-][\w.@-]*\.(js|mjs|css|woff2)', f): shutil.copyfile(os.path.join(libs, d, f), os.path.join(out, 'lib', d, f))
    for k, p in keys.items(): open(os.path.join(out, k + '.pub'), 'w', newline='').write(p)
    shutil.copyfile(page, os.path.join(out, 'page.html'))
    json.dump({'n': n, 'name': name, 'form': form, 'server': address, 'key': anon}, open(os.path.join(out, 'page.json'), 'w'))
    print('app: page %d (%s) for %s' % (n, name, 'EVERYBODY' if is_live else address))
if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for a in ('page', 'libs', 'out'): p.add_argument(a)
    p.add_argument('--anon'); g = p.add_mutually_exclusive_group(required=True); g.add_argument('--live', action='store_true'); g.add_argument('--test', metavar='ADDRESS'); a = p.parse_args()
    try: stage(a.page, a.libs, a.out, a.test, a.anon, a.live)
    except (R.No, OSError) as e: sys.exit('stage.py: %s' % e)
