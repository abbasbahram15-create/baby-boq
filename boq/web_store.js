/* ============================================================
   B.A.B.Y BOQ, online edition — storage (web build only)
   Gives the app the same interface as claude.use("db" | "user" | "downloads"), kept on our own server:
   one row per record in the table documents (company, path, data, rev). Every save goes through one function of the server, doc_save;
   its rules decide what a person may read and write, this file translates.
   · the app's address u/<me>/p/<id>/… is p/<id>/… in the company of the person: a project belongs to the company, the rest (own rates, letterhead, log) to the person
   · a record has a revision. A save that rests on what was read (a list with one line changed) names it; is another one there by now, the server says "changed"
   · a save that waited names the moment it was typed. Was the same field typed later on another device, the server says "later"
   ============================================================ */
var WEB_STORE=(function(){
  var PAGE=1000;                                   // the server returns at most 1000 rows for one question
  function clone(v){ return v==null?v:JSON.parse(JSON.stringify(v)); }
  // the number of the answer goes with every error: only it tells "sign-in gone" (401) from "refused" (403), see saveErr in rules_core.js; 0 = no answer
  function fail(error,status){ var e=new Error(error&&error.message||String(error)); if(error&&error.code) e.code=error.code;
    var st=status!=null?status:error&&error.status!=null?error.status:error&&error.statusCode; if(st!=null&&st!==""&&!isNaN(+st)) e.status=+st; return e; }
  function newId(){ var c="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", a=new Uint8Array(20), s="";
    (typeof crypto!=="undefined"&&crypto.getRandomValues?crypto:require("crypto").webcrypto).getRandomValues(a);
    for(var i=0;i<20;i++) s+=c[a[i]%62]; return s; }

  // ---- addresses. null = the online edition has no such record: reading it finds nothing, writing it is an error of the app
  var OWN=/^(lib|ph|s|tpl|log|fb|err)$/;
  function toServer(path,uid,list){ var a=String(path||"").split("/"), me="u/"+uid, out=null; if(path.length>480||a.some(function(x){ return !x||x===".."||x==="."; })) return null;
    if(a[0]==="names"&&a.length===(list?1:2)) return list?me+"/names":me+"/names/"+a[1];
    if(a[0]!=="u"||a[1]!==uid) return null;
    if(a.length===2) return list?null:me;
    if(a[2]==="p") out=a.length===3?(list?"p":null):/^[A-Za-z0-9_-]{1,64}$/.test(a[3])&&(a.length%2===(list?1:0))?a.slice(2).join("/"):null;
    else if(OWN.test(a[2])&&a.length===(list?3:4)) out=path;
    return out; }
  function toPage(path,uid){ var n="u/"+uid+"/names/"; return path.indexOf(n)===0?path.slice(2+String(uid).length+1):/^p(\/|$)/.test(path)?"u/"+uid+"/"+path:path; }

  // ---- the calls to the server, all for the signed-in person
  // who(): whose sign-in this device holds now ("" = nobody, null = not known). A page left open by the one before must not read or write with the next person's sign-in
  // o.home(): his company, null = not known yet · o.form: the form of the records this page writes · o.heard(now, asked at, answered at): the server's time in an answer · o.got(): one part of a long list is here · o.said(error or null, true for a reading): how every answer ended
  // o.fit(path,data): how the app wants to see a record · o.saved(path,revision,the one before it,op): after each save
  function sbApi(sb,uid,who,o){ var N=function(){ return Date.now(); }, fit=function(path,d){ return d&&o.fit?o.fit(path,d):d; }, said=function(e,read){ if(o.said) o.said(e,read); }, good=function(r,read){ if(!r.error) return said(null,read); var e=fail(r.error,r.status); said(e,read); throw e; };
    var mine=function(){ var w=who&&who(); if(w&&w!==uid) throw fail({message:"owner_mismatch",code:"owner_mismatch"},403); };
    var home=function(){ var h=o.home(); if(!h) throw fail({message:"offline: the account is not known yet"},0); return h; };
    // An answer with the number 200 that is not one of our own (the sign-in page of a hotel, a server in between): nothing is known to be saved, so it counts as no answer
    var notOurs=function(){ return fail({message:"offline: this is not an answer of our server"},0); };
    var rows=function(what){ return sb.from("documents").select(what).eq("company",home()); };
    var there=function(path,list,write){ var p=toServer(path,uid,list), s=(write?"write ":"")+path; if(!p&&api.strange.indexOf(s)<0) api.strange.push(s); return p; };
    var call=async function(name,args,signal){ mine(); args=Object.assign({p_company:home(),p_person:uid},args); var t0=N(), q=sb.rpc(name,args); if(signal&&q.abortSignal) q=q.abortSignal(signal);   // a save that got no answer in time is given up (features13.js)
      var r=await q; good(r); if(r.data&&r.data.now&&o.heard) o.heard(r.data.now,t0,N()); return r.data; };
    var api={ strange:[],   // addresses the online edition has no place for: the tests count them
      get:async function(path){ mine(); var p=there(path); if(!p) return {exists:false,data:null,rev:0}; var r=await rows("data,rev").eq("path",p).maybeSingle(); mine(); good(r,true);
        return r.data?{exists:true,data:fit(path,r.data.data),rev:r.data.rev}:{exists:false,data:null,rev:0}; },
      // the next page begins behind the last address of the one before, so a record that is deleted meanwhile makes no other one fall out. At the end they stand in the order in which they were made (createdAt of the page; lines made together arrive side by side)
      list:async function(parent){ mine(); var p=there(parent,true), out=[], last=null; if(!p) return out;
        for(;;){ mine(); var q=rows("path,data,rev,created_at").eq("parent",p); if(last) q=q.gt("path",last); var r=await q.order("path").limit(PAGE); mine(); good(r,true); if(o.got) o.got();
          r.data.forEach(function(x){ var id=x.path.slice(p.length+1); out.push({id:id,data:fit(parent+"/"+id,x.data),rev:x.rev,at:x.created_at||"",t:x.data&&+x.data.createdAt||Date.parse(x.created_at)||0}); });
          if(r.data.length<PAGE) return out.sort(function(a,b){ return a.t-b.t||(a.at<b.at?-1:a.at>b.at?1:0); }); last=r.data[r.data.length-1].path; } },
      // how: {rev: rests on this revision (0 = there is none yet, null = does not matter), at: typed at, live: just now on the screen, step, label: for "Deleted in the last 30 days", change: its own number, the same one each time it is sent, so a late double is known, signal}. -> the new revision
      save:async function(path,op,data,how){ how=how||{}; mine(); var p=there(path,false,true); if(!p) throw fail({message:"no place for "+path,code:"no_place"},400);
        var x=await call("doc_save",{p_path:p,p_op:op,p_data:op==="delete"?null:clone(data),p_rev:how.rev==null?null:how.rev,p_at:how.at||null,p_live:!!how.live,p_step:how.step||null,p_label:how.label||null,p_form:o.form||1,p_change:how.change||null},how.signal);
        if(x&&x.no) throw Object.assign(fail({message:"not saved: "+x.no,code:x.no},409),{stands:x.rev?fit(path,x.data):null,rev:x.rev||0,fields:x.fields}); if(!x||typeof x.rev!=="number") throw notOurs(); if(o.saved) o.saved(path,x.rev,x.was,op); return x.rev; },
      // several records of one project in one step, all of them or none, with everything that stands in them. how: {step, label, at, live, signal}
      delMany:async function(paths,how){ how=how||{}; var n; try{ n=await call("docs_delete",{p_paths:paths.map(function(x){ return toServer(x,uid); }).filter(Boolean),p_step:how.step||null,p_label:how.label||"",p_at:how.at||null,p_live:!!how.live,p_form:o.form||1},how.signal); }
        catch(e){ if(e.code==="PT409") throw Object.assign(fail({message:"not saved: later",code:"later"},409),{fields:[]}); throw e; } if(typeof n!=="number") throw notOurs(); return n; },
      project:async function(id,what){ return call("project_set",{p_project:id,p_do:what,p_form:o.form||1}); } };
    return api; }

  // the handle the app expects. A record that was read carries its revision
  function makeDb(api){
    function snap(r){ return {exists:r.exists,data:function(){ return clone(r.data||{}); },rev:r.rev}; }
    function doc(path){ return {
      get:async function(){ return snap(await api.get(path)); },
      set:async function(d){ await api.save(path,"set",d,{live:true}); },
      update:async function(d){ await api.save(path,"update",d,{live:true}); },
      delete:async function(){ await api.save(path,"delete",null,{live:true}); } }; }
    function collection(path){ var q={
      add:async function(d){ var id=newId(); await api.save(path+"/"+id,"set",d,{rev:0,live:true}); return {id:id}; },
      get:async function(){ var L=await api.list(path); return {docs:L.map(function(x){ return {id:x.id,exists:true,data:function(){ return clone(x.data); },rev:x.rev}; })}; },
      orderBy:function(){ return q; }, limit:function(){ return q; },
      doc:function(id){ return doc(path+"/"+id); } }; return q; }
    return {collection:collection, doc:doc, save:api.save, delMany:api.delMany, project:api.project, strange:api.strange, abortable:true}; }

  // ---- what the waiting list (oq_core.js) needs of this store. t.db() = the handle above, t.typedAt(change) = when it was typed, by the server's clock,
  // t.made(path): a record that begins with its first mark (a day of the log), t.fit(path,data): how the app wants to see it, t.wait(promise,ms,late): gives up, t.doubt(error): the server said no to the person
  function forList(t){ var revs=new WeakMap(), sure=function(d,rev){ if(d) revs.set(d,rev); return d; };
    var look=async function(path){ var s=await t.db().doc(path).get(), d=s.exists?s.data():null; return sure(d&&t.fit?t.fit(path,d):d,s.rev); };
    // cur = what stands there and the change was joined to: null = no record there, undefined = it rests on nothing that was read
    var send=async function(o,cur,live){ var c=typeof AbortController!=="undefined"?new AbortController():null, rev=cur===undefined?(o.add?0:null):cur===null?0:revs.get(cur); if(rev===undefined) throw Object.assign(new Error("read it again"),{code:"changed"});
      var how={rev:rev,at:t.typedAt(o),live:!!live,step:o.step,label:o.label,change:o.id,signal:c&&c.signal}, db=t.db(), save=function(op,h){ return db.save(o.path,op,o.data,h); };
      var all=async function(){ try{ return await save(o.op,how); }catch(e){ if(o.op!=="update"||!t.made(o.path)||+e.status!==404) throw e; }
        try{ return await save("set",Object.assign({},how,{rev:0})); }catch(e){ if(e.code!=="changed") throw e; } return save("update",Object.assign({},how,{rev:null})); };
      try{ return await t.wait(o.paths?db.delMany(o.paths,how):all(),o.paths?25000:15000,function(){ if(c) c.abort(); }); }
      catch(e){ if("stands" in e) e.stands=sure(e.stands&&t.fit?t.fit(o.path,e.stands):e.stands,e.rev); if(t.doubt&&/^(401|403|426)$/.test(String(e.status))) t.doubt(e); throw e; } };
    return {send:send, sure:sure, peek:function(o){ return t.wait(look(o.path),12000); }}; }

  function makeUser(uid){ return {id:async function(){ return uid; }, can:async function(){ return true; }, canEdit:async function(){ return true; }, isOwner:async function(){ return false; }}; }
  // a file the app hands over is saved by the browser (or by the program around it)
  async function browserDownload(o){ var url=URL.createObjectURL(o.data), a=document.createElement("a");
    a.href=url; a.download=o.filename||"download"; a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); },60000); return true; }
  // no "assets": this edition keeps no photos on the server
  function makeCaps(o){ var caps={db:makeDb(o.api), user:makeUser(o.uid), assets:null, downloads:{save:o.download||browserDownload}, sample:null};
    return {db:caps.db, use:async function(name){ return Object.prototype.hasOwnProperty.call(caps,name)?caps[name]:null; }}; }
  return {toServer:toServer, toPage:toPage, sbApi:sbApi, makeDb:makeDb, forList:forList, makeUser:makeUser, makeCaps:makeCaps, newId:newId};
})();
if(typeof module!=="undefined"&&module.exports) module.exports=WEB_STORE;
