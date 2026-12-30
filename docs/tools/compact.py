# one small file per language for the language readers: fixed words, new sentences, terms, texts of the two programs
import json,re,subprocess,sys,os
S='/tmp/claude-0/s/366196202297/scratchpad/s'; W=S+'/wt/7c'; A=S+'/wt/'+(sys.argv[1] if len(sys.argv)>1 else '7a-and'); L=S+'/step2a/lang'
R=json.load(open(L+'/rows.json')); base='b3b143462cbd69ecae8321bdf2ce490abc60b971'
def old(f): return subprocess.run(['git','-C',W,'show',base+':boq/'+f],capture_output=True,text=True).stdout.split('\n')
D={}
for l in old('dict.txt'):
    p=l.split('|')
    if len(p)>=3: D.setdefault(p[0],{}).update(ar=p[1],ckb=p[2])
for l in old('dict_tr.txt'):
    p=l.split('|')
    if len(p)>=2: D.setdefault(p[0],{}).update(tr=p[1])
words="Project,Projects,Floor,Floors,Apartment,Room,Rooms,Item,Items,Price,Prices,Labour rate,Quantity,Total,Bill of quantities,Client,Save,Saved,Not saved,Delete,Deleted,Copy,Restore,Sign in,Sign out,E-mail,Password,Name,Phone,Device,No connection,Offline,Settings,Version,Open,Close,Cancel,Yes,No,Later,Try again,Currency,Exchange rate,Material,Supplier,Drawing,Plan,Undo,Restart,Finished,Language,Search,Send,Share,Download,Report,Problem,Owner,Office,Folder".split(',')
topics="tender,letterhead,company,backup,account,phone number,internet,server,print,export,rates,message,file,finish,reopen,digits,authenticator,approve,blocked,link,reload,browser,install,update,currencies,unsaved,waiting,members,administrator,terms,privacy,storage,WhatsApp".split(',')
say={'ckb':'KURDISH','ar':'ARABIC','tr':'TURKISH'}
terms=json.loads(subprocess.run(['node','-e','''const s=require("fs").readFileSync(process.argv[1],"utf8"); const m=s.replace(/return \\{v:1[\\s\\S]*$/,"globalThis.__T={en,ar,ckb,tr}; })();"); eval(m); console.log(JSON.stringify(globalThis.__T))''',W+'/boq/web_terms.js'],capture_output=True,text=True).stdout)
win=json.loads(subprocess.run(['node','-p','JSON.stringify(require(process.argv[1]))',W+'/wrappers/windows/words.js'],capture_output=True,text=True).stdout)
n=open(W+'/wrappers/shared/notice.html',encoding='utf-8').read(); i=n.find('var T={'); j=n.find('}};',i)+2
notice=json.loads(subprocess.run(['node','-e','eval("globalThis.T="+process.argv[1]); console.log(JSON.stringify(T))',n[i+6:j]],capture_output=True,text=True).stdout)
java=open(A+'/wrappers/android/app/src/main/java/com/babyengineering/boq/Say.java',encoding='utf-8').read()
jt=[json.loads('['+m.group(1)+']') for m in re.finditer(r'^\s*t\(("(?:[^"\\]|\\.)*"(?:,\s*"(?:[^"\\]|\\.)*"){4})\);',java,re.M)]
for k in ('ckb','ar','tr'):
    o=open(L+'/'+k+'.md','w',encoding='utf-8'); w=lambda s: o.write(s+'\n')
    w('# '+say[k]+': everything new since the last release, on one page\n')
    w('## 1. Fixed words (rows of the released app; they stay as they are)')
    w(' · '.join(x+' = '+D[x][k] for x in words if k in D.get(x,{})))
    for t in topics:
        c=sorted([x for x in D if re.search(r'\b'+re.escape(t),x,re.I) and k in D[x]],key=len)[:3]
        if c: w('- '+t+': '+' · '.join('«'+x+'» = '+D[x][k] for x in c if len(x)<90))
    w('\n## 2. New sentences: number, English, translation, (place in the code)')
    for q,r in enumerate(R):
        a=re.sub(r'\s+',' ',r['where']); m=re.match(r'(\S+?):(\d+) …(.*)$',a); z=''
        if m: b,_,c=m.group(3).partition('«»'); z=m.group(1)+': …'+b[-46:]+'«»'+c[:22]
        w('%d. %s\n   %s\n   (%s)'%(q+1,r['en'],r.get(k,'MISSING'),z))
    w('\n## 3. The terms of the test (boq/web_terms.js), paragraph by paragraph')
    e,l=terms['en'],terms[k]; w('H. '+e['h']+'\n   '+l['h']); w('V. '+e['v']+'\n   '+l['v'])
    for q,(x,y) in enumerate(zip(e['p'],l['p'])):
        w('%d. %s\n   %s'%(q+1,x[0]+' '+x[1],y[0]+' '+y[1]))
        for u,v in zip(x[2] if len(x)>2 else [],y[2] if len(y)>2 else []): w('   - '+u+'\n     '+v)
    if len(e['p'])!=len(l['p']): w('!! number of paragraphs differs')
    w('\n## 4. Texts of the two programs')
    w('wrappers/windows/words.js')
    for x in win['en']: w('- '+win['en'][x]+'\n  '+win[k][x])
    w('wrappers/shared/notice.html')
    for x in notice['en']: w('- '+notice['en'][x]+'\n  '+notice[k][x])
    w('wrappers/android/…/Say.java')
    for t in jt: w('- '+t[1]+'\n  '+t[1+['en','ar','ckb','tr'].index(k)])
    if os.path.exists(S+'/step2a/ten/text.json'):
        ten=json.load(open(S+'/step2a/ten/text.json',encoding='utf-8')); w('\n## 5. The page of instructions for the ten testers (step2a/ten/text.json); names of buttons of the phone and of Windows as those systems write them')
        w('- '+ten['en']['title']+'\n  '+ten[k]['title'])
        for x,y in zip(ten['en']['parts'],ten[k]['parts']):
            w('- '+x['h']+'\n  '+y['h'])
            for u,v in zip(x['p'],y['p']): w('- '+u+'\n  '+v)
    o.close(); print(k,os.path.getsize(L+'/'+k+'.md'),'bytes',len(jt),'java texts')
