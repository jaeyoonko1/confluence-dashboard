/* 업무 저장 성공 후 별도 속성에 기록한다. 개인 저장소는 구독하지 않는다. */
var MI_HISTORY=(function(){
 'use strict';
 const kinds=['제품','스텝','요청','모듈'];
 const columns=['스텝 코드','스텝명','검사 방식','공정 모듈','단계','담당','잔여일','버전','상태','메모'];
 const fields={id:'ID',title:'제목',name:'이름',who:'담당',stage:'단계',state:'상태',status:'상태',details:'상세',type:'종류',plan:'계획',due:'기한',t:'제목',lot:'Lot',desc:'설명',links:'연결',note:'메모'};
 let app,storage,loaded=false,pending=[],writing=false,rows=null,loading=false,error='',filter='',actorFilter='',limit=50;
 const cutoff=()=>Date.now()-90*86400000;
 function visible(){return location.hash.split('/')[1]==='mod-history';}
 function fail(e){error='활동 이력 저장 실패 · '+e.message;console.warn(error);}
 function init(context){app=context;storage=miModuleStore('history',{...app,toast:()=>{}},MI_STORE);}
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
    if(!loaded){await storage.load();loaded=true;}
    rows=await storage.save(batch);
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
  const meta=x=>{if(!x)return null;const {key,steps,chunks,parts,...data}=x;return data;};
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
     const raw=cached(k);return raw?JSON.parse(raw):(await fetchPart(k)).v;
    }));
    return {...p,steps:parts.flatMap(v=>v.s)};
   }));
   return {prods};
  }catch(e){fail(e);return null;}
 }
 // 색인의 버전 충돌로 재시도할 때에도 최신 병합 결과에 보관 기준을 적용한다.
 function prune(items){
  const ranked=Array.from(items,([id,raw])=>[id,JSON.parse(raw).at]).reverse().sort((a,b)=>b[1]-a[1]);
  ranked.forEach(([id,at],i)=>{if(i>=500||at<cutoff())items.delete(id);});
 }
 return {init,products,request,moduleItem,fail,priorProducts,prune,localRequests:(previous,next)=>safe(()=>compare(JSON.parse(previous),next,'id',request)),
  stage:(key,a,b)=>safe(()=>collect('스텝',key,key,{stage:a},{stage:b},[key]))};
})();
