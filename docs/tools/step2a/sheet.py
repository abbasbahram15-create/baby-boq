# contact sheet: python3 sheet.py OUT.png COLUMNS WIDTH file…
from PIL import Image, ImageDraw
import sys,os
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); F=sys.argv[4:]; T=[]
for f in F:
    i=Image.open(f).convert('RGB'); h=int(i.height*w/i.width); i=i.resize((w,min(h,99999)),Image.LANCZOS); H=int(w*2.17) if i.height>i.width else i.height; i=i.crop((0,0,w,min(i.height,H))); T.append((os.path.basename(f)[:-4],i))
R=[T[k:k+c] for k in range(0,len(T),c)]; hs=[max(i.height for _,i in r)+16 for r in R]; S=Image.new('RGB',(c*(w+8),sum(hs)),(120,120,120)); d=ImageDraw.Draw(S); y=0
for r,h in zip(R,hs):
    for k,(n,i) in enumerate(r): S.paste(i,(k*(w+8),y+14)); d.text((k*(w+8)+2,y+1),n[-int(w/6.2):],fill=(255,255,255))
    y+=h
S.save(o); print(o,S.size)
