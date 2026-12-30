# names that are declared twice on the top level of a built page (function a(){} … function a(){} gives no error, the later one wins)
# python3 twice.py built.html [older.html]  -> names twice in the first page that are not twice in the second
import re,sys
def names(f):
    s=open(f,encoding='utf8').read(); sc=re.findall(r'<script\b[^>]*>(.*?)</script>',s,re.S); app=max(sc,key=len); out={}
    for m in re.finditer(r'^(?:async )?function\*? ([A-Za-z_$][\w$]*)|^(?:const|let|var) ([A-Za-z_$][\w$]*)',app,re.M):
        n=m.group(1) or m.group(2); out.setdefault(n,[]).append(app.count('\n',0,m.start())+1)
    return {k:v for k,v in out.items() if len(v)>1}
a=names(sys.argv[1]); b=names(sys.argv[2]) if len(sys.argv)>2 else {}
for k,v in sorted(a.items()):
    if k not in b or len(v)>len(b[k]): print(k,v,'before',b.get(k))
print(len(a),'names twice,',len(b),'before')
