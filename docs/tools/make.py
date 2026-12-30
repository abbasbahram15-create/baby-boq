# all sentences of the online edition that are not in release 3.2.3, from the joined copy and the helpers' branches; where each stands in the code
import subprocess,re,json,sys,os
S='/tmp/claude-0/s/366196202297/scratchpad/s'; os.chdir(S+'/wt/7c')
def show(ref,f):
    r=subprocess.run(['git','show',ref+':boq/'+f],capture_output=True,text=True); return r.stdout.split('\n') if r.returncode==0 else []
base='b3b143462cbd69ecae8321bdf2ce490abc60b971'; BR=sys.argv[1].split(',')
old={f:set(l.split('|')[0] for l in show(base,f) if '|' in l) for f in ('dict.txt','dict_tr.txt')}
A={},{}
rows={}
for b in BR:
    for f in ('dict.txt','dict_tr.txt'):
        for l in show('r322-'+b,f):
            if '|' not in l or l.startswith('#') or l.startswith('//'): continue
            p=l.split('|'); k=p[0]
            if k in old[f]: continue
            r=rows.setdefault(k,{'en':k})
            if f=='dict.txt' and len(p)>=3: r.setdefault('ar',p[1]); r.setdefault('ckb',p[2])
            if f=='dict_tr.txt': r.setdefault('tr',p[1])
code={}
for b in BR:
    for f in subprocess.run(['git','ls-tree','--name-only','r322-'+b,'boq/'],capture_output=True,text=True).stdout.split():
        if f.endswith('.js') or f.endswith('.html'): code.setdefault(f+'@'+b,show('r322-'+b,f[4:]))
for k,r in rows.items():
    w=''
    for f,L in code.items():
        for i,l in enumerate(L):
            j=l.find(k)
            if j>=0 and (j==0 or not l[j-1].isalnum()): w=f.split('@')[0][4:]+':'+str(i+1)+' …'+l[max(0,j-90):j].replace('\t',' ')+'«»'+l[j+len(k):j+len(k)+50]; break
        if w: break
    r['where']=w
new=open('/tmp/newtx.txt',encoding='utf-8').read() if os.path.exists('/tmp/newtx.txt') else ''
R=sorted(rows.values(),key=lambda r:r['where']); print(len(R),'sentences;',sum('ar' not in r for r in R),'without Arabic/Kurdish;',sum('tr' not in r for r in R),'without Turkish;',sum(not r['where'] for r in R),'not found in the code')
json.dump(R,open(S+'/step2a/lang/rows.json','w'),ensure_ascii=False,indent=0)
for l in ('ar','ckb','tr'):
    with open(S+'/step2a/lang/'+l+'.txt','w',encoding='utf-8') as o:
        for i,r in enumerate(R): o.write('%d\n  EN  %s\n  %s  %s\n  AT  %s\n'%(i+1,r['en'],l.upper(),r.get(l,'—— MISSING ——'),r['where']))
