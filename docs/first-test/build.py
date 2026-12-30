#!/usr/bin/env python3
# build.py [FOLDER of the rehearsal's pictures]  -> out/index.html and out/pics/*.webp. Button names come from the app's own word list; a name that the app does not have stops it.
import os, re, sys, html, shutil
from PIL import Image, ImageDraw, ImageFont
D = os.path.dirname(os.path.abspath(__file__)); S = os.environ.get('S') or os.path.realpath(D + '/../..'); PICS = sys.argv[1] if len(sys.argv) > 1 else S + '/step2a/rel/ten'
W = {}
for l in open(S + '/wt/7c/boq/dict.txt', encoding='utf8'):
    a = l.rstrip('\n').split('|')
    if len(a) == 3: W[a[0]] = a[2]
W['Fill typical living / reception items'] = W['Fill typical {0} items'].replace('{0}', W['Living / Reception'])
# name: (file, box on a page of 1280 x 860 (phone: whole), widest, text for those who cannot see it, places to cover)
P = {
 'ckb': ('02 Kurdish', (0, 0, 1280, 620), 1100, 'The first page of the app in Kurdish'),
 'wait': ('05 waiting', (826, 60, 1270, 520), 700, 'Your account is waiting for approval, with a box for the invitation word and the button Check again'),
 'lock': ('08 lock for the page of the owner', (408, 14, 876, 846), 640, 'The window Lock for your page: scan the square code, type six digits', [(462, 236, 650, 428), (440, 508, 850, 536)]),
 'word': ('10 the word', (278, 203, 1002, 656), 900, 'The owner\'s page with the invitation word and the button Send on WhatsApp'),
 'new': ('12 new project, a single room', (278, 83, 1002, 700), 900, 'The window New project: a single room with name, length and width'),
 'prices': ('19 prices for this project', (270, 14, 993, 846), 900, 'The window Prices for this project: material and labour for every item'),
 'phone': ('20 phone, the same project', None, 640, 'The project on a phone'),
 'tender': ('25 tender, a question', (398, 298, 866, 562), 760, 'The window Tender document: what the client sees, final price only'),
 'off': ('27 one change waits', (0, 0, 1280, 330), 1200, 'The project without internet: a yellow sign says Offline, 1 waiting'),
 'mine': ('30 only for me', (277, 150, 1004, 710), 900, 'The owner\'s page: version 1.0.1 is set for you alone'),
 'ready': ('31 new version ready', (0, 0, 1280, 250), 1200, 'The line: There is a new version: 1.0.1, with the button Restart'),
}
O = D + '/out'; shutil.rmtree(O, ignore_errors=True); os.makedirs(O + '/pics'); size = {}
for k, (f, box, w, *_r) in P.items():
    im = Image.open(f'{PICS}/{f}.png').convert('RGB'); z = im.width / (390 if box is None else 1280)
    if len(_r) > 1:
        d = ImageDraw.Draw(im)
        for i, b in enumerate(_r[1]):
            b = [round(v * z) for v in b]; d.rectangle(b, fill='#e6ebf5', outline='#0b1f4b', width=max(1, round(z)))
            if i == 0:
                t = 'your own\nsquare code'; F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', round(17 * z)); x = d.multiline_textbbox((0, 0), t, font=F, align='center')
                d.multiline_text(((b[0] + b[2] - x[2]) / 2, (b[1] + b[3] - x[3]) / 2), t, font=F, fill='#0b1f4b', align='center')
    if box: im = im.crop([round(v * z) for v in box])
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(f'{O}/pics/{k}.webp', quality=82, method=6); size[k] = im.size
t = open(D + '/page.html', encoding='utf8').read(); bad = []
def name(m):
    e = m.group(1)
    if e not in W: bad.append(e); return e
    return f'<span class="n" lang="en" dir="ltr" data-e="{html.escape(e, True)}" data-k="{html.escape(W[e], True)}">{html.escape(e)}</span>'
t = re.sub(r'\[\[([^\]]+)\]\]', name, t)
t = re.sub(r'\{\{img:(\w+)\}\}', lambda m: f'<img src="pics/{m.group(1)}.webp" width="{size[m.group(1)][0]}" height="{size[m.group(1)][1]}" alt="{html.escape(P[m.group(1)][3], True)}">', t)
t = t.replace('{{res}}', '<div class="res"><button type="button" data-v="ok" aria-pressed="false">It works</button><button type="button" data-v="bad" aria-pressed="false">Not right</button></div><textarea hidden placeholder="What happened? One sentence is enough." aria-label="What happened"></textarea>')
if bad or re.search(r'\{\{|\[\[', t): sys.exit(f'not in the word list of the app: {bad} {re.findall(r"[{][{].{0,30}", t)}')
open(O + '/index.html', 'w', encoding='utf8').write(t); print(len(t), 'signs;', sum(os.path.getsize(f'{O}/pics/{x}') for x in os.listdir(O + '/pics')) // 1024, 'KB of pictures;', size)
