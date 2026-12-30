#!/usr/bin/env python3
"""Sentences of the online edition that speak of a web page: tab, browser, link, reload, address of the page, Claude.
   python3 tests_2a/words_web.py > docs/words_web.txt      each line: file:line | the English sentence
   Only what is really in the online edition is named (its sources as build.py cuts them, without the word lists)."""
import os,re,subprocess,sys,json
here=os.path.dirname(os.path.abspath(__file__)); boq=os.path.join(here,'..','boq')
BAD=re.compile(r'\b(tabs?|browsers?|links?|reload\w*|refresh|claude|artifacts?|web ?sites?|web ?pages?|page address|url|chrome|safari|bookmark\w*|pop-?ups?|download\w*|Share)\b',re.I)
js="const {cut}=require('./tests/web_src.js'),fs=require('fs');const o={};for(const f of fs.readdirSync('.'))if(/\\.(js|html)$/.test(f)&&f!=='i18n.built.js'&&!/^(baby|boq-takeoff)/.test(f))o[f]=cut(fs.readFileSync(f,'utf8'));console.log(JSON.stringify(o))"
src=json.loads(subprocess.run(['node','-e',js],cwd=boq,capture_output=True,text=True,check=True).stdout)
keys=set()
for d in ('dict.txt','dict_tr.txt'):
    for l in open(os.path.join(boq,d),encoding='utf8'):
        if '|' in l and not l.startswith('//@'): keys.add(l.split('|')[0])
used=set(re.findall(r"'([\w]+\.(?:js|html))'",open(os.path.join(boq,'build.py'),encoding='utf8').read()))|{'shell.html'}
out=[]
for f in sorted(src):
    if f not in used: continue
    L=src[f].split('\n')
    for k in keys:
        if len(k)<4 or not BAD.search(k): continue
        for i,l in enumerate(L):
            if k in l or json.dumps(k)[1:-1] in l: out.append((f,i+1,k)); break
seen=set()
for f,n,k in sorted(out,key=lambda x:(x[0],x[1])):
    if (f,k) in seen: continue
    seen.add((f,k)); print('%s:%d | %s'%(f,n,k))
print('%d sentences'%len(seen),file=sys.stderr)
