/* 제품·상세·스텝 항목 어댑터 */
var MI_STEP_PAGES=(function(){
'use strict';
// 두 사용자의 저장 기준이 다르면 제품·상세·스텝의 고정 키로 병합한다.
function merge(base,local,remote){
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function field(b,l,r){
  if(same(b,l)||same(l,r))return r;
  if(same(b,r))return l;
  throw Error('같은 제품 항목이 변경됐어요. 새로고침 후 확인해 주세요');
 }
 function records(b,l,r,combine){
  const map=rows=>new Map(rows.map(row=>[row.key,row]));
  const before=map(b),ours=map(l),theirs=map(r),result=[];
  for(const key of new Set([...theirs.keys(),...ours.keys()])){
   const prev=before.get(key),left=ours.get(key),right=theirs.get(key);
   const value=combine&&prev&&left&&right?combine(prev,left,right):field(prev,left,right);
   if(value)result.push(value);
  }
  const common=b.map(x=>x.key).filter(k=>ours.has(k)&&theirs.has(k)),shared=new Set(common);
  const leftOrder=l.map(x=>x.key).filter(k=>shared.has(k)),rightOrder=r.map(x=>x.key).filter(k=>shared.has(k));
  if(!same(leftOrder,common)&&!same(rightOrder,common)&&!same(leftOrder,rightOrder))throw Error('같은 제품 항목의 순서가 변경됐어요');
  const preferLocal=!same(leftOrder,common)||same(r.map(x=>x.key),b.map(x=>x.key));
  const primary=preferLocal?l:r,secondary=preferLocal?r:l;
  const byKey=map(result),order=primary.map(x=>x.key).filter(k=>byKey.has(k)),included=new Set(order);
  let previous=null;
  for(const {key} of secondary){
   if(!byKey.has(key))continue;
   if(!included.has(key)){order.splice(previous===null?0:order.indexOf(previous)+1,0,key);included.add(key);}
   previous=key;
  }
  return order.map(k=>byKey.get(k));
 }
 function product(b,l,r){
  const p={...r};
  for(const key of Object.keys({...b,...l,...r})){
   p[key]=['steps','details'].includes(key)?records(b[key]||[],l[key]||[],r[key]||[]):field(b[key],l[key],r[key]);
  }
  return p;
 }
 return {...remote,seq:Math.max(local.seq,remote.seq),mods:[...new Set([...remote.mods,...local.mods])],
  prods:records(base.prods,local.prods,remote.prods,product)};
}
const kindKey=(kind,...keys)=>kind+':'+keys.map(encodeURIComponent).join('/');
function encode(data){
 const items=new Map();
 function add(item){
  if(items.has(item.id))throw Error('제품 데이터의 고정 키가 겹칩니다 · '+item.id);
  items.set(item.id,JSON.stringify(item));
 }
 const {prods,...header}=data;
 add({id:'catalog',value:header,order:prods.map(p=>p.key)});
 for(const p of prods){
  const {steps,details,...product}=p;
  // 사본을 이동하다 중단돼도 남은 스텝을 원래 제품 밑에서 찾도록 제품은 마지막에 처리한다.
  for(const step of steps)add({id:kindKey('s',p.key,step.key),product:p.key,title:step.r[0],value:step});
  for(const detail of details)add({id:kindKey('d',p.key,detail.key),product:p.key,title:detail.name,value:detail});
  add({id:kindKey('p',p.key),title:p.id,value:product,details:details.map(d=>d.key),steps:steps.map(s=>s.key)});
 }
 return items;
}
function decode(items){
 const read=id=>{
  if(!items.has(id))throw Error('제품 항목이 없습니다 · '+id);
  return JSON.parse(items.get(id));
 };
 const catalog=read('catalog');
 return {...catalog.value,prods:catalog.order.map(pk=>{
  const p=read(kindKey('p',pk));
  return {...p.value,details:p.details.map(k=>read(kindKey('d',pk,k)).value),steps:p.steps.map(k=>read(kindKey('s',pk,k)).value)};
 })};
}
// 단일 항목 복원도 소속 목록의 순서와 같은 트랜잭션에서 공개한다.
async function restoreEdits(items,id,raw,previous){
 const edits=new Map([[id,raw]]),was=items.get(id);
 if(id!=='catalog'&&(raw===undefined||was===undefined)){
  const item=JSON.parse(raw??was),key=item.value.key,isProduct=id.startsWith('p:');
  const parentId=isProduct?'catalog':kindKey('p',item.product),list=isProduct?'order':id.startsWith('d:')?'details':'steps';
  if(!items.has(parentId))throw Error('상위 제품을 먼저 복원해 주세요');
  const parent=JSON.parse(items.get(parentId));
  parent[list]=parent[list].filter(k=>k!==key);
  if(raw!==undefined){
   const order=(await previous(parentId))?.[list]||[],at=order.indexOf(key);
   const next=at<0?undefined:order.slice(at+1).find(k=>parent[list].includes(k));
   parent[list].splice(next===undefined?parent[list].length:parent[list].indexOf(next),0,key);
  }
  edits.set(parentId,JSON.stringify(parent));
 }
 const next=new Map(items);
 for(const [key,value] of edits){if(value===undefined)next.delete(key);else next.set(key,value);}
 const data=decode(next);
 if(encode(data).size!==next.size||data.prods.some(p=>{
  const details=new Set(p.details.map(d=>d.key));return p.steps.some(s=>!details.has(s.detail));
 }))throw Error('연결된 제품·상세·스텝을 확인한 뒤 복원해 주세요');
 return edits;
}
function columns(item){
 const v=item.value;
 if(item.id==='catalog')return {'유형':'제품 목록','제품 수':item.order.length};
 if(item.id.startsWith('p:'))return {'유형':'제품','제품':v.id,'제품 키':v.key,'출처':v.source,'종류':v.type,TD:v.td,PL:v.pl,'계획 준비율':v.plan};
 if(item.id.startsWith('d:'))return {'유형':'상세','제품 키':item.product,'상세 키':v.key,'상세':v.name,PLAN:v.plan,'한도견본':v.link};
 const {key,detail,r,lot,eqp,ppid,link,easy,aliases,owners,...extra}=v;
 const fields={'유형':'스텝','제품 키':item.product,'상세 키':detail,'스텝 키':key,STEP:r[0],'STEP DESC':r[1],'MI 포인트':r[2],
  '모듈':r[3],'단계':MI_DATA.STAGES[r[4]]??r[4],'담당':r[5],'남은 일수':r[6],'Lot 도착':lot,PRP:r[7],
  '상태':({red:'위험',orange:'주의',green:'정상','':'정상'})[r[8]]??r[8],'메모':r[9],'EQP TYPE':eqp,PPID:ppid,'한도견본':link};
 if(easy)fields['쉬운 설명']=easy;
 if(aliases?.length)fields['별칭']=aliases;
 if(owners?.length)fields['담당 계정']=owners.map(o=>o.name+' · '+o.account);
 if(r.length>10)fields['추가 열']=r.slice(10);
 if(Object.keys(extra).length)fields['추가 필드']=extra;
 return fields;
}
// 32 KiB에 딱 맞는 옛 색인도 복귀할 수 있도록 큰 색인의 자동 전환 제외 표시는 별도 속성에 둔다.
const keepKey='mi.entity.original.products';
const fitsRetained=head=>new Blob([JSON.stringify({...head,retained:true})]).size<=32768;
async function retained(st,head){
 return !!head&&(head.retained||(!fitsRetained(head)&&(await st.propGet(keepKey)).v===true));
}
async function retainOriginal(st,head){
 if(fitsRetained(head))return {...head,retained:true};
 await st.propPut(keepKey,true);
 return head;
}
let repository;
function repo(st){
 return repository||=MI_ENTITY.open('products','제품·스텝',st,m=>{st.s.productMigration=m;st.notify();},
  {routeKey:'mi.data.idx',archiveRoute:true,bulkRead:true,stageReport:true,columns,restoreEdits,retainOriginal:head=>retainOriginal(st,head)});
}
async function legacyMirrors(st,data){
 const api='/rest/api/content',links=new Map();
 const title='스텝·MI 포인트 · '+st.s.pid;
 const found=await st.http('GET',api+'?type=page&spaceKey='+encodeURIComponent(st.s.space)+'&title='+encodeURIComponent(title)+'&expand=ancestors');
 const root=found.results[0];
 if(!root)return links;
 if(String(root.ancestors?.at(-1)?.id)!==String(st.s.pid))throw Error('기존 제품 사본의 위치를 확인해 주세요');
 async function scan(parent,keys){
  for(let start=0;;){
   const list=await st.http('GET',api+'/'+parent+'/child/page?limit=100&start='+start);
   for(const page of list.results){
    const suffix=page.title.match(/ · \[MI [^\]]+\]$/)?.[0],key=keys.get(suffix);
    if(!key)continue;
    if(links.has(key))throw Error('같은 고정 키의 사본이 두 개 있습니다 · '+key);
    links.set(key,{id:page.id,title:page.title,parent});
   }
   if(!list._links?.next||!list.results.length)break;
   start+=list.results.length;
  }
 }
 const tag=(...keys)=>' · [MI '+[st.s.pid,...keys].join(' ')+']';
 await scan(root.id,new Map(data.prods.map(p=>[tag(p.key),kindKey('p',p.key)])));
 for(const p of data.prods){
  const parent=links.get(kindKey('p',p.key));
  if(parent)await scan(parent.id,new Map(p.steps.map(s=>[tag(p.key,s.key),kindKey('s',p.key,s.key)])));
 }
 return links;
}
function adopter(links){
 return async(id,{call,get,put,owner,parent,title})=>{
  const old=links.get(id);
  if(!old)return null;
  const p=await call('GET','/'+old.id+'?expand=ancestors,version,body.storage');
  if(String(p.ancestors.at(-1)?.id)!==String(old.parent)||p.title!==old.title)throw Error('기존 사본이 이동됐어요 · '+id);
  const prop=await get(p.id,'mi-entity-owner');
  if(!prop.n){
   if(!p.body.storage.value.startsWith('<p>앱에서 자동으로 만드는 읽기용 사본입니다.'))throw Error('기존 사본의 본문을 확인해 주세요 · '+id);
   await put(p.id,'mi-entity-owner',owner,0);
  }else if(prop.v?.dashboard!==owner.dashboard||prop.v?.type!==owner.type||prop.v?.itemKey!==id)throw Error('다른 항목이 사용하는 페이지입니다 · '+id);
  const body={storage:{representation:'storage',value:p.body.storage.value}};
  await call('PUT','/'+p.id,{type:'page',title,ancestors:[{id:parent}],body,version:{number:p.version.number+1,minorEdit:true}});
  return {...p,title,ancestors:[{id:parent}]};
 };
}
return {merge,encode,decode,repo,legacyMirrors,adopter,retained,retainOriginal};
})();
