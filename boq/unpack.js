// Unpacks what zlib's deflateRaw packed (RFC 1951). scramble.js puts this function in front of the protected app: the texts are packed before they are locked, which makes the page a third lighter on the line.
// u: the packed bytes, n: how long the result is. Works at once and without the browser's own (newer) tools, so that old phones start too
function unpack(u,n){
  const o=new Uint8Array(n), LX=[], LB=[3], DX=[], DB=[1]; let p=0, q=0, b=0, c=0;   // p: place in u, q: place in o; b: bits held, c: how many
  for(let i=0;i<30;i++){ LX[i]=i<8||i>27?0:(i>>2)-1; LB[i+1]=LB[i]+(1<<LX[i]); DX[i]=i<4?0:(i>>1)-1; DB[i+1]=DB[i]+(1<<DX[i]); } LB[28]=258;
  const fill=k=>{ while(c<k){ if(p>u.length+3) throw new Error("unpack"); b|=(u[p++]||0)<<c; c+=8; } }, bits=k=>{ fill(k); const v=b&(1<<k)-1; b>>>=k; c-=k; return v; };
  // for every pattern of m bits: the symbol that starts with it and how many of the bits belong to it. L: the lengths of the codes
  const table=L=>{ let m=1; const cnt=new Uint16Array(17), next=new Uint16Array(17); for(const l of L){ if(l){ cnt[l]++; if(l>m) m=l; } } for(let i=1;i<=m;i++) next[i]=next[i-1]+cnt[i-1]<<1; const t=new Uint32Array(1<<m);
    L.forEach((l,s)=>{ if(!l) return; let x=next[l]++, r=0; for(let i=0;i<l;i++){ r=r<<1|x&1; x>>=1; } for(;r<t.length;r+=1<<l) t[r]=s<<4|l; }); return {m,t,k:t.length-1}; };
  const sym=T=>{ if(c<T.m) fill(T.m); const e=T.t[b&T.k], l=e&15; if(!l) throw new Error("unpack"); b>>>=l; c-=l; return e>>4; };
  for(let last=0;!last;){ last=bits(1); const kind=bits(2); let H, D;
    if(kind===0){ p-=c>>3; b=0; c=0; const l=u[p]|u[p+1]<<8; p+=4; if(p+l>u.length) throw new Error("unpack"); o.set(u.subarray(p,p+l),q); p+=l; q+=l; continue; }
    if(kind===1){ H=table(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8)); D=table(Array(30).fill(5)); }
    else { const a=bits(5)+257, d=bits(5)+1, e=bits(4)+4, C=Array(19).fill(0), L=[]; for(let i=0;i<e;i++) C[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][i]]=bits(3); const T=table(C);
      while(L.length<a+d){ const s=sym(T); if(s<16){ L.push(s); continue; } const v=s===16?L[L.length-1]:0; for(let i=s===16?3+bits(2):s===17?3+bits(3):11+bits(7);i>0;i--) L.push(v); } H=table(L.slice(0,a)); D=table(L.slice(a)); }
    for(let s;(s=sym(H))!==256;){ if(s<256){ o[q++]=s; continue; } s-=257; let l=LB[s]+bits(LX[s]); const d=sym(D); let from=q-DB[d]-bits(DX[d]); if(from<0||q+l>n) throw new Error("unpack"); while(l--) o[q++]=o[from++]; } }
  if(q!==n) throw new Error("unpack"); return o;
}
if(typeof module!=="undefined") module.exports={unpack};
