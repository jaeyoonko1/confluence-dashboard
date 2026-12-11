/* 제품 페이지(v3, 12/11 저장 재검토): 제품 1개 = Confluence 페이지 1개.
   원본: 제품 페이지 속성 mi.data.p.<조각>(스텝) + mi.prod(제품 값·조각 목록·이전 판 3개). 앱 페이지 mi.data.idx 는 목록.
   본문: Page Properties 요약 + 상세·스텝 표(읽기용 사본). 목록 페이지의 Page Properties Report 가 제품마다 1행을 모은다.
   페이지는 새 제품일 때만 만든다(엑셀로 스텝 100개를 넣어도 페이지 생성 0). 본문은 저장 후 1.5초 모아 minor edit 1회. */
var MI_PRODUCT_PAGES=(function(){
'use strict';
const api='/rest/api/content';
const missing=e=>{if(e.status!==404)throw e;};
const conflict=e=>e.status===409||e.status===400;
const xml=s=>String(s??'').replace(/[^\u0009\u000a\u000d -퟿-�\u{10000}-\u{10ffff}]/gu,'')
 .replace(/&/g,'\x26amp;').replace(/</g,'\x26lt;').replace(/>/g,'\x26gt;').replace(/"/g,'\x26quot;');
const clean=s=>Array.from(String(s||'').replace(/[\u0000-\u001f\\/:*?"<>|#&+%~{}\[\]^@]/g,' ').trim()).slice(0,60).join('')||'제품';
const bytes=v=>new TextEncoder().encode(JSON.stringify(v)).length;
function checksum(s){
 let h=2166136261;
 for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
 return (h>>>0).toString(36);
}
const keysOf=p=>p.chunks||Array.from({length:p.parts||1},(_,i)=>p.key+(i?'.'+i:''));
function strip(p){const {steps,chunks,parts,page,...fields}=p||{};return fields;}

/* ── 페이지 찾기·만들기 ── */
async function byTitle(ST,title){
 const found=await ST.http('GET',api+'?type=page&spaceKey='+encodeURIComponent(ST.s.space)+'&title='+encodeURIComponent(title)+'&expand=ancestors,version');
 return found.results?.[0]||null;
}
async function ensureList(ST,adopted){
 if(adopted)return String(adopted);
 const title='MI 제품 목록 · '+ST.s.pid;
 let page=await byTitle(ST,title);
 if(page&&String(page.ancestors?.at(-1)?.id)!==String(ST.s.pid))throw Error('같은 제목의 페이지가 다른 위치에 있어요 · '+title);
 if(!page)page=await ST.http('POST',api,{type:'page',title,space:{key:ST.s.space},ancestors:[{id:ST.s.pid}],
  body:{storage:{representation:'storage',value:'<p>제품 목록 준비 중</p>'}},metadata:{labels:[{prefix:'global',name:'mi-product-list'}]}});
 return String(page.id);
}
async function ensurePage(ST,list,p){
 const title='MI 제품 · '+clean(p.id)+' · '+p.key+' · '+ST.s.pid;
 let page=await byTitle(ST,title);
 if(page&&String(page.ancestors?.at(-1)?.id)!==String(list))throw Error('같은 제목의 페이지가 다른 위치에 있어요 · '+title);
 if(!page)page=await ST.http('POST',api,{type:'page',title,space:{key:ST.s.space},ancestors:[{id:list}],
  body:{storage:{representation:'storage',value:'<p>제품 저장 중</p>'}},metadata:{labels:[{prefix:'global',name:'mi-product'}]}});
 return String(page.id);
}
async function report(ST,list){
 const cql='label = "mi-product" AND ancestor = '+list;
 const html='<p>제품마다 페이지 1개입니다. 앱이 자동으로 만들고 고칩니다. 값 수정은 MI 플랫폼의 제품 화면이나 데이터 관리에서 하세요.</p>'+
  '<ac:structured-macro ac:name="detailssummary"><ac:parameter ac:name="cql">'+xml(cql)+'</ac:parameter></ac:structured-macro>';
 const page=await ST.http('GET',api+'/'+list+'?expand=version,body.storage');
 if(page.body?.storage?.value===html)return;
 await ST.http('PUT',api+'/'+list,{type:'page',title:page.title,body:{storage:{representation:'storage',value:html}},version:{number:page.version.number+1,minorEdit:true}});
}

/* ── 본문(읽기용 사본) ── */
const STATE={red:'위험',orange:'주의',green:'정상','':'정상'};
function stepFields(s){
 const {key,detail,r=[],lot,eqp,ppid,link,easy,aliases,owners,...extra}=s;
 return {'STEP':r[0],'STEP DESC':r[1],'MI 포인트':r[2],'모듈':r[3],'단계':MI_DATA.STAGES?.[r[4]]??r[4],'담당':r[5],'남은 일수':r[6],
  'Lot 도착':lot,'PRP':r[7],'상태':STATE[r[8]]??r[8],'메모':r[9],'EQP TYPE':eqp,'PPID':ppid,'한도견본':link,'쉬운 설명':easy,'별칭':aliases,
  '담당 계정':owners?.map(o=>o.name+' · '+o.account),'추가 열':r.length>10?r.slice(10):undefined,
  '추가 필드':Object.keys(extra).length?extra:undefined,'상세 키':detail,'스텝 키':key};
}
function cell(v){
 if(v===null||v===undefined||v==='')return '';
 if(typeof v==='string'&&/^https?:\/\//i.test(v))return '<a href="'+xml(v)+'">'+xml(v)+'</a>';
 if(Array.isArray(v))return xml(v.map(x=>x&&typeof x==='object'?JSON.stringify(x):x).join(', '));
 return xml(typeof v==='object'?JSON.stringify(v):v);
}
function table(rows){
 if(!rows.length)return '<p>없음</p>';
 const cols=Object.keys(rows[0]).filter(k=>rows.some(r=>cell(r[k])!==''));
 return '<table><tbody><tr>'+cols.map(c=>'<th>'+xml(c)+'</th>').join('')+'</tr>'+
  rows.map(r=>'<tr>'+cols.map(c=>'<td>'+cell(r[c])+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function body(p,deleted){
 const steps=p.steps||[],details=p.details||[];
 const ready=steps.filter(s=>(s.r||[])[4]>=4).length;
 const summary={'상태':deleted?'삭제됨':'사용 중','제품':p.id,'제품 키':p.key,'출처':p.source,'종류':p.type,TD:p.td,PL:p.pl,
  '계획 준비율':p.plan,'스텝 수':steps.length,'셋업 완료':ready,'위험':steps.filter(s=>s.r?.[8]==='red').length,
  '주의':steps.filter(s=>s.r?.[8]==='orange').length};
 const rows=Object.entries(summary).filter(([,v])=>v!==undefined&&v!==null&&v!=='').map(([k,v])=>'<tr><th>'+xml(k)+'</th><td>'+cell(v)+'</td></tr>').join('');
 return '<ac:structured-macro ac:name="details"><ac:rich-text-body><table><tbody>'+rows+'</tbody></table></ac:rich-text-body></ac:structured-macro>'+
  '<ac:structured-macro ac:name="info"><ac:rich-text-body><p>앱이 자동으로 만드는 읽기용 사본입니다. 여기서 고친 내용은 앱에 반영되지 않고, 다음 저장 때 앱 값으로 다시 그려집니다(고친 내용은 페이지 기록에 남습니다). 값 수정은 MI 플랫폼의 제품 화면이나 데이터 관리에서 하세요.</p></ac:rich-text-body></ac:structured-macro>'+
  (deleted?'<p><strong>앱에서 삭제한 제품입니다.</strong> 데이터 관리의 항목 직전 값 복원(p:'+xml(p.key)+')으로 되살릴 수 있습니다.</p>':'')+
  '<h2>상세</h2>'+table(details.map(d=>({'상세':d.name,'상세 키':d.key,PLAN:d.plan,'한도견본':d.link})))+
  '<h2>스텝 ('+steps.length+')</h2>'+table(steps.map(stepFields));
}

/* ── 제품 머리(mi.prod): 현재 조각 목록 + 이전 판 3개(복원용) ── */
async function head(ST,row){
 const {chunks,page,...product}=row;
 for(let i=0;i<5;i++){
  const h=await ST.propGetOn(page,'mi.prod');
  let gens=h.v?.gens||[];
  if(h.v?.chunks&&(JSON.stringify(h.v.chunks)!==JSON.stringify(chunks)||JSON.stringify(h.v.product)!==JSON.stringify(product)))
   gens=[{at:h.v.at||0,by:h.v.by||'',chunks:h.v.chunks,product:h.v.product},...gens];
  const keep=gens.slice(0,3),gone=gens.slice(3);
  const value={key:row.key,id:row.id,product,chunks,gens:keep,at:Date.now(),by:ST.s.user,drawn:h.v?.drawn,hash:h.v?.hash};
  // 32KB 한도: 오래된 판의 제품 값부터 덜어낸다.
  for(let j=keep.length-1;j>=0&&bytes(value)>30000;j--)delete keep[j].product;
  while(keep.length&&bytes(value)>30000)gone.unshift(keep.pop());
  try{await ST.propCommitOn(page,'mi.prod',value,h.n);}catch(e){if(conflict(e))continue;throw e;}
  const live=new Set([...chunks,...keep.flatMap(g=>g.chunks)]);
  for(const k of new Set(gone.flatMap(g=>g.chunks)))if(!live.has(k))await ST.propDeleteOn(page,'mi.data.p.'+k).catch(missing);
  return;
 }
 throw Error('제품 머리 저장 충돌 · '+row.key);
}

/* ── 본문 반영: 같은 제품의 연속 저장을 모아 한 번만 ── */
const waiting=new Map();
function schedule(ST,page,product,deleted){
 const old=waiting.get(page);
 if(old)clearTimeout(old.timer);
 const flush=()=>{
  clearTimeout(waiting.get(page)?.timer);waiting.delete(page);
  return project(ST,page,product,deleted).catch(e=>{ST.s.productMigration='제품 페이지 본문 반영 대기 · '+e.message;ST.notify();});
 };
 waiting.set(page,{timer:setTimeout(flush,1500),flush});
}
const inflight=new Set();
// 진행 중인 저장 후 처리까지 기다린 뒤 모아 둔 본문 반영을 바로 실행한다(탭을 닫을 때·검사용).
async function flushAll(){
 while(inflight.size)await Promise.allSettled([...inflight]);
 await Promise.all([...waiting.values()].map(w=>w.flush()));
}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushAll();});
async function project(ST,page,product,deleted){
 const p=await ST.http('GET',api+'/'+page+'?expand=version,body.storage,metadata.labels');
 const html=body(product,deleted),hash=checksum(html),h=await ST.propGetOn(page,'mi.prod');
 const manual=!!h.v?.drawn&&h.v.drawn!==p.version.number;
 const names=(p.metadata?.labels?.results||[]).map(l=>l.name),want=deleted?'mi-product-deleted':'mi-product',other=deleted?'mi-product':'mi-product-deleted';
 let version=p.version.number;
 if(manual||h.v?.hash!==hash||h.v?.drawn!==version){
  const put=await ST.http('PUT',api+'/'+page,{type:'page',title:p.title,body:{storage:{representation:'storage',value:html}},version:{number:version+1,minorEdit:true}});
  version=put?.version?.number||version+1;
 }
 if(!names.includes(want))await ST.http('POST',api+'/'+page+'/label',[{prefix:'global',name:want}]);
 if(names.includes(other))await ST.http('DELETE',api+'/'+page+'/label?name='+encodeURIComponent(other)).catch(missing);
 for(let i=0;i<4;i++){
  const c=i?await ST.propGetOn(page,'mi.prod'):h;
  try{await ST.propCommitOn(page,'mi.prod',{...(c.v||{}),drawn:version,hash},c.n);break;}catch(e){if(!conflict(e)||i===3)throw e;}
 }
 if(manual){
  // Confluence에서 직접 고친 본문은 페이지 기록에 남아 있다. 앱 값으로 다시 그렸다고 알린다.
  ST.s.productMigration='제품 '+(product.id||product.key)+' 페이지의 직접 수정(판 '+p.version.number+')을 앱 값으로 다시 그렸어요 · 이전 내용은 페이지 기록에 있어요';
  ST.notify();
  MI_HISTORY.pageRedrawn?.(product.id||product.key,product.key,p.version.number);
 }
}

/* ── 저장 후 처리 ── */
function after(ST,prev,idx,data,opts={}){
 const run=afterSave(ST,prev,idx,data,opts);
 inflight.add(run);
 run.finally(()=>inflight.delete(run)).catch(()=>{});
 return run;
}
async function afterSave(ST,prev,idx,data,opts){
 const prevRows=prev?.prods||[];
 // 전환 직후: 앱 페이지에 있던 옛 조각(v2)을 지운다. 값은 제품 페이지에서 다시 읽어 검증한 뒤 공개했다.
 for(const old of prevRows)if(!old.page)for(const k of keysOf(old))await ST.propDelete('mi.data.p.'+k).catch(missing);
 if(opts.adopt||prev?.v!==3)await report(ST,idx.list);
 for(const row of idx.prods){
  const old=prevRows.find(o=>o.key===row.key);
  if(old&&JSON.stringify(old)===JSON.stringify(row))continue;
  await head(ST,row);
  schedule(ST,row.page,data.prods.find(p=>p.key===row.key),false);
 }
 for(const g of idx.gone||[])if(prevRows.some(o=>o.key===g.key)){
  const h=(await ST.propGetOn(g.page,'mi.prod')).v;
  const steps=h?(await Promise.all(h.chunks.map(k=>ST.propGetOn(g.page,'mi.data.p.'+k)))).flatMap(r=>r.v?.s||[]):[];
  schedule(ST,g.page,{...(h?.product||{id:g.id}),key:g.key,steps},true);
 }
 if(opts.adopt||opts.migrate)await Promise.all([...waiting.values()].map(w=>w.flush()));
}

/* ── 항목 직전 값 복원: 키 s:<제품>/<스텝>, d:<제품>/<상세>, p:<제품> ── */
async function restore(ST,idx,data,key){
 const m=/^([spd]):([^/]+)(?:\/(.+))?$/.exec(key||'');
 if(!m||(m[1]!=='p')!==!!m[3])throw Error('항목 키 형식: s:제품키/스텝키, d:제품키/상세키, p:제품키');
 const pk=decodeURIComponent(m[2]),item=m[3]&&decodeURIComponent(m[3]);
 const row=idx.prods.find(p=>p.key===pk)||(idx.gone||[]).find(g=>g.key===pk);
 if(!row?.page)throw Error('항목 키를 찾지 못했어요');
 const h=(await ST.propGetOn(row.page,'mi.prod')).v;
 if(!h)throw Error('복원할 직전 값이 없습니다.');
 let current=data.prods.find(p=>p.key===pk);
 const states=current?h.gens||[]:[{chunks:h.chunks,product:h.product},...(h.gens||[])];
 for(const g of states){
  const steps=(await Promise.all(g.chunks.map(k=>ST.propGetOn(row.page,'mi.data.p.'+k)))).flatMap(r=>{
   if(!Array.isArray(r.v?.s))throw Error('이전 판 조각이 없어요');return r.v.s;
  });
  const before={...(g.product||strip(current)),key:pk,steps};
  if(m[1]==='p'){
   if(!current){data.prods.push(before);return data;}
   if(JSON.stringify({...strip(current),steps:current.steps})===JSON.stringify({...strip(before),steps}))continue;
   data.prods=data.prods.map(p=>p.key===pk?before:p);
   return data;
  }
  if(!current)throw Error('상위 제품을 먼저 복원해 주세요');
  const list=m[1]==='s'?'steps':'details',old=(m[1]==='s'?steps:before.details||[]);
  const was=old.find(x=>x.key===item),now=current[list].find(x=>x.key===item);
  if(JSON.stringify(was)===JSON.stringify(now))continue;
  if(!was)current[list]=current[list].filter(x=>x.key!==item);
  else if(now)current[list]=current[list].map(x=>x.key===item?was:x);
  else {
   const order=old.map(x=>x.key),at=order.indexOf(item);
   const anchor=order.slice(0,at).reverse().find(k=>current[list].some(x=>x.key===k));
   current[list].splice(anchor===undefined?0:current[list].findIndex(x=>x.key===anchor)+1,0,was);
  }
  if(current.steps.some(s=>!current.details.some(d=>d.key===s.detail)))throw Error('연결된 상세를 먼저 복원해 주세요');
  return data;
 }
 throw Error('복원할 직전 값이 없습니다.');
}

/* ── 보관 페이지 정리(결정 F): 전환 2주 뒤, 옛 스텝 항목 페이지와 옛 활동 이력 페이지를 휴지통으로 ── */
const WAIT=14*86400000;
async function children(ST,parent){
 const rows=[];
 for(let start=0;;){
  const r=await ST.http('GET',api+'/'+parent+'/child/page?expand=metadata.labels&limit=100&start='+start);
  rows.push(...r.results);
  if(!r._links?.next||!r.results.length)return rows;
  start+=r.results.length;
 }
}
async function archived(ST){
 const groups=[];
 const archive=(await ST.propGet('mi.data.archive')).v,idx=(await ST.propGet('mi.data.idx')).v;
 if(archive?.entity?.entity?.list&&idx?.v===3){
  const keep=new Set([...(idx.prods||[]),...(idx.gone||[])].map(p=>String(p.page)));
  const pages=(await children(ST,archive.entity.entity.list)).filter(p=>!keep.has(String(p.id)));
  groups.push({label:'옛 제품·스텝 항목 페이지',at:archive.at||0,pages});
 }
 const hist=(await ST.propGet('mi.module.history')).v;
 if(hist?.v===3&&hist.archive){
  const old=(await ST.propGet(hist.archive)).v;
  if(old?.entity?.list)groups.push({label:'옛 활동 이력 페이지',at:hist.movedAt||0,pages:await children(ST,old.entity.list)});
 }
 const now=Date.now();
 return {groups,count:groups.reduce((n,g)=>n+g.pages.length,0),
  waitDays:Math.max(0,...groups.filter(g=>g.pages.length).map(g=>Math.ceil((g.at+WAIT-now)/86400000)))};
}
async function purge(ST,progress=()=>{}){
 const info=await archived(ST);
 if(info.waitDays>0)throw Error('전환 2주 뒤에 정리할 수 있어요 · '+info.waitDays+'일 남음');
 let done=0;
 for(const g of info.groups)for(const p of g.pages){
  await ST.http('DELETE',api+'/'+p.id).catch(missing);
  progress(++done,info.count);
 }
 return done;
}

return {ensureList,ensurePage,after,restore,body,flushAll,report,archived,purge};
})();
