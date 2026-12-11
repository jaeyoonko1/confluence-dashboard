/* Confluence 항목 페이지 저장소 */
const MI_ENTITY = (() => {
 'use strict';
 const types={issues:'이슈',evals:'평가',cases:'결함 사례',vendor:'설비사',knowledge:'지식',learn:'공부',
  structure:'구조',trends:'추이',requester:'요청자',drafts:'초안'};
 // 활동 이력은 항목 페이지를 쓰지 않는다(history.js 묶음 저장). 옛 항목 페이지 이력은 MI_ENTITY.open('history') 로 읽어 옮긴다.
 const contentTypes={term:'용어',exit:'셋업 끝 조건',tpl:'템플릿',faq:'FAQ'};
 function contentInfo(item){
  return {status:item.status||'초안',updated:item.updated||'',requested:item.body?0:Number(item.requested)||0,
   lastUsed:item.lastUsed||'',created:item.created||item.updated||''};
 }
 const fields={id:'항목 키',title:'제목',t:'제목',name:'이름',kind:'분류',type:'유형',owner:'담당',who:'담당',
  state:'상태',status:'상태',st:'상태',phase:'조치 단계',stage:'단계',severity:'심각도',product:'제품',p:'제품',step:'스텝',
  vendor:'설비사',equipment:'설비',due:'기한',date:'날짜',reply:'회신',result:'결과',cause:'원인',fix:'조치',
  ready:'준비',total:'전체',plan:'계획',actor:'변경자',op:'작업',scope:'대상',item:'대상 키',at:'기록 시각',
  body:'내용',memo:'메모',note:'메모',part:'파트',symptom:'증상',temp:'임시 조치',prevent:'재발 방지',evidence:'근거',
  conclusion:'결론',next:'다음 행동',need:'요청 내용',last:'마지막 회신일',follow:'다음 확인일',lot:'Lot',doi:'DOI',
  desc:'설명',tool:'설비',action:'조치',changes:'변경 내용',history:'이력',images:'이미지',links:'연결',steps:'스텝 목록',
  created:'등록일',updated:'수정일',account:'계정',board:'진행판',dateType:'날짜 유형',
  from:'요청자',requesterKey:'요청자 계정',s:'스텝',pk:'제품 키',sk:'스텝 키',eta:'진행 예정',why:'요청 사유'};
 const api='/rest/api/content', wait=ms=>new Promise(done=>setTimeout(done,ms));
 const conflict=e=>e.status===400||e.status===409;
 const random=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
 const xml=s=>String(s).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'')
  .replace(/&/g,'\x26amp;').replace(/</g,'\x26lt;').replace(/>/g,'\x26gt;').replace(/"/g,'\x26quot;').replace(/'/g,'\x26apos;');
 const compact=s=>Array.from(String(s).replace(/[\u0000-\u001f\\/:*?"<>|#&+%~{}\[\]^@]/g,' ').trim()).slice(0,70).join('');
 function checksum(s){
  let h=2166136261;
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
  return (h>>>0).toString(36);
 }
 function details(item,deleted,reportFields=false){
  const table=rows=>'<table><tbody>'+rows.join('')+'</tbody></table>';
  const label=k=>Object.hasOwn(fields,k)?fields[k]:k;
  function cell(v){
   if(v===null||v===undefined)return '—';
   if(reportFields&&typeof v==='string'&&/^https?:\/\//i.test(v))return '<a href="'+xml(v)+'">'+xml(v)+'</a>';
   if(typeof v!=='object')return xml(v).replace(/\r?\n/g,'<br/>');
   if(Array.isArray(v))return v.length?'<ol>'+v.map(x=>'<li>'+cell(x)+'</li>').join('')+'</ol>':'[]';
   const entries=Object.entries(v);
   return entries.length?table(entries.map(([k,x])=>row(label(k),x))):'{}';
  }
  const row=(k,v)=>'<tr><th>'+xml(k)+'</th><td>'+cell(v)+'</td></tr>';
  const main=[row('저장 상태',deleted?'삭제됨':'사용 중')],extra=[];
  for(const [key,v] of Object.entries(item)){
   if(reportFields||(Object.hasOwn(fields,key)&&typeof v!=='object'&&String(v).length<=200))main.push(row(label(key),v));
   else extra.push(row(label(key),v));
  }

  return '<ac:structured-macro ac:name="details"><ac:rich-text-body>'+table(main)+
   '</ac:rich-text-body></ac:structured-macro>'+(extra.length?table(extra):'');
 }
 const waiting=[];
 const projections=new Map();
 function flushViews(){
  for(const {flush} of projections.values())flush();
 }
 if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden')flushViews();
 });
 let running=0;
 async function limited(fn){
  if(running>=4)await new Promise(done=>waiting.push(done));else running++;
  try{return await fn();}finally{if(waiting.length)waiting.shift()();else running--;}
 }
 async function request(store,method,url,body){
  for(let i=0;;i++){
   try{return await limited(()=>store.http(method,url,body));}
   catch(e){if(e.status!==429||i===4)throw e;await wait(100*2**i);}
  }
 }
 function open(type,label,store,notice=console.warn,options={}){
  if(!/^[a-z][a-z0-9-]*$/.test(type))throw Error('저장 유형 오류');
  const content=Object.hasOwn(contentTypes,type);
  // 항목 페이지 제목은 별도로 정제한다. 용어 색인에는 S/N 등의 원래 표기를 보존한다.
  const indexTitle=value=>content?String(value):compact(value);
  const pid=()=>String(store.s.pid),routeKey=options.routeKey||'mi.module.'+type,tag=(content?'mi-':'mi-entity-')+type;
  const indexKey=e=>'mi.entity.index.'+type+'.'+e.epoch;
  const headKey=e=>content&&e.epoch==='1'?'mi.'+type:'mi.entity.'+String(e.epoch).replace(/_/g,'__').replace(/-/g,'_h');
  const call=(m,url,body)=>request(store,m,api+url,body);
  const cache=new Map();
  const copyKey='entity:'+type;
  let copyOwner,copyEpoch,copyRows;
  async function get(page,key,legacy){
   try{const p=await call('GET','/'+page+'/property/'+key);return {n:p.version.number,v:p.value};}
   catch(e){
    if(e.status===404&&legacy){
     const old=await get(page,legacy);
     return {n:0,v:old.v,legacyVersion:old.n};
    }
    if(MI_CACHE.denied(e.status)&&(key.startsWith('mi-entity-')||key.startsWith('mi.entity.')||key.startsWith('mi.part.')||key===routeKey)){
     cache.clear();copyRows=null;MI_CACHE.invalidate(copyKey);MI_CACHE.invalidate(routeKey==='mi.data.idx'?'products':routeKey);
    }
    if(e.status!==404)throw e;
    return {n:0,v:null};
   }
  }
  function readHead(page,e){
   const key=headKey(e);
   return get(page,key,key.startsWith('mi.entity.')?'mi-entity-'+e.epoch:null);
  }
  const readOwner=page=>get(page,'mi.entity.owner','mi-entity-owner');
  function put(page,key,v,n){
   const path='/'+page+'/property';
   return n?call('PUT',path+'/'+key,{key,value:v,version:{number:n+1}}):call('POST',path,{key,value:v});
  }
  async function pack(page,raw){
   const bytes=new TextEncoder().encode(raw),token=random(),count=Math.ceil(bytes.length/22000);
   let written=0;
   try{
    for(;written<count;written++)await put(page,'mi.part.'+token+'.'+written,btoa(String.fromCharCode(...bytes.subarray(written*22000,(written+1)*22000))),0);
   }catch(err){await release(page,{token,count:written});throw err;}
   return {token,count};
  }
  async function unpack(page,ref){
   if(typeof ref?.json==='string')return ref.json;
   if(!ref||!Number.isSafeInteger(ref.count)||ref.count<1||!/^\w+$/.test(ref.token))throw Error('저장 조각 색인 오류');
   const decoder=new TextDecoder('utf-8',{fatal:true}),pieces=[];
   for(let i=0;i<ref.count;i++){
    const {v}=await get(page,'mi.part.'+ref.token+'.'+i);
    if(typeof v!=='string')throw Error('저장 조각 누락 · '+page+' / '+i);
    pieces.push(decoder.decode(Uint8Array.from(atob(v),c=>c.charCodeAt(0)),{stream:true}));
   }
   return pieces.join('')+decoder.decode();
  }
  async function itemValue(page,raw){
   return new Blob([JSON.stringify(raw)]).size<=4096?{json:raw}:pack(page,raw);
  }
  async function release(page,ref){
   if(!ref?.token)return;
   for(let i=0;i<ref.count;i++){
    try{await call('DELETE','/'+page+'/property/mi.part.'+ref.token+'.'+i);}
    catch(err){if(err.status!==404)notice(label+' 이전 조각 정리 실패 · '+err.message);}
   }
  }
  async function pageFor(title,parent,itemKey,body,adopt){
   const query='?type=page&spaceKey='+encodeURIComponent(store.s.space)+'&title='+encodeURIComponent(title)+'&expand=ancestors,version,body.storage';
   const owner={dashboard:pid(),type,itemKey};
   for(let i=0;;i++){
    try{
     let page=(await call('GET',query)).results[0];
     if(!page&&adopt)page=await adopt({title,parent,owner,call,readOwner,put});
     const creating=!page;
     if(creating)page=await call('POST','',{type:'page',title,space:{key:store.s.space},ancestors:[{id:parent}],body:{storage:{representation:'storage',value:body}}});
     else if(String(page.ancestors?.at(-1)?.id)!==String(parent))throw Error('같은 제목의 페이지가 다른 위치에 있어요 · '+title);
     const {v}=await readOwner(page.id);
     if(!v&&(creating||page.body?.storage?.value===body))await put(page.id,'mi.entity.owner',owner,0);
     else if(v?.dashboard!==owner.dashboard||v?.type!==type||v?.itemKey!==itemKey)throw Error('다른 페이지가 이 제목을 사용 중이에요 · '+title);
     return page;
    }catch(e){if(!conflict(e)||i===4)throw e;await wait(40*2**i);}
   }
  }
  function updateBody(p,value){
   return call('PUT','/'+p.id,{type:'page',title:p.title,body:{storage:{representation:'storage',value}},version:{number:p.version.number+1,minorEdit:true}});
  }
  async function report(e,stagingVersion){
   const cql='label = "'+tag+'" AND label = "'+tag+'-v'+e.epoch+'" AND ancestor = '+e.list;
   const body='<ac:structured-macro ac:name="detailssummary"><ac:parameter ac:name="cql">'+xml(cql)+'</ac:parameter></ac:structured-macro>';
   for(let i=0;;i++){
    const page=await call('GET','/'+e.list+'?expand=version,body.storage');
    if(page.body.storage.value===body)return;
    const route=await get(pid(),routeKey);
    if(route.v?.entity?.epoch!==e.epoch&&route.n!==stagingVersion)return;
    try{await updateBody(page,body);return;}
    catch(err){if(!conflict(err)||i===4)throw err;}
   }
  }
  function itemPage(e,id,adopt){
   return pageFor('MI '+label+' · '+(compact(id)||'항목')+' · '+checksum(id)+' · '+pid(),e.list,id,'<p>항목 저장 중</p>',adopt);
  }
  // [항목 키, 페이지 ID, 개정 키, 한 줄 제목, 생성 순번, 일괄 저장 안의 순서, 삭제 여부]
  function entry(page,h){
   const row=[h.id,String(page),h.rev,h.title,h.order,h.pos,h.deleted];
   if(h.origin)row.push(h.origin);
   if(h.info){row[7]=h.origin||null;row.push(h.info);}
   return row;
  }
  async function children(e,heads=new Map()){
   const rows=[],key=headKey(e);
   const limit=options.bulkRead?200:100;
   const fetchPage=start=>call('GET','/'+e.list+'/child/page?expand=metadata.properties.'+key+'&limit='+limit+'&start='+start);
   let start=0;
   async function collect(result){
    for(const page of result.results){
     const h=page.metadata?.properties?.[key]?.value||(await readHead(page.id,e)).v;
     if(h){rows.push(entry(page.id,h));heads.set(String(page.id),h);}
    }
    start+=result.results.length;
    return result.results.length&&result._links?.next;
   }
   const pending=[];
   for(;;){
    const windowSize=options.bulkRead?Math.min(4,Math.max(1,Math.ceil(((e.count||0)-start)/limit))):1;
    while(pending.length<windowSize){
     const offset=start+pending.length*limit;
     // 작은 페이지를 강제하는 서버에서는 앞서 요청한 응답을 사용하지 않을 수 있다.
     pending.push(fetchPage(offset).then(result=>({result}),error=>({error})));
    }
    const {result,error}=await pending.shift();
    if(error)throw error;
    if(!await collect(result))break;
    if(result.results.length!==limit){
     while(await collect(await fetchPage(start))){}
     break;
    }
   }
   return rows.sort((a,b)=>a[4]-b[4]||a[5]-b[5]);
  }
  const signature=rows=>checksum(JSON.stringify(rows));
  async function writeIndex(e,rows,seq){
   const key=indexKey(e),raw=JSON.stringify(rows);
   const data=new Blob([raw]).size<30000?{rows}:{parts:await pack(pid(),raw)};
   for(let i=0;;i++){
    const old=await get(pid(),key);
    if(old.v?.seq>seq){
     const active=(await get(pid(),routeKey)).v?.entity;
     if(active?.epoch!==e.epoch||active.seq>seq)return;
    }
    try{await put(pid(),key,{seq,...data},old.n);await release(pid(),old.v?.parts);return;}
    catch(err){if(!conflict(err)||i===5)throw err;}
   }
  }
  async function index(e){
   const {v}=await get(pid(),indexKey(e));
   if(v?.seq===e.seq){
    let rows=v.rows;
    if(!rows&&v.parts){
     try{rows=JSON.parse(await unpack(pid(),v.parts));}
     catch(err){if(err.status)throw err;}
    }
    if(Array.isArray(rows)&&signature(rows)===e.sum)return rows;
   }
   const rows=await children(e);
   if(signature(rows)!==e.sum)throw Error('항목 목록과 저장 버전이 달라요. 다시 불러와 주세요');
   try{await writeIndex(e,rows,e.seq);}
   catch(err){
    if(err.status!==403)throw err;
    notice(label+' 목록을 복구해 표시했습니다. 색인 저장에는 페이지 편집 권한이 필요합니다.');
   }
   return rows;
  }
  async function project(e,page,stagingVersion){
   for(let i=0;;i++){
    const p=await call('GET','/'+page+'?expand=version,body.storage,metadata.labels');
    const head=await readHead(page,e),h=head.v;
    if(!h||(!i&&h.drawn===h.rev))return;
    const route=await get(pid(),routeKey);
    if(route.v?.entity?.epoch!==e.epoch&&route.n!==stagingVersion)return;
    const item=JSON.parse(await unpack(page,h.current||h.previous));
    if(type==='requests'&&h.origin){
     if(!item.t)item.t=h.origin.title;
     if(!item.requesterKey&&h.origin.creator)item.requesterKey=h.origin.creator;
    }
    const body=details(options.columns?options.columns(item):item,h.deleted,!!options.columns),wanted=h.deleted?tag+'-deleted':tag,other=h.deleted?tag:tag+'-deleted';
    try{
     if(p.body.storage.value!==body)await updateBody(p,body);
     const names=p.metadata?.labels?.results?.map(l=>l.name)||[];
     const add=[wanted,tag+'-v'+e.epoch].filter(name=>!names.includes(name));
     if(add.length)await call('POST','/'+page+'/label',add.map(name=>({prefix:'global',name})));
     if(names.includes(other))await call('DELETE','/'+page+'/label?name='+encodeURIComponent(other));
     await put(page,headKey(e),{...h,drawn:h.rev},head.n);
     return;
    }catch(err){if(!conflict(err)||i===4)throw err;}
   }
  }
  function schedule(e,page){
   const key=pid()+'/'+type+'/'+page;
   clearTimeout(projections.get(key)?.timer);
   const flush=()=>{
    clearTimeout(projections.get(key)?.timer);
    projections.delete(key);
    project(e,page).catch(err=>{cache.delete(page);notice(label+' 본문 반영 대기 · '+err.message);});
   };
   projections.set(key,{timer:setTimeout(flush,350),flush});
  }
  async function readItems(e,rows,heads=new Map()){
   if(!content&&!cache.size&&!heads.size&&rows.length>4)await children(e,heads);
   const lost=[];
   const pairs=await Promise.all(rows.map(async row=>{
    const [id,page,rev]=row,saved=cache.get(page);
    if(saved?.rev===rev)return [id,saved.value];
    // Confluence에서 항목 페이지를 지우거나 권한을 막으면 그 항목만 건너뛴다(유형 전체가 안 열리던 문제).
    let h=heads.get(page);
    if(!h){
     try{h=(await readHead(page,e)).v;}catch(err){if(err.status!==403&&err.status!==404)throw err;}
     if(!h&&!row[6]){lost.push(id);return [id,undefined];}
    }
    if(!h||h.rev!==rev||h.id!==id||h.deleted!==row[6])throw Error('항목 버전이 달라요 · '+id);
    const value=h.deleted?undefined:await unpack(page,h.current);
    if(value!==undefined&&JSON.parse(value).id!==id)throw Error('항목 키 오류 · '+id);
    cache.set(page,{rev,value,projected:h.drawn===rev});
    if(h.drawn!==rev)schedule(e,page);
    return [id,value];
   }));
   if(lost.length)notice(label+' 항목 '+lost.length+'건을 읽지 못해 건너뛰었어요(페이지 삭제·권한 제한) · '+lost.slice(0,3).join(', '));
   return new Map(pairs.filter(pair=>pair[1]!==undefined));
  }
  // CAS로 선점한 일괄 변경만 공개한다. 작성 탭이 닫히면 다음 독자가 같은 작업을 마친다.
  async function finish(route){
   const e=route.v.entity,tx=JSON.parse(await unpack(e.list,e.tx));
   for(const [page,h,base] of tx.changes){
    for(let i=0;;i++){
     const old=await readHead(page,e);
     if(old.v?.rev===h.rev)break;
     if((old.v?.rev||null)!==base){
      if((await get(pid(),routeKey)).n!==route.n)return;
      throw Error('항목 개정 충돌 · '+h.id);
     }
     try{await put(page,headKey(e),h,old.n);break;}
     catch(err){if(!conflict(err)||i===5)throw err;}
    }
    schedule(e,page);
   }
   await writeIndex(e,tx.rows,e.seq);
   const settledEntity={...e,...(options.bulkRead?{count:tx.rows.length}:{}),sum:signature(tx.rows)};
   delete settledEntity.tx;
   try{
    await put(pid(),routeKey,{...route.v,entity:settledEntity},route.n);
    await release(e.list,e.tx);
    for(const [page,,,obsolete] of tx.changes)await release(page,obsolete);
   }
   catch(err){if(!conflict(err))throw err;}
  }
  async function settled(){
   for(let i=0;i<16;i++){
    const route=await get(pid(),routeKey);
    const e=route.v?.entity;
    if(!e?.tx&&!e?.needsReport)return route;
    try{
     if(e.tx)await finish(route);
     else {
      await report(e);
      const ready={...e};delete ready.needsReport;
      await put(pid(),routeKey,{...route.v,entity:ready},route.n);
     }
    }catch(err){if((await get(pid(),routeKey)).n===route.n&&!conflict(err))throw err;}
   }
   throw Error('다른 사용자가 저장 중이에요. 다시 시도해 주세요');
  }
  async function snapshot(route,ids){
   const ticket=MI_CACHE.ticket();
   for(let i=0;;i++){
    const e=route.v.entity;
    try{
     if(copyOwner!==ticket.owner||copyEpoch!==e.epoch){
      cache.clear();copyRows=null;copyOwner=ticket.owner;copyEpoch=e.epoch;
      const copy=await MI_CACHE.read(copyKey,ticket);
      if(copy?.epoch===e.epoch&&Array.isArray(copy.items)&&Array.isArray(copy.rows)){
       for(const [page,item] of copy.items)if(item.projected)cache.set(page,item);
       copyRows=copy.rows;
      }
     }
     const heads=new Map();
     const same=copyRows&&signature(copyRows)===e.sum;
     const cold=options.bulkRead&&!cache.size&&!same;
     const all=cold?await children(e,heads):await index(e);
     if(cold&&signature(all)!==e.sum)throw Error('제품 항목 색인이 변경됐어요. 다시 불러와 주세요');
     const rows=ids?all.filter(row=>ids.has(row[0])):all;
     const items=await readItems(e,rows,heads);
     if(!ids&&!same){
      copyRows=all;
      const entries=all.map(r=>[r[1],cache.get(r[1])]);
      MI_CACHE.write(copyKey,{epoch:e.epoch,rows:all,items:entries},ticket);
     }
     return view(route,rows,items);
    }
    catch(err){
     if(MI_CACHE.denied(err.status)){cache.clear();copyRows=null;MI_CACHE.invalidate(copyKey);throw err;}
     const now=await settled();
     if(i===4||route.n===now.n||now.v?.entity?.epoch!==e.epoch)throw err;
     route=now;
    }
   }
  }
  function view(route,rows,items){
   return {version:route.n,epoch:route.v.entity.epoch,items,versions:new Map(rows.map(r=>[r[0],r[2]])),
    pages:new Map(rows.map(r=>[r[0],r[1]])),origins:new Map(rows.filter(r=>r[7]).map(r=>[r[0],r[7]]))};
  }
  async function prepare(e,row,id,raw,seq,pos){
   const page=row?row[1]:String((await itemPage(e,id)).id);
   const old=(await readHead(page,e)).v;
   if(old&&old.id!==id)throw Error('항목 제목 충돌 · '+id);
   if((old?.rev||null)!==(row?.[2]||null))throw Object.assign(Error('항목 개정이 변경됐어요'),{status:409});
   const current=raw===undefined?null:await itemValue(page,raw);
   const item=current?JSON.parse(raw):{};
   const h={id,rev:random(),current,previous:old?.current||null,canRestore:true,deleted:!current,
    title:indexTitle(item.title||item.t||item.name||old?.title||id),order:old?.order??seq,pos:old?.pos??pos};
   if(old?.origin)h.origin=old.origin;
   if(content)h.info=contentInfo(item);
   return [page,h,old?.rev||null,old?.previous||null];
  }
  async function save(epoch,baseline,edits,versions,partial=false){
   for(const [id,raw] of edits){
    if(typeof id!=='string'||!id||(raw!==undefined&&JSON.parse(raw)?.id!==id))throw Error('저장할 항목 키를 확인해 주세요');
   }
   for(let attempt=0;attempt<10;attempt++){
    const route=await settled(),e=route.v?.entity;
    if(e?.epoch!==epoch)throw Error('저장 경로가 바뀌었어요. 다시 불러와 주세요');
    try{
     const rows=await index(e),ids=partial&&content?new Set(edits.keys()):null;
     const items=await readItems(e,ids?rows.filter(row=>ids.has(row[0])):rows),changes=new Map(edits),audit=[];
     if(type==='history'){
      const kept=new Map(items);
      for(const [id,raw] of changes){if(raw===undefined)kept.delete(id);else kept.set(id,raw);}
      MI_HISTORY.prune(kept);
      for(const id of [...items.keys(),...changes.keys()])if(!kept.has(id))changes.set(id,undefined);
     }
     const byId=new Map(rows.map(r=>[r[0],r])),pending=[];
     for(const [id,raw] of changes){
      if(items.get(id)===raw)continue;
      if(edits.has(id)&&(items.get(id)!==baseline.get(id)||byId.get(id)?.[2]!==versions.get(id)))throw Error(id+' 항목이 변경됐어요. 다시 불러와 주세요');
      audit.push([items.get(id),raw]);
      pending.push([id,raw]);
     }
     if(!pending.length)return {...view(route,rows,items),audit};
     const results=await Promise.allSettled(pending.map(([id,raw],i)=>prepare(e,byId.get(id),id,raw,e.seq+1,i)));
     const staged=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
     const discard=()=>Promise.all(staged.map(([page,h])=>release(page,h.current)));
     const failed=results.find(r=>r.status==='rejected');
     if(failed){await discard();throw failed.reason;}
     for(const [page,h] of staged)byId.set(h.id,entry(page,h));
     let tx;
     try{
      tx=await pack(e.list,JSON.stringify({rows:[...byId.values()],changes:staged}));
      await put(pid(),routeKey,{...route.v,entity:{...e,seq:e.seq+1,tx}},route.n);
     }catch(err){
      // 응답만 유실된 경우에는 다른 탭이 이 조각으로 확정 작업을 이어갈 수 있다.
      if(!tx||conflict(err)){await discard();await release(e.list,tx);}
      throw err;
     }
     const done=await settled();
     if(done.v?.entity?.epoch!==epoch)throw Error('저장 경로가 바뀌었어요. 다시 불러와 주세요');
     return {...await snapshot(done,ids),audit};
    }catch(err){
     if(attempt===9||(!conflict(err)&&(await get(pid(),routeKey)).n===route.n))throw err;
    }
   }
  }
  async function copyLegacy(source,progress){
   const {n,head,items}=source,epoch=String(n+1);
   const list=String((await pageFor('MI '+label+' 목록 · '+pid(),pid(),null,'<p>목록 준비 중</p>')).id);
   const e={epoch,list,seq:0,needsReport:true},rows=[];
   progress(0,items.size);
   for(const [id,raw] of items){
    const item=JSON.parse(raw);
    if(typeof id!=='string'||!id||item?.id!==id)throw Error('이전할 항목 키를 확인해 주세요');
    const page=String((await itemPage(e,id,source.adopt&&((ctx)=>source.adopt(id,ctx)))).id),key=headKey(e);
    let saved=await readHead(page,e);
    if(!saved.v){
     const h={id,rev:random(),current:await itemValue(page,raw),previous:null,canRestore:false,deleted:false,
      title:indexTitle(item.title||item.t||item.name||id),order:0,pos:rows.length};
     if(source.origins)h.origin=source.origins.get(id);
     if(content)h.info=contentInfo(item);
     try{await put(page,key,h,0);}
     catch(err){if(!conflict(err))throw err;await release(page,h.current);}
     saved=await readHead(page,e);
    }
    if(saved.v.id!==id||await unpack(page,saved.v.current)!==raw||
      JSON.stringify(saved.v.origin)!==JSON.stringify(source.origins?.get(id)))throw Error('이전 값 검증 실패 · '+id);
    rows.push(entry(page,saved.v));
    progress(rows.length,items.size);
    if(options.archiveRoute&&rows.length%50===0&&(await get(pid(),routeKey)).n!==n)throw Error('제품 원본 버전이 변경됐어요');
   }
   if(JSON.stringify(await children(e))!==JSON.stringify(rows))throw Error('이전 목록 검증 실패');
   if(options.bulkRead)e.count=rows.length;
   e.sum=signature(rows);
   await writeIndex(e,rows,0);
   if(head){
    const archive='mi.entity.legacy.'+type+'.'+epoch;
    try{await put(pid(),archive,head,0);}
    catch(err){
     if(!conflict(err)||JSON.stringify((await get(pid(),archive)).v)!==JSON.stringify(head))throw err;
    }
   }
   // 본문이나 라벨을 쓸 수 없으면 원본 경로에서 계속 편집할 수 있어야 한다.
   const batchSize=options.stageReport?8:1;
   for(let i=0;i<rows.length;i+=batchSize)await Promise.all(rows.slice(i,i+batchSize).map(row=>project(e,row[1],n)));
   await report(e,n);
   delete e.needsReport;
   if(source.verify)await source.verify();
   // 구버전 탭도 전환 후에는 이 값을 레거시 색인으로 읽거나 조각을 지울 수 없다.
   try{await put(pid(),routeKey,options.archiveRoute?{archive:'mi.entity.legacy.'+type+'.'+epoch,entity:e}:{legacy:head||null,entity:e},n);}
   catch(err){
    const current=await settled();
    if(current.v?.entity?.epoch!==epoch)throw err;
   }
   return rows.length;
  }
  async function migrate(source,progress=()=>{}){
   try{return await copyLegacy(source,progress);}
   catch(err){
    const current=await settled();
    if(current.v?.entity?.epoch===String(source.n+1))return resumeReport();
    if(current.n!==source.n)throw Error('이전 중 기존 원본이 변경됐어요. 이어서를 다시 눌러 주세요');
    throw err;
   }
  }
  async function resumeReport(){
   const route=await settled(),e=route.v.entity,rows=await index(e);
   await Promise.all(rows.map(row=>project(e,row[1])));
   return rows.filter(row=>!row[6]).length;
  }
  async function rollback(){
   const route=await settled();
   if(!route.v?.entity){
    if(!route.v?.retained&&!route.v?.autoDisabled)await put(pid(),routeKey,{...(route.v||{empty:true}),autoDisabled:true},route.n);
    return;
   }
   const head=route.v.archive?(await get(pid(),route.v.archive)).v:route.v.legacy;
   if(route.v.archive&&!head)throw Error('전환 전 원본 색인이 없습니다');
   const restored=options.retainOriginal?await options.retainOriginal(head):{...(head?.count?head:{empty:true}),retained:true};
   await put(pid(),routeKey,restored,route.n);
  }
  async function restore(id,expected){
   const route=await settled(),e=route.v?.entity;
   if(!e)throw Error('항목 페이지 전환 후 사용할 수 있어요');
   const rows=await index(e),row=rows.find(r=>r[0]===id);
   if(!row)throw Error('항목 키를 찾지 못했어요');
   if(expected&&(expected.epoch!==e.epoch||expected.revision!==row[2]))throw Error('항목이 변경됐어요. 다시 불러와 주세요');
   const h=(await readHead(row[1],e)).v;
   if(h.rev!==row[2])throw Error('항목이 변경됐어요. 다시 불러와 주세요');
   if(!h.canRestore)throw Error('전환 후 변경이 없어 복원할 직전 값이 없습니다.');
   const raw=h.previous?await unpack(row[1],h.previous):undefined;
   if(options.restoreEdits){
    const items=await readItems(e,rows),versions=new Map(rows.map(r=>[r[0],r[2]]));
    const previous=async parent=>{
     const row=rows.find(r=>r[0]===parent);
     if(!row)return null;
     const head=(await readHead(row[1],e)).v;
     if(head.rev!==row[2])throw Error('상위 항목이 변경됐어요. 다시 시도해 주세요');
     return head.previous?JSON.parse(await unpack(row[1],head.previous)):null;
    };
    const edits=await options.restoreEdits(items,id,raw,previous);
    return save(e.epoch,items,edits,versions);
   }
   const baseline=new Map([[id,h.current?await unpack(row[1],h.current):undefined]]);
   return save(e.epoch,baseline,new Map([[id,raw]]),new Map([[id,h.rev]]));
  }
  async function summary(includeDeleted=false){
   const e=(await settled()).v?.entity;
   if(!e)return [];
   return (await index(e)).filter(row=>includeDeleted||!row[6]).map(([id,page,revision,title,,,deleted,,info])=>
    includeDeleted?{id,page,revision,title,deleted,epoch:e.epoch}:{id,page,revision,title,...info});
  }
  return {readHead,readOwner,settled,snapshot,save,migrate,resumeReport,rollback,restore,summary,readProperty:key=>get(pid(),key)};
 }
 return {open,types,contentTypes,contentInfo};
})();
