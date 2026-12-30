#!/usr/bin/env python3
"""The key of the locked copies of all accounts, and opening such a copy without the app.
© 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.

  vault.py key DIR                   makes "B.A.B.Y copy key.txt" (private, for the owner alone) and copy.pub.pem, never over an existing file
  vault.py list COPY KEYFILE         who and what is in the copy
  vault.py open COPY KEYFILE DIR     writes everything into a new folder, readable: list.json and one file for each project

copy.pub.pem goes to wrappers/keys/copy.pub.pem: with it the page of the owner locks the copies. The key file is given to the owner and stays nowhere else:
without it no copy can be opened, by nobody. What the file is made of stands in boq/web_vault.js.
A copy that was cut off is opened as far as it goes. Needs the Python package "cryptography"."""
import argparse, base64, gzip, hashlib, json, os, re, sys
KEYFILE = 'B.A.B.Y copy key.txt'
NOTE = """B.A.B.Y BOQ: the key for the copies of all accounts.
Keep this file in two safe places, for example on a USB stick and on paper, and not on the PC where the copies lie.
Whoever has this file and a copy can read everything in it. If this file is lost, no copy can be opened any more.

"""

class No(Exception): pass

def lib():
    try:
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import padding, rsa
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except ImportError: raise No('the Python package "cryptography" is missing: pip install cryptography')
    return hashes, serialization, padding, rsa, AESGCM

def put(path, data, mode=0o644):
    """a new file, never over an old one"""
    try: h = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, mode)
    except FileExistsError: raise No('there already: ' + path)
    with os.fdopen(h, 'wb') as f: f.write(data)

def key(d):
    hashes, ser, padding, rsa, AESGCM = lib(); mine, pub = os.path.join(d, KEYFILE), os.path.join(d, 'copy.pub.pem')
    for f in (mine, pub):
        if os.path.lexists(f): raise No('there already, nothing was made: ' + f)
    os.makedirs(d, mode=0o700, exist_ok=True); k = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    put(mine, NOTE.encode('utf8') + k.private_bytes(ser.Encoding.PEM, ser.PrivateFormat.PKCS8, ser.NoEncryption()), 0o600)
    put(pub, k.public_key().public_bytes(ser.Encoding.PEM, ser.PublicFormat.SubjectPublicKeyInfo)); print('made: %s, %s' % (mine, pub))

def text(path):
    # an editor of Windows may have saved the key file with two bytes for each sign; its first two bytes say so
    with open(path, 'rb') as f: b = f.read()
    return b.decode('utf-16' if b[:2] in (b'\xff\xfe', b'\xfe\xff') else 'utf8')

def unlock(copy, keyfile):
    """-> (head, list or None, {(company, project): piece}, damaged lines)"""
    hashes, ser, padding, rsa, AESGCM = lib(); L = text(copy).split('\n'); m = re.search(r'-----BEGIN PRIVATE KEY-----[\s\S]+?-----END PRIVATE KEY-----', text(keyfile))
    try: head = json.loads(L[0]); assert head['app'] == 'boq' and head['v'] == 1
    except (ValueError, KeyError, TypeError, AssertionError): raise No('this is not a copy of all accounts: ' + copy)
    if not m: raise No('this is not the key file: ' + keyfile)
    try: k = ser.load_pem_private_key(m[0].encode(), None)
    except ValueError: raise No('this is not the key file: ' + keyfile)
    if hashlib.sha256(k.public_key().public_bytes(ser.Encoding.DER, ser.PublicFormat.SubjectPublicKeyInfo)).hexdigest() != head['key']: raise No('this key does not belong to this copy')
    oaep = padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None); listed, pieces, bad = None, {}, 0
    for l in L[1:]:
        if not l: continue
        try:
            x = json.loads(l); guard = json.dumps([x['t'], x['sig'], x['id']], separators=(',', ':'), ensure_ascii=False).encode('utf8')
            o = json.loads(gzip.decompress(AESGCM(k.decrypt(base64.b64decode(x['k']), oaep)).decrypt(base64.b64decode(x['i']), base64.b64decode(x['d']), guard)))
        except Exception: bad += 1; continue
        if x['t'] == 'list': listed = o
        else: pieces[o['company'], o['project']] = o
    return head, listed, pieces, bad

def name_of(o):
    r = next((r for r in o['rows'] if r[0] == 'p/' + o['project']), None) if o['project'] else None
    return (r[1].get('name') or o['project']) if r else o['project'] or 'Prices and templates'

def show(copy, keyfile, out=None):
    head, listed, P, bad = unlock(copy, keyfile); print('copy of %s, %d pieces, %d records' % (head['at'], len(P), sum(len(o['rows']) for o in P.values())))
    who = {a['home']: a for a in listed['accounts']} if listed else {}
    if out:
        try: os.makedirs(out, mode=0o700)
        except FileExistsError: raise No('there already: ' + out)
        if listed: listed.pop('secret', None); put(os.path.join(out, 'list.json'), json.dumps(listed, ensure_ascii=False, indent=1).encode('utf8'), 0o600)
    for n, ((company, project), o) in enumerate(sorted(P.items(), key=lambda x: (who.get(x[0][0], {}).get('name') or '', name_of(x[1]))), 1):
        a = who.get(company, {}); print('  %s <%s>: %s, %d records' % (a.get('name', '?'), a.get('email', company), name_of(o), len(o['rows'])))
        if out: put(os.path.join(out, '%03d %s.json' % (n, re.sub(r'[^\w -]', '_', a.get('name', '') + ' - ' + name_of(o))[:80])), json.dumps(o, ensure_ascii=False).encode('utf8'), 0o600)
    missing = len(listed['pieces']) - len(P) if listed else 0
    if not listed or bad or missing: raise No('NOT COMPLETE: ' + ', '.join(x for x in ('the end of the file is missing' if not listed else '', '%d damaged lines' % bad if bad else '', '%d pieces are missing' % missing if missing > 0 else '') if x))

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sub = p.add_subparsers(dest='do', required=True)
    sub.add_parser('key').add_argument('dir')
    for n in ('list', 'open'):
        k = sub.add_parser(n); k.add_argument('copy'); k.add_argument('keyfile')
        if n == 'open': k.add_argument('dir')
    a = p.parse_args()
    try: key(a.dir) if a.do == 'key' else show(a.copy, a.keyfile, a.dir if a.do == 'open' else None)
    except (No, OSError, UnicodeError) as e: sys.exit('refused: ' + str(e))

if __name__ == '__main__': main()
