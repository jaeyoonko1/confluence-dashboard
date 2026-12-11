/* 직속 요청 페이지와 항목 페이지 사이의 저장 경로. 생성만으로 REST를 호출하지 않는다. */
function miRequestStore(store,notice){
 'use strict';
 const repo=MI_ENTITY.open('requests','요청',store,notice);
 const key='mi.module.requests',api='/rest/api/content/';
 const path=(page,prop)=>api+encodeURIComponent(page)+'/property/'+prop;
 const conflict=e=>e.status===400||e.status===409;
 const changed=()=>Error('다른 사용자가 요청을 변경했어요. 다시 불러와 주세요');
 const putRoute=(route,value)=>store.propCommit(key,value,route.n);
 const token=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('-');
 let listing=null,hasLegacy;
 async function children(){
  const pages=[];
  for(let start=0;;){
   const batch=await store.http('GET',api+store.s.pid+'/child/page?limit=200&expand=metadata.labels,history,metadata.properties.mi.item.version&start='+start);
   pages.push(...batch.results);
   if(!batch._links?.next)return pages;
   if(!batch.results.length)throw Error('요청 페이지 목록이 불완전해요');
   start+=batch.results.length;
  }
 }
 function listPages(){
  if(!listing)listing=children().then(pages=>{
   hasLegacy=originalPages(pages).length>0;
   return pages;
  }).finally(()=>{listing=null;});
  return listing;
 }
 function originalPages(pages){
  return pages.filter(p=>p.metadata?.labels?.results?.some(l=>l.name==='mi-req'));
 }
 async function legacy(pages,copy){
  const rows=[];
  const originals=originalPages(pages);
  for(let i=0;i<originals.length;i+=4){
   rows.push(...await Promise.all(originals.slice(i,i+4).map(async page=>{
    const meta=page.metadata?.properties?.['mi.item'],saved=copy?.get(String(page.id));
    const prop=meta?.version?.number&&saved?.version===meta.version.number?{value:saved.value,version:meta.version}:
     meta?.version?.number&&meta.value?meta:await store.http('GET',path(page.id,'mi.item'));
    if(copy)copy.set(String(page.id),{version:prop.version.number,value:prop.value});
    if(!prop.value||typeof prop.value!=='object'||Array.isArray(prop.value))throw Error('요청 속성 오류 · '+page.id);
    const item={...prop.value},creator=page.history?.createdBy;
    if(!item.id)item.id=page.title.split(' ')[0];
    const origin={page:String(page.id),title:page.title,creator:creator?.username||creator?.userKey||creator?.accountId||''};
    return {item,page:origin.page,origin,version:prop.version.number};
   })));
  }
  return rows.sort((a,b)=>String(b.item.at||'').localeCompare(String(a.item.at||'')));
 }
 function index(rows){
  const items=new Map();
  for(const {item} of rows){
   if(typeof item.id!=='string'||!item.id||items.has(item.id))throw Error('요청 키가 비었거나 중복됐어요 · '+item.id);
   items.set(item.id,JSON.stringify(item));
  }
  return items;
 }
 // 원본 수정과 전환은 같은 경로 속성의 버전을 선점한다. 탭이 닫히면 같은 의도를 재실행한다.
 async function finishWrite(route){
  const w=route.v.requestWrite;
  if(!/^mi\.request\.write\.[\da-f-]+$/.test(w.draft)||!/^\d+$/.test(w.page)||
    (w.create?(String(w.page)!==String(store.s.pid)||!/^[\da-f-]+$/.test(w.create)):
     !originalPages(await listPages()).some(p=>String(p.id)===String(w.page))))throw Error('요청 쓰기 대상이 원본 경로와 달라요');
  const next=(await store.http('GET',path(w.page,w.draft))).value;
  if(w.create){
   const title=next.id+' '+next.t,mark='mi-request-'+w.create;
   const query='?type=page&spaceKey='+encodeURIComponent(store.s.space)+'&title='+encodeURIComponent(title)+'&expand=ancestors,metadata.labels';
   let page=(await store.http('GET',api.slice(0,-1)+query)).results[0];
   if(!page){
    const rows=[['종류',next.type],['스텝',[next.p,next.s].filter(Boolean).join(' ')],['Lot',next.lot],['요청자',next.from],['기한',next.due],['급한 이유',next.why]];
    const html='<table><tbody>'+rows.map(([k,v])=>'<tr><th>'+k+'</th><td>'+store.esc(v)+'</td></tr>').join('')+
     '</tbody></table><h3>설명</h3><p>'+store.esc(next.desc).replace(/\n/g,'<br/>')+'</p>';
    page=await store.http('POST',api.slice(0,-1),{type:'page',title,space:{key:store.s.space},ancestors:[{id:store.s.pid}],
     body:{storage:{value:html,representation:'storage'}},metadata:{labels:[mark,'mi-open','mi-sk-'+(next.sk||next.pk||'x')].map(name=>({prefix:'global',name}))}});
   }else if(String(page.ancestors?.at(-1)?.id)!==store.s.pid||!page.metadata?.labels?.results?.some(l=>l.name===mark)){
    await clearWrite(route);
    throw Error('같은 제목의 다른 요청 페이지가 있어요 · '+title);
   }
   let current;
   try{current=await store.http('GET',path(page.id,'mi.item'));}
   catch(e){if(e.status!==404)throw e;}
   if(!current)await store.http('POST',api+page.id+'/property',{key:'mi.item',value:next});
   else if(JSON.stringify(current.value)!==JSON.stringify(next))throw changed();
   await store.http('POST',api+page.id+'/label',[{prefix:'global',name:'mi-req'}]);
  }else{
   const target=path(w.page,'mi.item');
   const old=await store.http('GET',target);
   if(old.version.number===w.version){
    await store.http('PUT',target,{key:'mi.item',value:next,version:{number:w.version+1}});
   }else if(JSON.stringify(old.value)!==JSON.stringify(next)){
    await clearWrite(route);
    throw changed();
   }
  }
  await clearWrite(route);
 }
 async function legacyWrite(route,page,value,op){
  const draft='mi.request.write.'+token();
  await store.http('POST',api+page+'/property',{key:draft,value});
  try{await putRoute(route,{...route.v,requestWrite:{page,draft,...op}});}
  catch(e){
   if(conflict(e))await store.http('DELETE',path(page,draft));
   throw e;
  }
  await writableRoute();
 }
 async function clearWrite(route){
  const next={...route.v};
  delete next.requestWrite;
  await putRoute(route,next);
  const w=route.v.requestWrite;
  if(w.draft)await store.http('DELETE',path(w.page,w.draft)).catch(e=>notice('요청 임시 속성 정리 실패 · '+e.message));
 }
 async function writableRoute(){
  for(let i=0;i<8;i++){
   const route=await repo.settled();
   if(!route.v?.requestWrite)return route;
   try{await finishWrite(route);}
   catch(e){if((await repo.readProperty(key)).n===route.n&&!conflict(e))throw e;}
  }
  throw changed();
 }
 function display(item,page,origin){
  const row={...item,page};
  if(!row.t&&origin)row.t=origin.title;
  if(!row.requesterKey&&origin?.creator)row.requesterKey=origin.creator;
  return row;
 }
 function entityRows(view){
  return Array.from(view.items,([id,raw])=>display(JSON.parse(raw),view.pages.get(id),view.origins.get(id)));
 }
 async function load(){
  const ticket=MI_CACHE.ticket();
  try{return await readRows(ticket);}catch(e){
   if(MI_CACHE.denied(e.status))MI_CACHE.invalidate('request-pages',ticket.owner);
   throw e;
  }
 }
 async function readRows(ticket){
  let pages;
  if(store.s.requestRoute||(pages=await listPages()).some(p=>p.title==='MI 요청 목록 · '+store.s.pid)){
   const route=await repo.settled();
   if(route.v?.entity)return entityRows(await repo.snapshot(route));
  }
  const copy=new Map(await MI_CACHE.read('request-pages',ticket));
  const rows=await legacy(pages||await listPages(),copy);
  MI_CACHE.write('request-pages',rows.map(r=>[r.page,copy.get(r.page)]),ticket);
  return rows.map(r=>display(r.item,r.page,r.origin));
 }
 async function migrate(progress,auto=false){
  const connected=store.s.requestRoute?.value;
  if(auto&&connected?.requestWrite)await writableRoute();
  if(auto&&(store.s.requestRoute===true||connected?.retained||connected?.autoDisabled||
    (connected?.entity&&!connected.entity.tx&&!connected.entity.needsReport)))return;
  if(auto&&!store.s.requestRoute){
   if(hasLegacy===undefined)await listPages();
   if(!hasLegacy)return;
  }
  let route=await writableRoute();
  if(route.v?.entity)return auto&&!connected?.entity?.needsReport&&!connected?.entity?.tx?undefined:repo.resumeReport();
  if(auto&&(route.v?.retained||route.v?.autoDisabled))return;
  const rows=await legacy(await listPages()),items=index(rows);
  if(auto&&!rows.length)return;
  // 원본 자체가 바뀐 재시도는 이전에 검증한 페이지와 다른 세대에서 시작한다.
  const signature=rows.reduce((h,r)=>{
   for(const c of JSON.stringify([r.origin,r.version]))h=Math.imul(h^c.charCodeAt(0),16777619);
   return h>>>0;
  },2166136261);
  if(route.v?.requestSource!==signature){
   const v={...route.v,requestSource:signature};
   const written=await putRoute(route,v);
   route={v,n:written.version.number};
  }
  const origins=new Map(rows.map(r=>[r.item.id,r.origin]));
  const count=await repo.migrate({n:route.n,head:route.v,items,origins,verify:async()=>{
   const current=await legacy(await children());
   if(rows.length!==current.length||current.some((r,i)=>r.page!==rows[i].page||r.version!==rows[i].version||
     JSON.stringify(r.origin)!==JSON.stringify(rows[i].origin)||JSON.stringify(r.item)!==items.get(rows[i].item.id)))throw changed();
  }},progress);
  store.s.requestRoute=true;
  return count;
 }
 function patched(old,row,patch){
  if(!old||Object.keys(patch).some(k=>old[k]!==row[k]&&!(k==='p'&&row.pk&&old.pk===row.pk)))throw changed();
  return {...old,...patch};
 }
 async function update(row,patch){
  const route=await writableRoute();
  if(route.v?.entity){
   const view=await repo.snapshot(route),raw=view.items.get(row.id);
   if(!raw)throw changed();
   const old=JSON.parse(raw),next=patched(old,row,patch);
   await repo.save(view.epoch,view.items,new Map([[row.id,JSON.stringify(next)]]),view.versions);
   MI_HISTORY.request(old,next);
   return {...next,page:view.pages.get(row.id)};
  }
  // 복귀 직전의 화면은 항목 페이지 ID를 갖고 있을 수 있으므로 원래 페이지를 확인한다.
  const pages=await listPages();
  const page=originalPages(pages).find(p=>String(p.id)===String(row.page))||
   (await legacy(pages)).find(r=>r.item.id===row.id);
  if(!page)throw changed();
  const id=page.page||page.id,old=await store.http('GET',path(id,'mi.item'));
  const next=patched(old.value,row,patch);
  await legacyWrite(route,id,next,{version:old.version.number});
  if(JSON.stringify((await store.http('GET',path(id,'mi.item'))).value)!==JSON.stringify(next))throw changed();
  MI_HISTORY.request(old.value,next);
  return {...next,page:id};
 }
 async function create(row){
  let route=await writableRoute();
  const nextId=keys=>{
   let max=2499;
   for(const key of keys)if(/^R-\d+$/.test(key))max=Math.max(max,Number(key.slice(2)));
   if(!Number.isSafeInteger(max+1))throw Error('요청 번호 범위를 확인해 주세요');
   return 'R-'+(max+1);
  };
  if(!route.n&&!originalPages(await listPages()).length){
   await migrate(()=>{});
   route=await writableRoute();
  }
  if(route.v?.entity){
   for(let i=0;i<4;i++){
    const view=await repo.snapshot(route);
    const id=nextId(view.versions.keys()),item={...row,id},raw=JSON.stringify(item);
    try{
     const saved=await repo.save(view.epoch,view.items,new Map([[id,raw]]),view.versions);
     MI_HISTORY.request(null,item);
     return {...item,page:saved.pages.get(id)};
    }catch(e){
     route=await writableRoute();
     if(route.v?.entity?.epoch!==view.epoch)throw e;
     const now=await repo.snapshot(route);
     if(now.items.get(id)===raw)return {...item,page:now.pages.get(id)};
     if(i===3||!now.items.has(id))throw e;
    }
   }
  }
  // mi-req 라벨을 붙이는 시점이 원본 목록에 공개되는 시점이다.
  const id=nextId((await listPages()).map(p=>p.title.split(' ')[0])),item={...row,id};
  await legacyWrite(route,store.s.pid,item,{create:token()});
  const saved=(await load()).find(r=>r.id===id);
  if(!saved||Object.keys(item).some(k=>JSON.stringify(saved[k])!==JSON.stringify(item[k])))throw changed();
  MI_HISTORY.request(null,item);
  return saved;
 }
 async function replace(page,value){
  const before=await writableRoute();
  let old;
  if(before.v?.entity){
   const view=await repo.snapshot(before),id=value.id;
   if(!view.items.has(id)||(view.pages.get(id)!==String(page)&&view.origins.get(id)?.page!==String(page)))throw changed();
   old={...JSON.parse(view.items.get(id)),page:view.pages.get(id)};
  }else{
   const prop=await store.http('GET',path(page,'mi.item'));
   if(prop.value.id&&prop.value.id!==value.id)throw changed();
   old={...prop.value,id:value.id,page};
  }
  const patch={...value};
  for(const k of Object.keys(old))if(k!=='page'&&!Object.hasOwn(value,k))patch[k]=undefined;
  const saved=await update(old,patch),route=await repo.settled();
  if(route.v?.entity){
   const head=await repo.readHead(saved.page,route.v.entity);
   return {key:'mi.item',value,version:{number:head.n||head.legacyVersion}};
  }
  const prop=await store.http('GET',path(saved.page,'mi.item'));
  return {key:'mi.item',value,version:prop.version};
 }
 return {load,update,create,replace,migration:{run:migrate,auto:progress=>migrate(progress,true),rollback:repo.rollback,restore:repo.restore},
  async search(page,legacyItem){
   const route=await repo.settled();
   if(!route.v?.entity){
    if(legacyItem)return {...legacyItem,page};
    const owner=(await repo.readOwner(page)).v;
    if(owner?.dashboard===String(store.s.pid)&&owner.type==='requests')return (await load()).find(r=>r.id===owner.itemKey);
    return;
   }
   const view=await repo.snapshot(route);
   return entityRows(view).find(r=>legacyItem?view.origins.get(r.id)?.page===String(page):r.page===String(page));
  }};
}
