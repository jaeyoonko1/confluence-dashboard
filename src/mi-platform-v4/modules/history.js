/* 업무 저장 성공 후 별도 속성에 기록한다. 개인 저장소는 구독하지 않는다. */
var MI_HISTORY=(function(){
 'use strict';
 const kinds=['제품','스텝','요청','모듈'];
 const columns=['스텝 코드','스텝명','검사 방식','공정 모듈','단계','담당','잔여일','버전','상태','메모'];
 const fields={id:'ID',title:'제목',name:'이름',who:'담당',stage:'단계',state:'상태',status:'상태',details:'상세',type:'종류',plan:'계획',due:'기한',t:'제목',lot:'Lot',desc:'설명',links:'연결',note:'메모'};
 let app,storage,pending=[],writing=false,rows=null,loading=false,error='',filter='',actorFilter='',limit=50;
 const cutoff=()=>Date.now()-90*86400000;
 function visible(){return location.hash.split('/')[1]==='mod-history';}
 function fail(e){error='활동 이력 저장 실패 · '+e.message;console.warn(error);}
 function init(context){app=context;storage=historyStore(app,MI_STORE);}
 function collect(kind,scope,id,before,after,steps=[]){
  if(!app)return;
  const changes=[];
  for(const f of new Set([...Object.keys(before||{}),...Object.keys(after||{})])){
   const a=before?.[f],b=after?.[f];
   if(JSON.stringify(a)!==JSON.stringify(b))changes.push([fields[f]||f,a??null,b??null]);
  }
  if(!changes.length)return;
  const actor=MI_STORE.s;
  pending.push({id:Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),
   at:Date.now(),actor:actor.name||actor.user||app.structureSource.me(),account:actor.user||'',kind,scope,item:id,
   op:!before?'추가':!after?'삭제':'변경',steps:[...new Set(steps.filter(Boolean))],changes});
  if(!writing){writing=true;queueMicrotask(flush);}
 }
 async function flush(){
  try{
   while(pending.length){
    const batch=pending.splice(0);
    await storage.append(batch);
    if(rows)rows=keep([...rows,...batch]);
    error='';
   }
  }catch(e){fail(e);}finally{
   writing=false;
   if(pending.length){writing=true;queueMicrotask(flush);}
   if(visible())app.render(true);
  }
 }
 function safe(fn){try{fn();}catch(e){fail(e);}}
 function compare(before,after,key,visit){
  const old=new Map((before||[]).map(x=>[x[key],x]));
  for(const b of after||[]){visit(old.get(b[key]),b);old.delete(b[key]);}
  for(const a of old.values())visit(a,null);
 }
 function stepValues(s){
  if(!s)return null;
  const {key,r,...values}=s;
  r.forEach((v,i)=>{values[columns[i]||i]=v;});return values;
 }
 function products(before,after){safe(()=>compare(before?.prods,after?.prods,'key',(a,b)=>{
  const p=b||a;
  const meta=x=>{if(!x)return null;const {key,steps,chunks,parts,page,...data}=x;return data;};
  collect('제품',p.id,p.key,meta(a),meta(b));
  compare(a?.steps,b?.steps,'key',(x,y)=>{
   const s=y||x;
   collect('스텝',p.id+' / '+s.r[0],s.key,stepValues(x),stepValues(y),[s.key]);
  });
 }));}
 function links(x){
  if(!x)return [];
  const keys=[x.sk,...(Array.isArray(x.links)?x.links:[])];
  const p=x.product||x.p,code=x.step||x.s;
  if(!x.sk&&p&&code){const s=app.pt(p,code);keys.push(s?.uid||s?.key);}
  return keys;
 }
 function request(a,b){safe(()=>collect('요청',(b||a).t,(b||a).id,a,b,[...links(a),...links(b)]));}
 function moduleItem(name,a,b){safe(()=>{
  if(['history','notes2','obsidian','journal','notes'].includes(name))return;
  collect('모듈',MI_MODULES.label(name),(b||a).id,a,b,[...links(a),...links(b)]);
 });}
 async function read(c){
  loading=true;
  try{rows=await storage.inspect(true);error='';}catch(e){error='활동 이력 조회 실패 · '+e.message;}
  finally{loading=false;if(visible())c.render(true);}
 }
 function render(c,step){
  if(!rows&&!loading&&!error)read(c);
  const button=(label,cmd,pressed)=>'<button class="btn sm"'+c.A(c.action(cmd))+(pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+label+'</button>';
  const recent=(rows||[]).filter(r=>r.at>=cutoff()&&(!step||r.steps.includes(step)));
  const actors=new Map(recent.map(r=>[r.account||r.actor,r.actor+(r.account?' ('+r.account+')':'')]));
  if(!actors.has(actorFilter))actorFilter='';
  const filtered=recent.filter(r=>(!filter||r.kind===filter)&&(!actorFilter||actorFilter===(r.account||r.actor))).sort((a,b)=>b.at-a.at);
  const val=v=>v===null?'—':v===''?'(빈 값)':typeof v==='object'?JSON.stringify(v):String(v);
  function change([field,a,b]){
   const before=val(a),after=val(b),html=c.esc(before)+' → '+c.esc(after);
   return before.length+after.length>240?'<details><summary>'+c.esc(field)+' · 값 펼치기</summary>'+html+'</details>':'<div><b>'+c.esc(field)+'</b> '+html+'</div>';
  }
  return '<h1>활동 이력</h1><div class="row-f" style="flex-wrap:wrap">'+['',...kinds].map(k=>button(k||'전체','kind/'+k,k===filter)).join('')+
   '<select class="in" aria-label="변경자" style="width:auto"><option value="">모든 변경자</option>'+
   [...actors].map(([key,name])=>'<option value="'+c.esc(key)+'"'+(actorFilter===key?' selected':'')+'>'+c.esc(name)+'</option>').join('')+'</select>'+button('변경자 적용','actor')+
   (step?'<span class="chip">스텝 '+c.esc(step)+'</span><button class="btn sm"'+c.A('go:mod-history')+'>모든 스텝</button>':'')+
   '<span class="sp"></span>'+button('새로고침','reload')+'</div><p class="t3">'+c.esc(error||(loading?'불러오는 중…':'최근 90일 · '+filtered.length+'건'))+'</p>'+
   (filtered.length?'<div class="card flush" style="overflow:auto"><table class="tbl"><thead><tr><th>일시 · 변경자</th><th>대상</th><th>항목</th><th>이전 값 → 새 값</th></tr></thead><tbody>'+
   filtered.slice(0,limit).map(r=>'<tr><td>'+c.esc(new Date(r.at).toLocaleString('ko-KR'))+'<br>'+c.esc(r.actor+(r.account?' ('+r.account+')':''))+'</td><td>'+c.esc(r.kind+' · '+r.op)+'</td><td>'+c.esc(r.scope||'')+'<br>'+c.esc(r.item)+'</td><td style="white-space:pre-wrap;overflow-wrap:anywhere">'+
    r.changes.map(change).join('')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="t3">'+(loading||error?'':'조건에 맞는 이력이 없습니다.')+'</div>')+
   (filtered.length>limit?button('더 보기','more'):'');
 }
 MI_MODULES.register({id:'history',label:'활동 이력',icon:'chg',render,action(c,v,node){
  if(v==='reload'){if(!loading)read(c);return;}
  if(v==='actor'){actorFilter=node.previousElementSibling.value;limit=50;}else if(v==='more')limit+=50;else{filter=v.slice(5);limit=50;}c.render(true);
 }});
 async function priorProducts(head,cached,fetchPart,keys){
  try{
   const prods=await Promise.all((head?.prods||[]).map(async p=>{
    const parts=await Promise.all(keys(p).map(async k=>{
     const raw=cached(k);return raw?JSON.parse(raw):(await fetchPart(k,p)).v;
    }));
    return {...p,steps:parts.flatMap(v=>v.s)};
   }));
   return {prods};
  }catch(e){fail(e);return null;}
 }
 // 보관 기준: 최근 90일, 최대 500건(최신 우선).
 function keep(list){
  const seen=new Set(),limit=cutoff();
  return list.filter(r=>r&&!seen.has(r.id)&&seen.add(r.id)).sort((a,b)=>b.at-a.at).filter((r,i)=>i<500&&r.at>=limit);
 }
 /* 저장: 앱 페이지 속성 mi.module.history 에 '묶음' 목록만 두고, 묶음 내용은 조각 속성에 추가만 한다.
    저장 1번 = 조각 쓰기 1회 + 목록 1회. 페이지를 만들지 않는다. 묶음이 많아지면 하나로 다시 묶는다.
    Confluence 에서 보이도록 '활동 이력' 페이지 1개에 최근 이력 표를 1시간에 한 번까지 반영한다. */
 function historyStore(ctx,store){
  const key='mi.module.history',local='mi-module:'+location.pathname+':'+(ctx.plain?'plain:':'demo:');
  const piece=22000,compactAt=24,segments=new Map();
  const hosted=!!ctx.hosted;
  const tag=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
  const conflict=e=>e.status===409||e.status===400;
  async function read(k){
   if(!hosted)return JSON.parse(localStorage.getItem(local+k))||{n:0,v:null};
   await ctx.connection;
   if(store.s.mode!=='online')throw Error('페이지 저장소에 연결한 뒤 다시 시도해 주세요');
   return store.propGet(k);
  }
  async function write(k,v,n){
   if(hosted)return store.propCommit(k,v,n);
   const old=JSON.parse(localStorage.getItem(local+k));
   if((old?old.n:0)!==n)throw Object.assign(Error('저장 버전 충돌'),{status:409});
   localStorage.setItem(local+k,JSON.stringify({n:n+1,v}));
  }
  async function drop(keys){
   for(const k of keys){
    try{if(hosted)await store.propDelete(k);else localStorage.removeItem(local+k);}
    catch(e){if(e.status!==404)console.warn('활동 이력 조각 정리 실패',e.status);}
   }
  }
  const keysOf=s=>Array.from({length:s.count},(_,i)=>key+'.'+s.tag+'.'+i);
  // 옛 형식({tag,count})은 묶음 하나로 읽는다. 항목 페이지 형식은 entity 로 표시한다.
  function list(head){
   if(!head||head.empty)return [];
   if(head.v===3)return head.segs;
   if(head.entity)return null;
   if(!/^\w+$/.test(head.tag)||!Number.isSafeInteger(head.count))throw Error('활동 이력 색인을 읽을 수 없어요');
   return [{tag:head.tag,count:head.count}];
  }
  async function put(items){
   const bytes=new TextEncoder().encode(JSON.stringify(items)),seg={tag:tag(),count:Math.max(1,Math.ceil(bytes.length/piece)),
    size:items.length,first:Math.min(...items.map(r=>r.at)),last:Math.max(...items.map(r=>r.at))};
   const written=[];
   try{
    for(let i=0;i<seg.count;i++){
     const k=key+'.'+seg.tag+'.'+i;
     await write(k,btoa(String.fromCharCode(...bytes.subarray(i*piece,(i+1)*piece))),0);
     written.push(k);
    }
   }catch(e){await drop(written);throw e;}
   segments.set(seg.tag,items);
   return seg;
  }
  async function get(seg){
   if(segments.has(seg.tag))return segments.get(seg.tag);
   const decoder=new TextDecoder('utf-8',{fatal:true}),parts=[];
   for(const k of keysOf(seg)){
    const {v}=await read(k);
    if(typeof v!=='string')throw Error('활동 이력 조각이 누락됐어요');
    parts.push(decoder.decode(Uint8Array.from(atob(v),c=>c.charCodeAt(0)),{stream:true}));
   }
   const items=JSON.parse(parts.join('')+decoder.decode());
   segments.set(seg.tag,items);
   return items;
  }
  async function all(head){
   const segs=list(head);
   if(segs)return keep((await Promise.all(segs.map(get))).flat());
   // 항목 페이지(이전 방식)에 남은 이력은 그대로 읽는다. 편집 권한이 있으면 다음 저장 때 묶음으로 옮긴다.
   const repo=MI_ENTITY.open('history','활동 이력',store,()=>{});
   const view=await repo.snapshot(await repo.settled());
   return keep(Array.from(view.items.values(),raw=>JSON.parse(raw)));
  }
  async function upgrade(route){
   const items=await all(route.v),seg=items.length?await put(items):null;
   const archive='mi.entity.legacy.history.'+route.v.entity.epoch;
   try{await write(archive,route.v,0);}catch(e){if(!conflict(e))throw e;}
   try{await write(key,{v:3,segs:seg?[seg]:[],archive,movedAt:Date.now()},route.n);}
   catch(e){if(seg)await drop(keysOf(seg));if(!conflict(e))throw e;}
  }
  async function append(batch){
   if(!batch.length)return;
   let seg=null;
   for(let attempt=0;attempt<8;attempt++){
    const route=await read(key);
    if(route.v?.entity){await upgrade(route);continue;}
    const segs=list(route.v),limit=cutoff();
    seg||=await put(batch);
    const expired=segs.filter(s=>s.last!==undefined&&s.last<limit);
    const next=[...segs.filter(s=>!expired.includes(s)),seg];
    try{await write(key,{v:3,segs:next,...(route.v?.archive?{archive:route.v.archive,movedAt:route.v.movedAt}:{})},route.n);}
    catch(e){if(conflict(e))continue;throw e;}
    await drop(expired.flatMap(keysOf));
    if(next.length>compactAt)await compact().catch(e=>console.warn('활동 이력 묶음 정리 대기',e.message));
    project().catch(e=>console.warn('활동 이력 페이지 반영 대기',e.message));
    return;
   }
   await drop(keysOf(seg));
   throw Error('다른 사용자가 저장 중이에요. 잠시 후 다시 저장됩니다');
  }
  async function compact(){
   const route=await read(key),segs=list(route.v);
   if(!segs||segs.length<=compactAt)return;
   const seg=await put(await all(route.v));
   try{await write(key,{...route.v,v:3,segs:[seg]},route.n);}
   catch(e){await drop(keysOf(seg));if(!conflict(e))throw e;return;}
   await drop(segs.flatMap(keysOf));
  }
  const xml=s=>String(s).replace(/&/g,'\x26amp;').replace(/</g,'\x26lt;').replace(/>/g,'\x26gt;').replace(/"/g,'\x26quot;');
  const short=v=>{const t=v===null||v===undefined?'—':typeof v==='object'?JSON.stringify(v):String(v);return t.length>60?t.slice(0,60)+'…':t;};
  function body(rows){
   const recent=rows.filter(r=>r.at>=Date.now()-30*86400000).slice(0,200);
   return '<p>앱이 자동으로 만드는 읽기용 요약입니다. 최근 30일 · 최대 200건, 1시간마다 반영합니다. 전체 이력과 필터는 앱의 활동 이력 화면에서 보세요.</p>'+
    '<table><tbody><tr><th>일시</th><th>변경자</th><th>대상</th><th>항목</th><th>변경</th></tr>'+recent.map(r=>'<tr><td>'+xml(new Date(r.at).toLocaleString('ko-KR'))+'</td><td>'+
    xml(r.actor+(r.account?' ('+r.account+')':''))+'</td><td>'+xml(r.kind+' · '+r.op)+'</td><td>'+xml((r.scope?r.scope+' · ':'')+r.item)+'</td><td>'+
    xml((r.changes||[]).slice(0,4).map(([f,a,b])=>f+': '+short(a)+' → '+short(b)).join(' / '))+'</td></tr>').join('')+'</tbody></table>';
  }
  async function project(){
   if(!hosted||!store.s.canUpdate)return;
   const meta=await read(key+'.page');
   if(meta.v?.drawn&&Date.now()-meta.v.drawn<3600000)return;
   try{await write(key+'.page',{...(meta.v||{}),drawn:Date.now()},meta.n);}catch(e){if(conflict(e))return;throw e;}
   const api='/rest/api/content',html=body(await all((await read(key)).v));
   let page=meta.v?.page&&await store.http('GET',api+'/'+meta.v.page+'?expand=version,body.storage').catch(e=>{if(e.status===404)return null;throw e;});
   if(!page){
    const title='MI 활동 이력 목록 · '+store.s.pid;
    page=(await store.http('GET',api+'?type=page&spaceKey='+encodeURIComponent(store.s.space)+'&title='+encodeURIComponent(title)+'&expand=version,body.storage')).results[0];
    if(!page){
     page=await store.http('POST',api,{type:'page',title,space:{key:store.s.space},ancestors:[{id:store.s.pid}],body:{storage:{representation:'storage',value:html}}});
     await store.http('POST',api+'/'+page.id+'/label',[{prefix:'global',name:'mi-history'}]).catch(()=>{});
    }
    const now=await read(key+'.page');
    await write(key+'.page',{...(now.v||{}),page:String(page.id)},now.n).catch(e=>{if(!conflict(e))throw e;});
   }
   if(page.body?.storage?.value!==html&&page.version)await store.http('PUT',api+'/'+page.id,{type:'page',title:page.title,
    body:{storage:{representation:'storage',value:html}},version:{number:page.version.number+1,minorEdit:true}});
  }
  return {
   append,
   load:async()=>all((await read(key)).v),
   inspect:async()=>all((await read(key)).v),
   // 편집 권한이 있는 세션이 유휴 시간에 옛 항목 페이지 이력을 묶음으로 옮긴다.
   auto:async()=>{const route=await read(key);if(route.v?.entity)await upgrade(route);}
  };
 }
 // 색인의 버전 충돌로 재시도할 때에도 최신 병합 결과에 보관 기준을 적용한다.
 function prune(items){
  const ranked=Array.from(items,([id,raw])=>[id,JSON.parse(raw).at]).reverse().sort((a,b)=>b[1]-a[1]);
  ranked.forEach(([id,at],i)=>{if(i>=500||at<cutoff())items.delete(id);});
 }
 return {init,products,request,moduleItem,fail,priorProducts,prune,keep,store:()=>storage,open:ctx=>historyStore(ctx,MI_STORE),upgrade:()=>storage?.auto(),localRequests:(previous,next)=>safe(()=>compare(JSON.parse(previous),next,'id',request)),
  stage:(key,a,b)=>safe(()=>collect('스텝',key,key,{stage:a},{stage:b},[key])),
  pageRedrawn:(scope,item,version)=>safe(()=>collect('제품',scope,item,{본문:'Confluence 직접 수정 · 판 '+version},{본문:'앱 값으로 다시 그림'}))};
})();
