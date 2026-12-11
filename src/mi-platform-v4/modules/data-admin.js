/* 앱 페이지 범위의 저장 관리. 목록과 백업은 관리 화면에서만 읽는다. */
(function(){
'use strict';
const vault='mi.admin.backups', limit=32768, budget=1024*1024;
const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const encode=encodeURIComponent;
const routePattern=/^mi\.module\.([a-z][a-z0-9-]*)$/;
const internal=k=>/^mi\.(?:entity\.|part\.|module\.[\w-]+\.)/.test(k);
const typeName={entity:'항목 페이지',property:'속성',page:'하위 페이지',comment:'댓글',label:'라벨'};
function need(ok,message){if(!ok)throw Error(message);}
function object(v){return v!==null&&typeof v==='object'&&!Array.isArray(v);}
function unique(rows,field){
 return Array.isArray(rows)&&rows.every(r=>object(r)&&typeof r[field]==='string'&&r[field])&&new Set(rows.map(r=>r[field])).size===rows.length;
}
function validate(row,v){
 const k=row.key;
 if(row.kind==='entity')need(object(v)&&v.id===k,'항목 id를 유지하세요');
 else if(row.kind==='label')need(typeof v==='string'&&/^[^\s/#?]+$/.test(v),'라벨 이름을 확인하세요');
 else if(row.kind!=='property')need(object(v)&&typeof v.title==='string'&&(row.kind==='comment'||v.title.trim())&&typeof v.body==='string','제목·본문 형식을 확인하세요');
 else if(/^mi\.module\.[\w-]+$/.test(k))need(unique(v,'id'),'고유한 문자열 id가 있는 항목 배열이 필요합니다');
 else if(/^mi\.(jr|pref)\.[\w-]+$/.test(k)){
  need(object(v)&&object(v.d)&&Object.values(v.d).every(x=>typeof x==='string'),'개인 데이터의 d에는 문자열 값을 넣으세요');
  if(k.startsWith('mi.jr.'))for(const [name,value] of Object.entries(v.d))if(['jr','todos','noteTree'].includes(name)){
   const item=JSON.parse(value);
   need(name==='jr'?object(item)&&Object.values(item).every(lines=>Array.isArray(lines)&&lines.every(object)):Array.isArray(item)&&item.every(object),'일지·할 일 목록 형식을 확인하세요');
  }
 }else if(k==='mi.data.idx'){
  need(object(v)&&Array.isArray(v.mods)&&Number.isSafeInteger(v.seq)&&unique(v.prods,'key')&&v.prods.every(p=>typeof p.id==='string'&&unique(p.steps,'key')&&p.steps.every(s=>Array.isArray(s.r))),'제품·스텝 형식을 확인하세요');
 }else if(k==='mi.versionAudience')need(Array.isArray(v)&&v.every(x=>typeof x==='string'),'이름의 문자열 배열이 필요합니다');
 else if(row.version)need((v===null?'null':Array.isArray(v)?'array':typeof v)===(row.value===null?'null':Array.isArray(row.value)?'array':typeof row.value),'기존 JSON 자료형을 확인하세요');
}
function backend(ctx){
 const st=MI_STORE,api='/rest/api/content',root=api+'/'+encode(st.s.pid),call=(...args)=>st.http(...args);
 const prefix='mi-module:'+location.pathname+':'+(ctx.plain?'plain:':'demo:');
 const local=k=>JSON.parse(localStorage.getItem(prefix+k));
 async function pages(path){
  const rows=[];
  for(let start=0;;){
   const r=await call('GET',path+(path.includes('?')?'&':'?')+'limit=100&start='+start);
   need(Array.isArray(r.results),'목록 응답을 확인하세요');
   rows.push(...r.results);
   if(!r._links?.next||!r.results.length)return rows;
   start+=r.results.length;
  }
 }
 async function write(k,v,n){
  need(bytes(v)<=limit,'속성 값이 32 KiB를 넘습니다');
  if(ctx.hosted)return n?call('PUT',root+'/property/'+encode(k),{key:k,value:v,version:{number:n+1}}):call('POST',root+'/property',{key:k,value:v});
  need((local(k)?.n||0)===n,'저장 버전 충돌');
  localStorage.setItem(prefix+k,JSON.stringify({n:n+1,v,time:new Date().toISOString()}));
 }
 async function drop(k){
  if(ctx.hosted)return st.propDelete(encode(k));
  localStorage.removeItem(prefix+k);
 }
 async function raw(){
  if(!ctx.hosted){
   if(!ctx.plain&&!localStorage.getItem(prefix+'admin-seeded')){
    if(!local('mi.example'))await write('mi.example',{메모:'합성 검사 기록'},0);
    if(!local('mi.jr.demo'))await write('mi.jr.demo',{d:{jr:'{}'}},0);
    localStorage.setItem(prefix+'admin-seeded','1');
   }
   return new Map(Object.keys(localStorage).filter(k=>k.startsWith(prefix+'mi.')).map(k=>[k.slice(prefix.length),JSON.parse(localStorage.getItem(k))]));
  }
  await ctx.connection;
  need(st.s.mode==='online','페이지 저장소에 연결한 뒤 다시 여세요');
  const map=new Map();
  for(let p of await pages(root+'/property?expand=content,version,value')){
   if(!p.key.startsWith('mi.'))continue;
   if(!p.version||!Object.hasOwn(p,'value'))p=await call('GET',root+'/property/'+encode(p.key));
   map.set(p.key,{n:p.version.number,v:p.value,owner:p.version.by?.displayName,actor:p.version.by?.username||p.version.by?.userKey,time:p.version.when});
  }
  return map;
 }
 function unpack(map){
  const hidden=new Set(),rows=[];
  for(const [key,p] of map){
   let value=p.v;
   if(internal(key)||routePattern.test(key)&&value?.entity)continue;
   const parts=[];
   function take(k){
    need(map.has(k),'조각 누락 · '+k);
    parts.push(k);hidden.add(k);return map.get(k).v;
   }
   if((/^mi\.module\.[\w-]+$/.test(key)||key===vault)&&object(value)){
    if(value.empty)value=[];
    else if(value.v===3&&Array.isArray(value.segs)){
     // 활동 이력 묶음: 묶음마다 조각을 이어 붙인다.
     const out=[];
     for(const seg of value.segs){
      need(/^\w+$/.test(seg.tag)&&Number.isSafeInteger(seg.count)&&seg.count>0&&seg.count<=map.size,'잘못된 모듈 색인 · '+key);
      const dec=new TextDecoder('utf-8',{fatal:true}),pieces=[];
      for(let i=0;i<seg.count;i++)pieces.push(dec.decode(Uint8Array.from(atob(take(key+'.'+seg.tag+'.'+i)),c=>c.charCodeAt(0)),{stream:true}));
      out.push(...JSON.parse(pieces.join('')+dec.decode()));
     }
     value=out;
    }else {
     need(/^\w+$/.test(value.tag)&&Number.isSafeInteger(value.count)&&value.count>0&&value.count<=map.size,'잘못된 모듈 색인 · '+key);
     const dec=new TextDecoder('utf-8',{fatal:true}),pieces=[];
     for(let i=0;i<value.count;i++)pieces.push(dec.decode(Uint8Array.from(atob(take(key+'.'+value.tag+'.'+i)),c=>c.charCodeAt(0)),{stream:true}));
     value=JSON.parse(pieces.join('')+dec.decode());
    }
   }else if(/^mi\.jr\.[\w-]+$/.test(key)&&value?.parts){
    need(Number.isSafeInteger(value.parts)&&value.parts>0&&value.parts<=map.size&&/^[\w-]+$/.test(value.generation),'잘못된 일지 색인');
    value=JSON.parse(Array.from({length:value.parts},(_,i)=>take(key+'.'+value.generation+'.'+i)).join(''));
   }else if(key==='mi.data.idx'&&value?.prods){
    value={...value,prods:value.prods.map(({chunks,parts:count,...p})=>{
     need(chunks||!count||(Number.isSafeInteger(count)&&count>0&&count<=map.size),'잘못된 제품 색인');
     const keys=chunks||Array.from({length:count||1},(_,i)=>p.key+(i?'.'+i:''));
     return {...p,steps:keys.flatMap(k=>{const v=take('mi.data.p.'+k);need(Array.isArray(v?.s),'잘못된 스텝 조각');return v.s;})};
    })};
   }
   const person=/^mi\.(?:jr|pref)\.([\w-]+)$/.exec(key)?.[1];
   rows.push({kind:'property',key,value,parts,person,retained:routePattern.test(key)&&p.v?.retained,version:p.n,owner:person?(p.actor&&userKey(p.actor)===person?p.owner||person:person):p.owner||'',time:p.time||''});
  }
  return rows.filter(r=>!hidden.has(r.key));
 }
 async function property(row,value,remove=false){
  // 제품 페이지(v3)의 제품·스텝은 앱 저장 경로로 쓴다(조각 위치·이전 판·본문 반영을 함께 처리).
  if(ctx.hosted&&row.key==='mi.data.idx'&&!remove&&(await st.propGet('mi.data.idx')).v?.v===3){await MI_IMPORT.save(st,value,row.version);return;}
  const key=row.key,tag=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),staged=[];
  async function piece(k,v){await write(k,v,0);staged.push(k);}
  let publishing=false;
  try{
   let head=value;
   if(!remove){
    if(/^mi\.module\.[\w-]+$/.test(key)||key===vault){
     const data=new TextEncoder().encode(JSON.stringify(value));
     for(let i=0;i<data.length;i+=22000)await piece(key+'.'+tag+'.'+staged.length,btoa(String.fromCharCode(...data.subarray(i,i+22000))));
     head={count:staged.length,tag,...(row.retained?{retained:true}:{})};
    }else if(/^mi\.jr\.[\w-]+$/.test(key)&&bytes(value)>limit){
     const data=JSON.stringify(value);
     for(let i=0;i<data.length;){
      let s=data.slice(i,i+16000);
      while(bytes(s)>limit)s=s.slice(0,Math.ceil(s.length/2));
      await piece(key+'.'+tag+'.'+staged.length,s);i+=s.length;
     }
     head={generation:tag,parts:staged.length};
    }else if(key==='mi.data.idx'){
     head={...value,prods:[]};
     for(const {steps,...p} of value.prods){
      const chunks=[];let batch=[],size=bytes({s:[]});
      async function flush(){
       const id=tag+'.'+staged.length;
       await piece('mi.data.p.'+id,{s:batch});chunks.push(id);batch=[];size=bytes({s:[]});
      }
      for(const s of steps){if(batch.length&&size+bytes(s)+1>limit)await flush();batch.push(s);size+=bytes(s)+1;}
      await flush();head.prods.push({...p,chunks});
     }
    }
    need(bytes(head)<=limit,'색인 또는 속성이 32 KiB를 넘습니다');
   }
   publishing=true;
   if(remove&&row.retained)await write(key,{empty:true,retained:true},row.version);
   else if(remove)await drop(key);else await write(key,head,row.version);
  }catch(e){
   if(!publishing||e.status===409||e.status===400)for(const k of staged)await drop(k);
   throw e;
  }
  if(!row.retained)for(const k of row.parts||[])await drop(k);
 }
 function localContents(){
  const saved=local('admin-content');
  if(saved)return saved;
  if(ctx.plain)return [];
  const sample=(kind,key,value,extra={})=>({kind,key,value,owner:'합성 담당자',version:1,time:'',...extra});
  return [sample('page','101',{title:'합성 검사 요청',body:'<p>합성 요청 본문</p>'},{labels:['mi-req']}),
   sample('page','102',{title:'합성 월간 일지 사본',body:'<p>합성 일지</p>'},{source:'mi.jr.demo'}),
   sample('comment','103',{title:'합성 의견',body:'<p>검사 의견</p>'}),sample('label','mi-demo','mi-demo')];
 }
 async function contents(){
  if(!ctx.hosted)return localContents();
  const rows=[],expand='?expand=version,history,body.storage,metadata.labels';
  async function children(parent,scope){
   for(const p of await pages(api+'/'+encode(parent)+'/child/page'+expand)){
    const labels=(p.metadata?.labels?.results||[]).map(l=>l.name);
    const journal=labels.includes('mi-journal'),step=p.title==='스텝·MI 포인트 · '+st.s.pid||scope==='step'&&p.title.endsWith(']')&&p.title.includes(' · [MI '+st.s.pid+' ');
    if(!journal&&!step&&!(scope==='root'&&labels.some(l=>['mi-req','mi-diag'].includes(l))))continue;
    const person=journal&&/\(([^()]+)\) · [^·]+$/.exec(p.title)?.[1];
    const source=step?'mi.data.idx':journal?(person?'mi.jr.'+person:'notes'):'';
    let item;
    if(!source){
     try{item=(await call('GET',api+'/'+encode(p.id)+'/property/mi.item')).value;}
     catch(e){if(e.status!==404)throw e;}
    }
    rows.push(contentRow(p,'page',{parent,labels,source,item}));
    if(step||journal)await children(p.id,step?'step':'journal');
   }
  }
  function contentRow(p,kind,extra){
   need(typeof p.body?.storage?.value==='string'&&p.version?.number,'본문이나 버전이 누락됐어요');
   return {kind,key:String(p.id),value:{title:p.title||'',body:p.body.storage.value},version:p.version.number,
    owner:p.history?.createdBy?.displayName||p.version.by?.displayName||'',time:p.version.when||'',...extra};
  }
  await children(st.s.pid,'root');
  for(const p of await pages(root+'/child/comment'+expand+'&depth=all'))rows.push(contentRow(p,'comment',{parent:st.s.pid}));
  for(const l of await pages(root+'/label'))rows.push({kind:'label',key:l.name,value:l.name,prefix:l.prefix||'global',version:1,owner:l.owner||'',time:''});
  return rows;
 }
 async function list(){
  const map=await raw();
  // 제품 페이지(v3): 스텝 조각은 제품 페이지 속성에 있다. 같은 이름으로 모아 목록과 함께 펼친다.
  const idx=map.get('mi.data.idx')?.v;
  if(ctx.hosted&&idx?.v===3)for(const p of idx.prods||[])if(p.page)for(const k of p.chunks||[]){
   const r=await st.propGetOn(p.page,'mi.data.p.'+k);
   if(r.n)map.set('mi.data.p.'+k,{n:r.n,v:r.v,remote:p.page});
  }
  const props=unpack(map),content=await contents(),entities=[];
  const active=new Map();
  if(ctx.hosted)for(const [key,p] of map){
   const type=routePattern.exec(key)?.[1];
   if(!type||!p.v?.entity)continue;
   const repo=openRepo(type,ctx);
   for(const r of await repo.summary(true))entities.push({kind:'entity',type,key:r.id,page:r.page,
    title:r.title,version:r.revision,epoch:r.epoch,deleted:r.deleted});
   active.set(type,p.v.entity.epoch);
  }
  const names=new Map();
  for(const page of content){
   const name=/^일지 [\d-]+ · (.+) \(([\w-]+)\) · /.exec(page.value?.title||'');
   if(page.source&&name)names.set(name[2],name[1]);
  }
  for(const p of props)if(p.person&&names.has(p.person))p.owner=names.get(p.person);
  return Object.assign(props.concat(content,entities),{active});
 }
 async function mutate(row,v,remove){
  if(row.kind==='entity'){
   const edits=new Map([[row.key,remove?undefined:JSON.stringify(v)]]);
   return openRepo(row.type,ctx).save(row.epoch,new Map([[row.key,row.raw]]),edits,new Map([[row.key,row.version||undefined]]));
  }
  if(row.kind==='property')return property(row,v,remove);
  if(!ctx.hosted){
   const contents=localContents(),current=find(contents,row);
   need((current?.version||0)===row.version,'저장 버전 충돌');
   const next=contents.filter(r=>r!==current);
   if(!remove)next.push({...row,key:row.kind==='label'?v:row.key,value:v,version:row.version+1,time:new Date().toISOString()});
   localStorage.setItem(prefix+'admin-content',JSON.stringify(next));return;
  }
  if(row.kind==='label'){
   if(!remove)await call('POST',root+'/label',[{prefix:row.prefix||'global',name:v}]);
   if(row.version)await call('DELETE',root+'/label?name='+encode(row.key));
  }else{
   const path=api+'/'+encode(row.key);
   if(remove){
    if(row.kind==='page')need(!(await pages(path+'/child/page')).length,'하위 페이지가 있는 페이지는 삭제할 수 없어요');
    await call('DELETE',path);
   }else{
    const payload={type:row.kind,title:v.title,body:{storage:{value:v.body,representation:'storage'}}};
    if(row.version)await call('PUT',path,{...payload,version:{number:row.version+1}});
    else if(row.kind==='comment')await call('POST',api,{...payload,container:{id:st.s.pid,type:'page'}});
    else{
     const metadata={labels:(row.labels||[]).map(name=>({prefix:'global',name}))};
     if(row.item)metadata.properties={'mi.item':{value:row.item}};
     await call('POST',api,{...payload,space:{key:st.s.space},ancestors:[{id:st.s.pid}],metadata});
    }
   }
  }
 }
 return {list,mutate,property};
}
let rows=null,loading=false,error='',query='',kind='',busy=false,routeBound=false,generation=0;
function openRepo(type,ctx){return MI_ENTITY.open(type,MI_ENTITY.types[type]||MI_ENTITY.contentTypes[type]||type,MI_STORE,ctx.toast);}
async function hydrate(ctx,list){
 const groups=new Map();
 for(const r of list)if(r.kind==='entity'&&!r.deleted&&r.version){
  if(!groups.has(r.type))groups.set(r.type,[]);
  groups.get(r.type).push(r);
 }
 for(const [type,items] of groups){
  const repo=openRepo(type,ctx),route=await repo.settled();
  need(route.v?.entity,'저장 경로가 바뀌었어요');
  const view=await repo.snapshot(route,new Set(items.map(r=>r.key)));
  for(const r of items){
   need(view.epoch===r.epoch&&view.versions.get(r.key)===r.version,'항목이 변경됐어요. 다시 불러오세요');
   r.raw=view.items.get(r.key);r.value=JSON.parse(r.raw);
  }
 }
}
const identity=r=>JSON.stringify([r.kind,r.kind==='entity'?r.type:null,r.key]);
const display=r=>r.kind==='entity'?r.type+' · '+r.key:r.key;
const find=(list,r)=>list.find(x=>identity(x)===identity(r));
const ordinary=r=>r.kind!=='property'||(!internal(r.key)&&r.key!==vault&&!r.key.startsWith(vault+'.'));
function snapshot(r){
 const {kind,key,value,version,owner,time,source,labels,prefix,item}=r;
 return {kind,key,value,version,owner,time,source,labels,prefix,item,...(kind==='entity'?{type:r.type}:{})};
}
function changes(before,after){
 const lines=[];
 function walk(a,b,path){
  if(equal(a,b)||lines.length>=80)return;
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
   for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],path+'/'+k);
  }else lines.push(path+'  '+(JSON.stringify(a)??'(없음)')+' → '+(JSON.stringify(b)??'(삭제)'));
 }
 walk(before,after,'');return lines.join('\n')+(lines.length>=80?'\n… 변경 80개까지 표시':'');
}
async function refresh(ctx){
 const request=++generation;
 loading=true;error='';
 try{
  if(ctx.hosted)await ctx.connection;
  const result=await backend(ctx).list();
  if(request===generation)rows=result;
 }catch(e){if(request===generation){rows=[];error=e.message;}}
 finally{if(request===generation){loading=false;ctx.render(true);}}
}
function btn(ctx,text,action,primary=false){
 return '<button class="btn'+(primary?' pri':'')+'"'+ctx.A(ctx.action(action))+'>'+ctx.esc(text)+'</button>';
}
function modal(ctx,title,body,footer,after){
 ctx.openModal('<div class="m-h"><h2>'+ctx.esc(title)+'</h2></div><div class="m-b">'+body+
 '<p role="alert" data-admin-error></p></div><div class="m-f"><button class="btn"'+ctx.A('closemodal')+'>닫기</button>'+footer+'</div>',after);
}
function safeAction(box,fn){
 return async()=>{
  if(busy)return;
  busy=true;
  try{await fn();}catch(e){box.querySelector('[data-admin-error]').textContent=e.message;}
  finally{busy=false;}
 };
}
function userKey(user){return String(user||'anon').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'anon';}
function personKey(){return userKey(MI_STORE.s.user);}
function ownerPrompt(r){
 const person=r.kind==='property'&&/^mi\.(?:pref|jr)\.([\w-]+)$/.exec(r.key)?.[1];
 return person&&person!==personKey()?(r.owner&&r.owner!==person?r.owner+' ('+person+')':person):'';
}
async function commit(ctx,row,value,remove){
 const db=backend(ctx),current=await db.list(),actual=find(current,row);
 if(row.kind==='entity'){
  need(current.active.get(row.type)===row.epoch,'저장 경로가 바뀌었어요');
  if(actual)await hydrate(ctx,[actual]);
 }else if(row.kind==='property')need(!current.active.has(routePattern.exec(row.key)?.[1]),'이미 항목 페이지로 전환됐어요');
 need(!row.source&&!actual?.source&&ordinary(row),'원본을 고치세요');
 need((actual?.version||0)===row.version&&(!actual||equal(row.value,actual.value)),'버전 충돌 · 다시 불러와 변경 내용을 확인하세요');
 if(!remove)validate(row,value);
 if(row.kind==='property'&&/^mi\.(?:jr|pref)\./.test(row.key)&&row.key.split('.')[2]===personKey())need(!MI_STORE.s.dirty,'대기 중인 개인 편집을 먼저 동기화하세요');
 if(row.kind==='label'&&!remove)need(!current.some(r=>r.kind==='label'&&r.key===value),'같은 이름의 라벨이 있습니다');
 if(actual&&!actual.deleted){
  const v=current.find(r=>r.kind==='property'&&r.key===vault)||{key:vault,version:0,value:[]};
  const entry={at:new Date().toISOString(),row:snapshot(actual)};
  if(row.kind==='label'&&!remove)entry.renamed=value;
  const entries=[entry,...v.value].slice(0,40);
  while(entries.length>1&&bytes(entries)>budget)entries.pop();
  need(bytes(entries)<=budget,'한 항목이 백업 용량 1 MiB를 넘어서 변경을 중단했어요');
  await db.property(v,entries);
 }
 // DELETE와 라벨 API에는 버전 조건이 없으므로 백업 후 대상 상태를 다시 읽는다.
 if(actual&&row.kind!=='entity'&&(remove||row.kind==='label')){
  const checked=find(await db.list(),row);
  need(checked&&checked.version===row.version&&equal(checked.value,row.value),'백업 후 대상이 변경됐어요');
 }
 await db.mutate(actual||row,value,remove);
 if(row.kind==='property'&&ctx.hosted&&/^mi\.(jr|pref)\./.test(row.key)&&row.key.split('.')[2]===personKey()){
  for(const k of Object.keys(actual?.value?.d||{}))if(!Object.hasOwn(value?.d||{},k))localStorage.removeItem('mi4.'+k);
 }
}
function finish(ctx){ctx.closeModal();MI_STORE.s.reloading=true;location.reload();}
function confirmChange(ctx,r,v,remove){
 const other=ownerPrompt(r);
 if(!other&&!remove)return true;
 return confirm([other?other+'님의 개인 데이터입니다.':'',r.key+(remove?' 항목을 삭제할까요?':' 변경을 저장할까요?')].filter(Boolean).join('\n'));
}
function editor(ctx,r){
 const prop=['property','entity'].includes(r.kind),content=['page','comment'].includes(r.kind);
 const input=(label,name,value,multi)=>'<label>'+label+(multi?'<textarea rows="12"':'<input')+' class="inp" style="width:100%" data-field="'+name+'"'+(multi?'>'+ctx.esc(value)+'</textarea>':' value="'+ctx.esc(value)+'">')+'</label>';
 const fields=content?input('제목','title',r.value.title,false)+input('본문 (Confluence 저장 형식)','body',r.value.body,true):
  input(prop?'JSON 값':'라벨 이름','value',prop?JSON.stringify(r.value,null,2):r.value,prop);
 modal(ctx,display(r),fields+'<pre data-diff style="white-space:pre-wrap;overflow-wrap:anywhere"></pre>',
  '<button class="btn" data-delete>삭제</button><button class="btn" data-review>변경 요약</button><button class="btn pri" data-save disabled>저장</button>',box=>{
   const field=k=>box.querySelector('[data-field="'+k+'"]').value,save=box.querySelector('[data-save]');
   let draft;
   for(const input of box.querySelectorAll('[data-field]'))input.oninput=()=>{save.disabled=true;box.querySelector('[data-diff]').textContent='';};
   box.querySelector('[data-review]').onclick=safeAction(box,async()=>{
    draft=content?{title:field('title'),body:field('body')}:prop?JSON.parse(field('value')):field('value');
    validate(r,draft);const diff=changes(r.value,draft);
    box.querySelector('[data-diff]').textContent=diff||'변경 없음';box.querySelector('[data-admin-error]').textContent='';
    save.disabled=!diff;
   });
   save.onclick=safeAction(box,async()=>{
    if(!confirmChange(ctx,r,draft,false))return;
    await commit(ctx,r,draft,false);finish(ctx);
   });
   box.querySelector('[data-delete]').onclick=safeAction(box,async()=>{
    if(!confirmChange(ctx,r,null,true))return;
    await commit(ctx,r,null,true);finish(ctx);
   });
  });
}
function destination(saved){
 need(object(saved)&&Object.hasOwn(typeName,saved.kind)&&typeof saved.key==='string'&&Object.hasOwn(saved,'value'),'잘못된 복원 항목');
 const existing=find(rows,saved);
 if(saved.kind==='entity')need(rows.active.has(saved.type),'대상 유형을 항목 페이지로 전환한 뒤 복원하세요 · '+saved.type);
 if(saved.kind==='property')need(!rows.active.has(routePattern.exec(saved.key)?.[1]),'전환된 유형의 원본 색인은 복원할 수 없어요');
 if(existing)return existing;
 need(ordinary(saved),'복구 기록 키는 예약되어 있습니다');
 if(saved.kind==='page'&&!saved.source)need(Array.isArray(saved.labels)&&saved.labels.every(l=>typeof l==='string')&&saved.labels.some(l=>['mi-req','mi-diag'].includes(l)),'앱이 만든 하위 페이지만 복원할 수 있습니다');
 if(saved.kind==='property')need(/^mi\.[^/\\?#\s]+$/.test(saved.key)&&!saved.key.includes('..'),'속성 키를 확인하세요');
 if(['page','comment'].includes(saved.kind))need(/^\d+$/.test(saved.key),'콘텐츠 번호를 확인하세요');
 return {...snapshot(saved),version:0,value:undefined,epoch:rows.active.get(saved.type)};
}
async function restore(ctx,entries,rename){
 const ids=new Set();
 const targets=entries.map(e=>rename||destination(e));
 await hydrate(ctx,targets);
 const candidates=entries.map((e,i)=>{
  const r=targets[i],id=identity(r);need(!ids.has(id),'중복 복원 항목');ids.add(id);
  const skip=r.source||!ordinary(r);
  if(!skip)validate(r,e.value);
  return {r,v:e.value,diff:skip?'원본을 고치세요':changes(r.value,e.value),skip};
 });
 const html=candidates.map(({r,diff,skip},i)=>'<details><summary><label><input type="checkbox" value="'+i+'"'+(!diff||skip?' disabled':'')+'>'+ctx.esc(typeName[r.kind]+' · '+display(r))+'</label></summary><pre style="white-space:pre-wrap">'+ctx.esc(diff||'변경 없음')+'</pre></details>').join('');
 modal(ctx,'복원 미리보기',html,'<button class="btn pri" data-restore>선택 복원</button>',box=>{
  box.querySelector('[data-restore]').onclick=safeAction(box,async()=>{
   const selected=[...box.querySelectorAll('input:checked')];need(selected.length,'항목을 선택하세요');
   const people=new Set(selected.map(i=>ownerPrompt(candidates[i.value].r)).filter(Boolean));
   if(!confirm([...people].join(', ')+(people.size?'님의 개인 데이터 포함 · ':'')+selected.length+'개를 복원할까요?'))return;
   let completed=0;
   try{
    for(const input of selected){
     const {r,v}=candidates[input.value];await commit(ctx,r,v,false);
     input.checked=false;input.disabled=true;completed++;
    }
   }catch(e){
    if(completed){
     const onClose=new MutationObserver(()=>{
      if(!box.classList.contains('on')){onClose.disconnect();MI_STORE.s.reloading=true;location.reload();}
     });
     onClose.observe(box,{attributes:true,attributeFilter:['class']});
     throw Error(completed+'개 복원 완료 · '+e.message);
    }
    throw e;
   }
   finish(ctx);
  });
 });
}
function render(ctx){
 if(!routeBound){
  routeBound=true;
  window.addEventListener('hashchange',()=>{
   if(location.hash.split('/')[1]!==ctx.route){generation++;rows=null;loading=false;}
  });
 }
 if(rows===null&&!loading)refresh(ctx);
 const list=(rows||[]).map((r,i)=>({r,i})).filter(({r})=>ordinary(r)&&(!kind||r.kind===kind)&&[r.key,r.type,r.title,r.owner,r.value?.title].join(' ').toLowerCase().includes(query.toLowerCase()));
 return '<section class="panel" data-admin><h1>저장 데이터</h1><div class="row-f">'+
 '<input class="inp" aria-label="저장 데이터 검색" placeholder="이름·소유자 검색" value="'+ctx.esc(query)+'"><select aria-label="종류">'+
 [['','전체 종류'],...Object.entries(typeName)].map(([k,l])=>'<option value="'+k+'"'+(kind===k?' selected':'')+'>'+l+'</option>').join('')+
 '</select>'+btn(ctx,'검색','filter')+btn(ctx,'새로고침','refresh')+btn(ctx,'백업 기록','backups')+btn(ctx,'전체 내보내기','export')+btn(ctx,'가져오기','import')+MI_NEWHIRE.libraryButton('콘텐츠 · 엑셀 붙여넣기')+'</div>'+
 (loading?'불러오는 중…':error?'<p role="alert">'+ctx.esc(error)+'</p>':'<table class="tbl"><thead><tr>'+['이름','종류','소유자','크기','버전','수정 시각'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
 list.map(({r,i})=>'<tr><td>'+(r.kind==='entity'?
  (r.deleted?'삭제됨 · '+ctx.esc(display(r)):btn(ctx,display(r),'edit:'+i))+' '+ctx.esc(r.title||'')+
  ' <a target="_blank" rel="noopener" href="'+ctx.esc((MI_STORE.s.base||'')+'/pages/viewpage.action?pageId='+encode(r.page))+'">페이지 열기</a> '+btn(ctx,'직전 값 복원','previous:'+i):btn(ctx,(r.kind==='page'||r.kind==='comment')&&r.value.title||r.key,'edit:'+i))+(r.source?' · 원본을 고치세요':'')+'</td><td>'+typeName[r.kind]+'</td><td>'+ctx.esc(r.owner||'—')+'</td><td>'+(r.kind==='entity'?'—':bytes(r.value)+' B')+'</td><td>'+(r.kind==='label'?'—':ctx.esc(String(r.version)))+'</td><td>'+ctx.esc(r.time||'—')+'</td></tr>').join('')+'</tbody></table>'+(!list.length?'<p>표시할 데이터가 없습니다.</p>':''))+'</section>';
}
MI_MODULES.register({id:'data-admin',label:'저장 데이터',icon:'layers',render,
 async action(ctx,action,node){
  try{
   if(action==='refresh')return refresh(ctx);
   if(action==='filter'){
    const panel=node.closest('[data-admin]');query=panel.querySelector('input').value;kind=panel.querySelector('select').value;ctx.render(true);return;
   }
   need(rows&&!loading&&!error,'목록을 먼저 불러오세요');
   if(action.startsWith('edit:')){
    const row=rows[Number(action.slice(5))];
    if(row.kind==='entity')await hydrate(ctx,[row]);
    if(!row.source)return editor(ctx,row);
    const source=rows.find(r=>r.kind==='property'&&r.key===row.source);
    modal(ctx,'원본을 고치세요','<p>'+ctx.esc(row.value.title)+'</p><pre class="admin-copy">'+ctx.esc(row.value.body)+'</pre>',source?btn(ctx,'원본 열기','edit:'+rows.indexOf(source)):'<button class="btn"'+ctx.A(row.source==='mi.data.idx'?'go:overview':'go:notes')+'>원본 화면 열기</button>');
   }else if(action.startsWith('previous:')){
    const row=rows[Number(action.slice(9))];
    if(!confirm(display(row)+' 항목의 직전 값을 복원할까요?'))return;
    await openRepo(row.type,ctx).restore(row.key,{epoch:row.epoch,revision:row.version});finish(ctx);
   }else if(action==='export'){
    const fresh=await backend(ctx).list(),items=fresh.filter(r=>ordinary(r)&&!r.deleted);
    await hydrate(ctx,items);
    const blob=new Blob([JSON.stringify({format:'mi-admin-1',items:items.map(snapshot),backups:fresh.find(r=>r.kind==='property'&&r.key===vault)?.value||[]},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mi-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   }else if(action==='import'){
    modal(ctx,'JSON 가져오기','<input type="file" accept=".json,application/json">','',box=>{
     const file=box.querySelector('input');
     file.onchange=safeAction(box,async()=>{
      const data=JSON.parse(await file.files[0].text());need(data.format==='mi-admin-1'&&Array.isArray(data.items),'지원하지 않는 파일입니다');await restore(ctx,data.items);
     });
    });
   }else if(action==='backups'){
    const records=rows.find(r=>r.kind==='property'&&r.key===vault)?.value||[];
    modal(ctx,'백업 기록',records.map((e,i)=>'<p>'+ctx.esc(e.at)+' '+btn(ctx,display(e.row),'undo:'+i)+'</p>').join('')||'백업 기록이 없습니다.','');
   }else if(action.startsWith('undo:')){
    const record=rows.find(r=>r.kind==='property'&&r.key===vault).value[Number(action.slice(5))];
    const renamed=record.renamed&&rows.find(r=>r.kind==='label'&&r.key===record.renamed);
    await restore(ctx,[record.row],renamed);
   }
  }catch(e){ctx.toast(e.message);}
 }
});
})();
