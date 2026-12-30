# dictneed.py COPY : English texts of the online edition that have no line in dict.txt / dict_tr.txt; with -f looks for the translations in the stored history
import sys,re,os,pickle,subprocess
S='/tmp/claude-0/s/366196202297/scratchpad/s/wt/'; C=S+sys.argv[1]+'/boq/'
def keys(f): return {l.split('|')[0] for l in open(C+f,encoding='utf-8').read().split('\n') if '|' in l and not l.startswith('//@')}
A=keys('dict.txt'); R=keys('dict_tr.txt')
L=set(); src={}
def lits(t):
    out=[]
    for m in re.finditer(r'"((?:[^"\\\n]|\\.)*)"',t):
        x=m.group(1)
        try: x=bytes(x,'utf-8').decode('unicode_escape').encode('latin-1','ignore').decode('utf-8') if '\\' in x else x
        except Exception: pass
        out.append(x)
    return out
for f in sorted(os.listdir(C)):
    if not f.endswith('.js') or f in('i18n.built.js','web_terms.js'): continue
    t=open(C+f,encoding='utf-8').read()
    if f.startswith('web_') : parts=[t]
    else:
        parts=re.findall(r'/\*w:(.*?):w\*/',t)+re.findall(r'^//@\{web\n(.*?)^//@\}',t,flags=re.S|re.M)+re.findall(r'^/\*@\{web\n(.*?)^//@\}\*/',t,flags=re.S|re.M)
    for x in parts:
        x=re.sub(r'(?m)(^|\s)//.*$','',x); x=re.sub(r'/\*.*?\*/','',x,flags=re.S)
        for s in lits(x):
            y=re.sub(r'<[^>]*>','\n',s)
            for z in y.split('\n'):
                z=z.strip()
                if len(z)>3 and re.search(r'[A-Za-z]{3,} [A-Za-z]|^[A-Z][a-z]+[.…:]?$|^[A-Z][a-z]+ ',z) and not re.search(r"[{}=;]\s*[a-z-]*:|px|var\(|class=|data-|=>|^\w+\(|\)\.",z): L.add(z); src.setdefault(z,f)
miss=[x for x in sorted(L) if x not in A]; mt=[x for x in sorted(L) if x not in R and x in A]
if __name__=='__main__':
    print(len(L),'texts,',len(miss),'without a line in dict.txt,',len(mt),'more without one in dict_tr.txt')
    if '-f' in sys.argv:
        s=pickle.load(open('/tmp/claude-0/s/366196202297/scratchpad/hist/steps.pkl','rb')); T={}
        for x in s:
            for o in ((x.get('out') or ''),x['input'].get('command','') if x['name']=='Bash' else x['input'].get('content','') if x['name']=='Write' else ''):
                for l in o.split('\n'):
                    if '|' not in l: continue
                    l=re.sub(r'^(\d+[:|\t-])?[+ -]?(\d+[:\t])?','',l); k=l.split('|')[0]
                    if k in L: T.setdefault(k,{}).setdefault(l,x['t'][5:16])
        for x in miss: print(src[x],'|',x,'\n      ->',list(T.get(x,{}).keys())[-3:] if x in T else '-')
    else:
        for x in miss: print(src[x],'|',x)
        for x in mt: print('TR',src[x],'|',x)
