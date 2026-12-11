/* 항목 본문과 개정 번호는 함께 캐시한다. 편집 중인 값은 다른 조회로 교체하지 않는다. */
const MI_CONTENT=(()=>{
 const stores=new Map();
 let app;
 function init(context){app=context;}
 function open(type){
  if(!Object.hasOwn(MI_ENTITY.contentTypes,type))throw Error('지원하지 않는 콘텐츠 유형입니다.');
  if(stores.has(type))return stores.get(type);
  const entity=app.hosted?MI_ENTITY.open(type,MI_ENTITY.contentTypes[type],MI_STORE,app.toast):null;
  const local=entity?null:miModuleStore(type,app,MI_STORE);
  let index=null, generation=0;
  const bodies=new Map(),bases=new WeakMap();
  function clear(){index=null;bodies.clear();generation++;}
  async function ready(){
   if(entity){await app.connection;if(MI_STORE.s.mode!=='online')throw Error('팀 공간 연결을 확인해 주세요.');}
  }
  function capture(raw,revision,epoch){
   if(raw===undefined)return null;
   const value=JSON.parse(raw);
   bases.set(value,{raw,revision,epoch});
   return value;
  }
  function list(refresh=false){
   if(refresh)clear();
   if(!index){
    const ticket=generation;
    index=ready().then(async()=>{
     if(entity)return entity.summary();
     return (await local.load()).map(row=>{
      const raw=JSON.stringify(row);
      if(generation===ticket)bodies.set(row.id,Promise.resolve(capture(raw)));
      return {id:row.id,title:row.title,...MI_ENTITY.contentInfo(row)};
     });
    }).catch(error=>{if(generation===ticket)clear();throw error;});
   }
   return index;
  }
  async function get(id){
   const current=list(),rows=await current;
   if(current!==index)return get(id);
   if(!rows.some(row=>row.id===id))return null;
   if(!bodies.has(id)){
    const ticket=generation;
    const read=(async()=>{
     const route=await entity.settled();
     if(!route.v?.entity)throw Error('저장 경로가 바뀌었습니다. 목록을 새로고침해 주세요.');
     const view=await entity.snapshot(route,new Set([id]));
     return capture(view.items.get(id),view.versions.get(id),view.epoch);
    })().catch(error=>{if(generation===ticket)bodies.delete(id);throw error;});
    bodies.set(id,read);
   }
   return bodies.get(id);
  }
  // before는 get에서 받은 원본이며 새 항목은 null이다. 일괄 저장도 같은 충돌 기준을 쓴다.
  async function save(changes){
   if(!changes.length)return;
   await ready();
   const baseline=new Map(),edits=new Map(),versions=new Map(),epochs=new Set();
   for(const {before,after} of changes){
    if(!after?.id||edits.has(after.id)||before&&before.id!==after.id)throw Error('항목 키가 잘못되었거나 중복되었습니다.');
    if(before){
     const base=bases.get(before);
     if(!base)throw Error('목록을 다시 열고 편집해 주세요.');
     baseline.set(after.id,base.raw);versions.set(after.id,base.revision);
     if(base.epoch)epochs.add(base.epoch);
    }
    edits.set(after.id,JSON.stringify(after));
   }
   const previousIndex=await list();
   let saved;
   try{
    if(entity){
     let route=await entity.settled();
     if(!route.n){await entity.migrate({n:0,head:null,items:new Map()});route=await entity.settled();}
     const epoch=route.v?.entity?.epoch;
     if(!epoch||[...epochs].some(e=>e!==epoch))throw Error('저장 경로가 변경되었습니다. 새로고침해 주세요.');
     // 삭제했던 이름을 다시 만들 때도 삭제 개정을 확인한다.
     const added=new Set([...edits.keys()].filter(id=>!baseline.has(id)));
     if(added.size){
      const current=await entity.snapshot(route,added);
      for(const id of added)if(!current.items.has(id))versions.set(id,current.versions.get(id));
     }
     saved=await entity.save(epoch,baseline,edits,versions,true);
    }else{
     const writer=miModuleStore(type,app,MI_STORE);
     const current=new Map((await writer.load()).map(row=>[row.id,JSON.stringify(row)]));
     for(const id of edits.keys())if(current.get(id)!==baseline.get(id))throw Error('다른 편집이 저장되었습니다. 목록을 다시 열어 비교해 주세요.');
     await writer.save(changes.map(change=>change.after));
    }
   }catch(error){clear();throw error;}
   const next=new Map((index?await index:previousIndex).map(row=>[row.id,row]));
   for(const [id,raw] of edits){
    const revision=saved?.versions.get(id),row=capture(raw,revision,saved?.epoch);
    bodies.set(id,Promise.resolve(row));
    next.set(id,{id,title:row.title,revision,page:saved?.pages.get(id),...MI_ENTITY.contentInfo(row)});
   }
   index=Promise.resolve([...next.values()]);
  }
  const repo={list,get,save};stores.set(type,repo);return repo;
 }
 const key=value=>String(value).normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const statuses=['초안','검토','게시','재확인 필요'];
 function status(row){
  const due=new Date(row.updated);due.setFullYear(due.getFullYear()+1);
  return Date.now()>=due.getTime()?'재확인 필요':row.status||'초안';
 }
 function draft(id,title,fields={}){
  const now=new Date().toISOString();
  return {id,title,status:'초안',created:now,updated:now,...fields};
 }
 async function use(type,id){
  const repo=open(type),before=await repo.get(id);
  if(before)await repo.save([{before,after:{...before,uses:(Number(before.uses)||0)+1,lastUsed:new Date().toISOString()}}]);
 }
 return {init,open,key,draft,status,statuses,use};
})();
