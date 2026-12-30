# The online edition is the page inside two programs (wrappers/windows, wrappers/android). Last steps of "build.py boq-web":
#   · libraries and fonts come from the program itself: /lib/... (the files lie in boq/lib)
#   · the server's address and its public key are filled in: web_live.txt, or BOQ_URL and BOQ_KEY for a test page
#   · the public half of the key that locks the copies of all accounts is filled in: wrappers/keys/copy.pub.pem, or the file that BOQ_COPYKEY names
#   · the two public keys that sign new versions are filled in, for the page of the owner: wrappers/keys/app.pub, where the two programs take them from too, or the folder that BOQ_PUB_DIR names. A page for a test without that folder has none
#   · the page gets its number, its name for people and the form of its records: web_version.txt "n|name|form", and in its second line the day it was made (YYYY-MM-DD).
#     They stand in a line of their own in the head, outside every script, so that the same page can be given out once more under a higher number.
import datetime, os, re, sys
from urllib.parse import urlsplit
HERE = os.path.dirname(os.path.abspath(__file__))
LIBS = {'https://cdn.jsdelivr.net/npm/@e965/xlsx@0.20.3/dist/xlsx.full.min.js': 'xlsx-0.20.3.js',
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/pdf.worker.min.mjs': 'pdf-4.10.38.worker.mjs',
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/pdf.min.mjs': 'pdf-4.10.38.mjs',
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js': 'pdf-old.worker.js',
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js': 'pdf-old.js',
        'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js': 'three-r128.js'}
def _lines(f): return [x.strip() for x in open(os.path.join(HERE, f), encoding='utf8').read().split('\n') if x.strip()]
def server():
    u, k = os.environ.get('BOQ_URL'), os.environ.get('BOQ_KEY')
    if bool(u) != bool(k): sys.exit('inside: BOQ_URL and BOQ_KEY go together')
    if not u: u, k = _lines('web_live.txt')[:2]
    if not re.fullmatch(r'https?://[A-Za-z0-9.:-]+', u) or not re.fullmatch(r'[A-Za-z0-9._-]+', k): sys.exit('inside: address or key looks wrong')
    return u, k
# the WhatsApp number of the owner, for the screens before any answer of the server (later the number comes with every answer): BOQ_WA, or the third line of web_live.txt; may be missing
def phone():
    w = os.environ.get('BOQ_WA')
    if w is None: w = '' if os.environ.get('BOQ_URL') else (_lines('web_live.txt')+['','',''])[2]
    if w and not re.fullmatch(r'[1-9]\d{8,14}', w): sys.exit('inside: the WhatsApp number must be digits with the country code')
    return w
def version():
    v = os.environ.get('BOQ_VERSION') or _lines('web_version.txt')[0]          # BOQ_VERSION: the same page under another number, for the tests
    if not re.fullmatch(r'\d+\|\d+\.\d+\.\d+\|\d+', v): sys.exit('inside: web_version.txt must read number|name|form')
    return v
def day():
    d = (_lines('web_version.txt')+[''])[1]
    try: datetime.date.fromisoformat(d)
    except ValueError: sys.exit('inside: the second line of web_version.txt must be the day of this version, YYYY-MM-DD')
    return d
# the public half of the key that locks the copies of all accounts (made by wrappers/release/vault.py), as one line of text. BOQ_COPYKEY names another file.
# The one in the repository may be a test key whose other half nobody has: what it locks is lost for good. So it goes only into a page for a test server on this computer, never into one for people.
def copy_key(u):
    f = os.environ.get('BOQ_COPYKEY') or os.path.normpath(os.path.join(HERE, '..', 'wrappers', 'keys', 'copy.pub.pem'))
    try: t = open(f, encoding='utf8').read()
    except OSError: sys.exit('inside: the public half of the copy key is missing: ' + f)
    m = re.search(r'-----BEGIN PUBLIC KEY-----\s([A-Za-z0-9+/=\s]+)-----END PUBLIC KEY-----', t)
    if not m or 'PRIVATE' in t: sys.exit('inside: this is not the public half of the copy key: ' + f)
    w = urlsplit(u).hostname or ''
    if 'TEST KEY' in t and w not in ('127.0.0.1', 'localhost', '10.0.2.2') and not w.endswith('.test'):
        sys.exit('inside: %s IS STILL THE TEST KEY. Nobody could ever open a copy that this page makes, so the page is not built.\n  Make the real key once:  python3 wrappers/release/vault.py key DIR\n  Then DIR/copy.pub.pem goes to wrappers/keys/copy.pub.pem (or name it in BOQ_COPYKEY), and the key file goes to the owner alone.' % f)
    return re.sub(r'\s', '', m[1])
def update_keys():
    d = os.environ.get('BOQ_PUB_DIR')
    if not d and os.environ.get('BOQ_URL'): return ''
    f = os.path.join(d or os.path.join(HERE, '..', 'wrappers', 'keys'), 'app.pub')
    try: t = open(f, encoding='utf8').read()
    except OSError: sys.exit('inside: the public keys that sign new versions are missing: ' + f)
    if 'PRIVATE' in t: sys.exit('inside: a PRIVATE key stands in ' + f)
    k = [re.sub(r'\s', '', x) for x in re.findall(r'-----BEGIN PUBLIC KEY-----([A-Za-z0-9+/=\s]+)-----END PUBLIC KEY-----', t)]
    if len(k) != 2 or any(not re.fullmatch(r'MFkw[A-Za-z0-9+/]{118}==', x) for x in k): sys.exit('inside: two public keys (update and spare) are needed in ' + f)
    return ','.join(k)
def once(s, a, b):
    if s.count(a) != 1: sys.exit('inside: expected once, found %d times: %s' % (s.count(a), a[:70]))
    return s.replace(a, b)
def apply(s):
    for url, name in LIBS.items():
        if url not in s: sys.exit('inside: the page no longer asks for ' + url)
        s = s.replace(url, '/lib/' + name)
    s = re.sub(r'<link rel="preconnect" href="https://fonts\.[^>]*>\n', '', s)
    s, n = re.subn(r'(<link rel="stylesheet" id="fontCss" media="print" href=")https://fonts\.googleapis\.com/[^"]*"', r'\1/lib/fonts.css"', s)
    if n != 1: sys.exit('inside: the font sheet was not found')
    u, k = server()
    s = once(once(once(s, '%%BOQ_URL%%', u), '%%BOQ_KEY%%', k), '%%BOQ_WA%%', phone())
    s = once(once(s, '%%COPY_KEY%%', copy_key(u)), '%%BOQ_PUBS%%', update_keys())
    return once(s, '<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="boq-page" content="%s">\n<meta name="boq-day" content="%s">' % (version(), day()))
