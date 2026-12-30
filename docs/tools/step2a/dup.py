# the same English sentence twice in the online edition's word lists: which rows
import sys,re,collections
for f in sys.argv[1:]:
    D=collections.defaultdict(list); web=0
    for i,l in enumerate(open(f,encoding='utf-8').read().split('\n'),1):
        if l.startswith('//@{'): web=1 if 'web' in l else 2 if 'old' in l or 'full' in l else 0; continue
        if l.startswith('//@}'): web=0; continue
        if '|' in l and not l.startswith('//'): D[l.split('|')[0]].append((i,web,l))
    for k,v in D.items():
        if len(v)>1 and any(x[1]==1 for x in v): print(f.split('/')[-1],[ (x[0],x[1]) for x in v],k[:90],'| same' if len({x[2] for x in v})==1 else '| DIFFERENT')
