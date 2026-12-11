/* 서버에서 게시한 값만 보관한다. 편집 초안과 CAS 기준은 각 저장 어댑터가 관리한다. */
const MI_CACHE=(()=>{
 'use strict';
 const root=document.querySelector('#mi[data-host="confluence"]');
 // 사본 형식 버전. 배포 버전과 무관하게 유지해 배포 후에도 캐시를 쓴다. 저장하는 사본의 모양을 바꿀 때만 올린다.
 const format='data-3';
 const name='mi-platform-copies',table='copies';
 const hostUser=()=>window.AJS?.params?.remoteUser||document.querySelector('meta[name="ajs-remote-user"]')?.content||'';
 let connection,blocked=false,generation=0,sequence=0;
 const removed=new Map();
 const denied=status=>[401,403,404].includes(status);
 function owner(){
  if(!root||blocked)return '';
  const s=MI_STORE.s,user=s.mode==='online'?s.user:hostUser(),page=s.pid||MI_STORE.pageId();
  const base=s.base||window.AJS?.contextPath?.()||document.querySelector('meta[name="ajs-context-path"]')?.content||'';
  return user&&page?JSON.stringify([base,page,user]):'';
 }
 function open(){
  if(!connection)connection=new Promise(resolve=>{
   let req,expired=false;
   const timer=setTimeout(fail,500);
   function fail(){expired=true;clearTimeout(timer);resolve(null);}
   try{
    req=indexedDB.open(name,1);
    req.onblocked=req.onerror=fail;
    req.onupgradeneeded=()=>req.result.createObjectStore(table);
    req.onsuccess=()=>{
     clearTimeout(timer);
     const db=req.result;
     if(expired){db.close();return;}
     db.onversionchange=()=>{db.close();connection=null;};
     resolve(db);
    };
   }catch(e){fail();}
  });
  return connection;
 }
 async function transact(mode,work){
  const db=await open();
  if(!db)throw Error('이 브라우저에서 사본 저장소를 열 수 없어요');
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(table,mode),req=work(tx.objectStore(table));
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=tx.onerror=()=>reject(tx.error||Error('기기 사본 처리 실패'));
  });
 }
 // 잘린 값뿐 아니라 유효한 JSON으로 변한 손상도 원본 읽기로 복구한다.
 function checksum(raw){
  let hash=2166136261;
  for(let i=0;i<raw.length;i++)hash=Math.imul(hash^raw.charCodeAt(i),16777619);
  return hash>>>0;
 }
 function ticket(){return {owner:owner(),generation,sequence};}
 function current(t,key){return t.owner&&t.owner===owner()&&t.generation===generation&&!(removed.get(key)>t.sequence);}
 async function read(key,t=ticket()){
  if(!current(t))return;
  try{
   const row=await transact('readonly',s=>s.get([t.owner,key]));
   if(row?.format===format&&current(t,key)&&row.hash===checksum(row.raw))return JSON.parse(row.raw);
  }catch(e){/* 기기 사본이 없으면 호출자가 원본을 읽는다. */}
 }
 async function write(key,value,t=ticket()){
  if(!current(t))return;
  try{
   const raw=JSON.stringify(value),record={format,raw,hash:checksum(raw)};
   await transact('readwrite',s=>current(t,key)?s.put(record,[t.owner,key]):s.get([t.owner,key]));
  }catch(e){/* quota, private browsing: the server operation has already succeeded. */}
 }
 async function remove(scope,key){
  if(!scope)return;
  const range=key?[scope,key]:IDBKeyRange.bound([scope],[scope,[]]);
  await transact('readwrite',s=>s.delete(range));
 }
 function invalidate(key,scope=owner()){
  if(key)removed.set(key,++sequence);else generation++;
  return remove(scope,key).catch(()=>{});
 }
 function denyScope(scope){
  blocked=true;
  invalidate(null,scope);
 }
 function connected(){blocked=false;}
 async function clear(){
  generation++;
  await transact('readwrite',s=>s.clear());
  localStorage.removeItem('mi4.copyFormat');
 }

 let preferenceBase={};
 function preferenceDraftKey(){return 'mi-pref-draft:'+owner();}
 function preferenceDraft(){return JSON.parse(localStorage.getItem(preferenceDraftKey())||'{}');}
 function keepPreferences(edits){
  if(Object.keys(edits).length)localStorage.setItem(preferenceDraftKey(),JSON.stringify(edits));
  else localStorage.removeItem(preferenceDraftKey());
 }
 async function writePreferences(store,key,values,time){
  const pending=preferenceDraft(),remote=await store.propGet(key),published=remote.v?.d||{};
  const merged={...published};
  for(const [name,value] of Object.entries(values)){
   if(remote.n&&!Object.hasOwn(pending,name))continue;
   const base=pending[name]?pending[name].base:preferenceBase[name];
   if(value===published[name])continue;
   if(value===base&&remote.n)continue;
   if(published[name]!==base)throw Error('다른 창에서 설정을 변경했어요 · '+name+' · 기기 편집을 보관했어요');
   merged[name]=value;
  }
  if(!remote.n||JSON.stringify(merged)!==JSON.stringify(published))await store.propCommit(key,{d:merged,t:time},remote.n);
  const remaining=preferenceDraft();
  for(const [name,edit] of Object.entries(remaining))if(merged[name]===edit.value)delete remaining[name];
  keepPreferences(remaining);preferenceBase=merged;
 }
 function rememberPreference(name){
  if(owner()){
   const edits=preferenceDraft();
   for(const key of name==='impmap'?['impmap','impmap.PKG']:[name]){
    const value=localStorage.getItem('mi4.'+key);
    const base=edits[key]?edits[key].base:preferenceBase[key];
    if(value===base)delete edits[key];
    else if(value!==null)edits[key]={base,value};
   }
   keepPreferences(edits);
  }
 }
 function restorePreferences(base){
  preferenceBase=base;
  const edits=preferenceDraft(),preferences={...preferenceBase};
  for(const [name,edit] of Object.entries(edits))preferences[name]=edit.value;
  return {edits,preferences};
 }

 async function loadModule({key,app,ordered,snapshot,accept,baseline,discard}){
  const scope=ticket();
  const raw=app.hosted&&await read(key,scope);
  let copy;
  if(raw&&Array.isArray(raw.items)&&Array.isArray(raw.versions)){
   try{copy={...raw,items:new Map(raw.items),versions:new Map(raw.versions)};for(const raw of copy.items.values())JSON.parse(raw);}
   catch(e){copy=null;}
  }
  async function refresh(){
   const result=await snapshot(copy,scope);
   if(result!==copy&&result.n&&app.hosted)write(key,{n:result.n,epoch:result.epoch,items:[...result.items],versions:[...(result.versions||[])]},scope);
   return result;
  }
  if(!baseline()&&copy&&app.render&&current(scope,key)){
   const displayed=accept(copy);
   // 사용자가 사본에서 편집을 시작하면 당시 값과 개정이 그대로 충돌 검사의 기준이다.
   let interacted=false;
   const editing=()=>{interacted=true;};
   const events=['pointerdown','keydown','input'];
   for(const event of events)document.addEventListener(event,editing,true);
   ordered(async()=>{
    try{
     const result=await refresh();
     if(result!==copy&&baseline()===copy.items&&(!interacted||!result.n)){
      const rows=accept(result);displayed.length=0;
      for(const row of rows)displayed.push(row);
      app.render(true);
     }
    }catch(e){
     if(denied(e.status)||!current(scope,key)){
      invalidate(key,scope.owner);discard();displayed.length=0;app.render(true);
     }
     throw e;
    }finally{for(const event of events)document.removeEventListener(event,editing,true);}
   }).catch(()=>{}); // ordered reports the error to the active screen.
   return displayed;
  }
  return accept(await refresh());
 }
 return {rememberPreference,restorePreferences,writePreferences,loadModule,owner,hostUser,format,ticket,current,read,write,invalidate,denyScope,denied,connected,clear};
})();
