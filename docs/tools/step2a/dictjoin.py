# dictjoin.py FILE BRANCH : our file (HEAD) plus one new block with the rows of BRANCH whose English does not stand in ours; says which rows differ
import subprocess,sys
f,b=sys.argv[1:3]
g=lambda r:subprocess.run(['git','show',r+':'+f],capture_output=True,text=True,check=True).stdout
def rows(t):
    o={}
    for l in t.split('\n'):
        if '|' in l and not l.startswith('//'): o.setdefault(l.split('|')[0],l)
    return o
base=subprocess.run(['git','merge-base','HEAD',b],capture_output=True,text=True,check=True).stdout.strip()
H,B,M=g('HEAD'),g(b),g(base); h,o,m=rows(H),rows(B),rows(M)
new=[l for k,l in o.items() if k not in h and k not in m]
gone=[k for k in m if k not in o]; print(f,'new rows',len(new),'| taken away there:',len(gone),gone[:6])
for k,l in o.items():
    if k in h and h[k]!=l and (k not in m or m[k]!=l): print('  DIFFERENT\n   ours  ',h[k],'\n   theirs',l)
out=H.rstrip('\n')+'\n//@{web\n'+'\n'.join(new)+'\n//@}\n' if new else H
if not H.endswith('\n'): out=out.rstrip('\n')
open(f,'w',encoding='utf-8').write(out)
