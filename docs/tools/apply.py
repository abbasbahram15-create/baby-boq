# puts the final lists of the language readers into the texts: python3 apply.py WORKCOPY [--java]   (only exact old texts; prints everything that did not fit)
import json,re,sys,os
L='/tmp/claude-0/s/366196202297/scratchpad/s/step2a/lang'; S=os.path.dirname(os.path.dirname(L)); W=S+'/wt/'+sys.argv[1]; JAVA='--java' in sys.argv
R=json.load(open(L+'/rows.json',encoding='utf-8')); F=json.load(open(L+'/final.json',encoding='utf-8'))
rd=lambda f: open(f,encoding='utf-8',newline='').read()
T={}; bad=[]; n=0
def text(f):
    if f not in T: T[f]=rd(f)
    return T[f]
ph=lambda s: sorted(re.findall(r'\{\d+\}',s))
def swap(f,old,new,what,times=1):
    global n
    t=text(f); c=t.count(old)
    if c==0 and t.count(new)==times: return            # done already
    if c!=times: bad.append((what,'found %d times'%c,old[:90])); return
    T[f]=t.replace(old,new); n+=1
if not JAVA:
    for x in F:
        l=x['lang']
        for c in x['final']['changes']:
            r=R[c['n']-1]; w='%s %d'%(l,c['n'])
            if r.get(l)!=c['old']: bad.append((w,'old text differs from the page',c['old'][:80])); continue
            if ph(c['old'])!=ph(c['new']) or '|' in c['new'] or '\n' in c['new']: bad.append((w,'placeholders or signs',c['new'][:80])); continue
            f=W+'/boq/'+('dict_tr.txt' if l=='tr' else 'dict.txt'); t=text(f); lines=t.split('\n'); k={'ar':1,'ckb':2,'tr':1}[l]; hit=[i for i,q in enumerate(lines) if q.split('|')[0]==r['en']]
            if len(hit)!=1: bad.append((w,'%d rows with this English'%len(hit),r['en'][:80])); continue
            p=lines[hit[0]].split('|')
            if p[k]==c['new']: continue
            if p[k]!=c['old']: bad.append((w,'the row says something else now',p[k][:80])); continue
            p[k]=c['new']; lines[hit[0]]='|'.join(p); T[f]='\n'.join(lines); n+=1
        for c in x['final']['terms']: swap(W+'/boq/web_terms.js',c['old'],c['new'],l+' terms')
for x in F:
    l=x['lang']
    for c in x['final']['programs']:
        a=c['file'].split('/')[-1]; w=l+' '+a
        if a=='Say.java':
            if JAVA: q=lambda s: s.replace('"','\\"'); swap(W+'/wrappers/android/app/src/main/java/com/babyengineering/boq/Say.java',q(c['old']),q(c['new']),w)
            continue
        if a=='notice.html':
            for f in (['wrappers/android/app/src/main/assets/notice.html'] if JAVA else ['wrappers/shared/notice.html']):
                if os.path.exists(W+'/'+f): swap(W+'/'+f,c['old'],c['new'],w+' '+f)
            continue
        if JAVA: continue
        if a=='words.js': swap(W+'/wrappers/windows/words.js',c['old'],c['new'],w)
        elif a=='text.json': swap(W+'/docs/ten/instructions.json',c['old'],c['new'],w); swap(S+'/step2a/ten/text.json',c['old'],c['new'],w)
        else: bad.append((w,'unknown file',''))
for f,t in T.items():
    if rd(f)!=t: open(f,'w',encoding='utf-8',newline='').write(t); print('written',f.replace(S,''))
print(n,'places changed;',len(bad),'left:'); [print('  ',*b) for b in bad]
