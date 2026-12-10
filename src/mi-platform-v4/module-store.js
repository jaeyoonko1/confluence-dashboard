/* 모듈 하나의 항목 목록. 조각을 먼저 쓰고 버전이 일치하는 색인만 공개한다. */
function miModuleStore(id, app, store){
 'use strict';
 const key='mi.module.'+id, local='mi-module:'+location.pathname+':'+(app.plain?'plain:':'demo:');
 let baseline=null, latest=null, queue=Promise.resolve();
 function ordered(work){
  const result=queue.then(work).catch(error=>{
   app.toast(id+' 저장소 · '+error.message);
   throw error;
  });
  queue=result.catch(()=>{});
  return result;
 }
 async function read(k){
  if(!app.hosted)return JSON.parse(localStorage.getItem(local+k))||{n:0,v:null};
  await app.connection;
  if(store.s.mode!=='online')throw new Error('페이지 저장소에 연결한 뒤 다시 시도해 주세요');
  return store.propGet(k);
 }
 async function write(k,v,n){
  if(app.hosted)return store.propCommit(k,v,n);
  const old=JSON.parse(localStorage.getItem(local+k));
  if((old?old.n:0)!==n)throw Object.assign(new Error('저장 버전 충돌'),{status:409});
  localStorage.setItem(local+k,JSON.stringify({n:n+1,v:v}));
 }
 function part(head,i){return key+'.'+head.tag+'.'+i;}
 async function discard(keys){
  for(const k of keys){
   try{if(app.hosted)await store.propDelete(k);else localStorage.removeItem(local+k);}
   catch(e){app.toast(id+' 이전 저장 조각 정리 실패 · '+e.message);}
  }
 }
 function index(items){
  const map=new Map();
  for(const item of items){
   if(!item||typeof item.id!=='string'||!item.id||map.has(item.id))throw new Error('항목 ID가 비어 있거나 중복됐어요');
   map.set(item.id,JSON.stringify(item));
  }
  return map;
 }
 async function snapshot(){
  for(let attempt=0;attempt<4;attempt++){
   const {v:head,n}=await read(key);
   if(!n)return {n,keys:[],items:new Map()};
   if(!head||!Number.isSafeInteger(head.count)||head.count<1||!/^\w+$/.test(head.tag))throw new Error('모듈 색인을 읽을 수 없어요');
   const keys=[],bytes=[];
   for(let i=0;i<head.count;i++){
    const k=part(head,i),chunk=await read(k);
    if(typeof chunk.v!=='string')break;
    keys.push(k);
    bytes.push(Uint8Array.from(atob(chunk.v),c=>c.charCodeAt(0)));
   }
   if(keys.length!==head.count){
    if((await read(key)).n!==n)continue;
    throw new Error('저장 조각이 누락됐어요');
   }
   const decoder=new TextDecoder('utf-8',{fatal:true});
   const json=bytes.map(b=>decoder.decode(b,{stream:true})).join('')+decoder.decode();
   return {n,keys,items:index(JSON.parse(json))};
  }
  throw new Error('다른 사용자가 저장 중이에요. 다시 불러와 주세요');
 }
 function values(map){return Array.from(map.values(),v=>JSON.parse(v));}
 async function save(upserts,removed){
  if(!baseline)throw new Error('편집 전에 데이터를 불러와 주세요');
  const changes=index(upserts);
  for(const id of removed){
   if(typeof id!=='string'||!id||changes.has(id))throw new Error('삭제할 항목 ID를 확인해 주세요');
   changes.set(id,undefined);
  }
  for(let attempt=0;attempt<4;attempt++){
   const current=await snapshot(),items=current.items;
   const audit=[];
   let dirty=false;
   for(const [id,value] of changes){
    if(items.get(id)===value)continue;
    if(items.get(id)!==baseline.get(id))throw new Error(id+' 항목이 변경됐어요. 다시 불러와 주세요');
    if(key!=='mi.module.history')audit.push([items.get(id),value]);
    if(value===undefined)items.delete(id);else items.set(id,value);
    dirty=true;
   }
   if(!dirty){baseline=latest=items;return values(items);}
   if(id==='history')MI_HISTORY.prune(items);
   const bytes=new TextEncoder().encode(JSON.stringify(values(items)));
   // 24,573 bytes -> 32,764 base64 characters plus JSON quotes.
   const size=24573,head={tag:Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16).padStart(8,'0')).join(''),count:Math.ceil(bytes.length/size)};
   const staged=[];
   try{
    for(let offset=0;offset<bytes.length;offset+=size){
     const k=part(head,staged.length);
     await write(k,btoa(String.fromCharCode(...bytes.subarray(offset,offset+size))),0);
     staged.push(k);
    }
   }catch(e){await discard(staged);throw e;}
   try{await write(key,head,current.n);}
   catch(e){
    // A lost response can mean the head was published. Keep its chunks.
    if(e.status!==409&&e.status!==400)throw e;
    await discard(staged);
    if(attempt===3)throw e;
    continue;
   }
   baseline=latest=items;
   for(const [before,after] of audit)MI_HISTORY.moduleItem(id,before&&JSON.parse(before),after&&JSON.parse(after));
   await discard(current.keys);
   return values(items);
  }
 }
 return {
  load:()=>ordered(async()=>{baseline=latest=(await snapshot()).items;return values(baseline);}),
  // 구조 화면의 읽기 전용 조회는 원본 편집기가 충돌 검사에 쓰는 baseline을 바꾸지 않는다.
  inspect:force=>ordered(async()=>{
   if(force||!latest)latest=(await snapshot()).items;
   return values(latest);
  }),
  save:(items,removed=[])=>ordered(()=>save(items,removed))
 };
}
