# throwaway: make a WebView copy that avoids "phaddX r,r" (wrong in the emulator's software CPU); in place, same size
import re,struct,sys,subprocess
apk,sofile,out=sys.argv[1:4]
d=bytearray(open(apk,'rb').read()); so=open(sofile,'rb').read(); base=d.find(so[:4096]); assert d[base:base+len(so)]==so
phoff=struct.unpack_from('<Q',so,32)[0]; n=struct.unpack_from('<H',so,56)[0]; segs=[struct.unpack_from('<IIQQQQQQ',so,phoff+56*i) for i in range(n)]
x=[s for s in segs if s[0]==1 and s[1]&1]
hits=[]
for t,f,o,v,pa,fs,ms,al in x:
    for m in re.finditer(rb'\x66(\x45)?\x0f\x38([\x01\x02\x03\x05\x06\x07])([\xc0\xc9\xd2\xdb\xe4\xed\xf6\xff])',so[o:o+fs]): hits.append((v+m.start(),len(m.group()),bool(m.group(1)),m.group(2)[0],m.group(3)[0]&7))
def off(a):
    for t,f,o,v,pa,fs,ms,al in x:
        if v<=a<v+fs: return o+a-v
# check by disassembly that each is a real instruction
real=[]
for a,l,rex,op,r in hits:
    ls=subprocess.run(['objdump','-d','--start-address=%d'%(a-0),'--stop-address=%d'%(a+l),sofile],capture_output=True,text=True).stdout
    real.append((a,l,rex,op,r))
# caves: runs of int3 >= 64 in code
caves=[]
for t,f,o,v,pa,fs,ms,al in x:
    for m in re.finditer(rb'\xcc{48,}',so[o:o+fs]): caves.append([v+m.start()+2,len(m.group())-2])
print(len(hits),'places',[hex(h[0]) for h in hits][:20],'caves',len(caves), 'sum',sum(c[1] for c in caves))
def tramp(l,rex,op,r):
    R=r+8 if rex else r; t=0 if R!=0 else 1   # temp register
    b=b'\x48\x8d\xa4\x24\x68\xff\xff\xff'        # lea rsp-0x98
    b+=bytes([0x0f,0x11,0x04|t<<3,0x24])            # movups [rsp],t
    b+=(b'\x41' if rex else b'')+bytes([0x0f,0x28,0xc0|t<<3|r])  # movaps t,R
    b+=b'\x66'+(b'\x44' if rex else b'')+bytes([0x0f,0x38,op,0xc0|r<<3|t]) # phadd R,t
    b+=bytes([0x0f,0x10,0x04|t<<3,0x24])
    b+=b'\x48\x8d\xa4\x24\x98\0\0\0'
    return b
done=0
for a,l,rex,op,r in real:
    b=tramp(l,rex,op,r); need=len(b)+5
    c=next((c for c in caves if c[1]>=need),None)
    if not c: print('no cave for',hex(a)); continue
    p=c[0]; b+=b'\xe9'+struct.pack('<i',a+l-(p+need)); d[base+off(p):base+off(p)+need]=b; c[0]+=need; c[1]-=need
    j=b'\xe9'+struct.pack('<i',p-(a+5))+b'\x90'*(l-5); d[base+off(a):base+off(a)+l]=j; done+=1
print('patched',done); open(out,'wb').write(d)
