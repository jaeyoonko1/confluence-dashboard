/* 원본은 버튼을 누른 시점에 조회한다. 미리보기는 기존 모듈 저장 형식을 공유한다. */
const MI_WRITING=(()=>{
 const titles={evaluation:'평가 결론',case:'사례',reply:'회신',day:'일지 하루 틀',lot:'첫 Lot 당일'};
 const outlines={evaluation:['평가 목적','비교한 조건','측정 결과','판정 근거','후속 확인'],
  case:['관찰한 현상','재현 조건','원인과 근거','조치 후 변화'],
  reply:['문의 요약','확인한 사실','답변','후속 일정'],
  day:['오늘 할 일','관찰·측정 기록','결정 사항','다음 작업'],
  lot:['대상 Lot와 스텝','검사 전 확인','당일 관찰 결과','이상 시 연락 대상','인계 사항']};
 const keyOf=title=>title.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const labels={term:'용어',faq:'FAQ',tpl:'템플릿'};
 function tpl(key){
  return '<button type="button" class="btn ghost sm" data-writing-template="'+key+'" aria-label="'+titles[key]+' 틀 넣기">틀 넣기'+(key==='day'||key==='lot'?' · '+titles[key]:'')+'</button>';
 }
 function question(row,esc,A){
  if(row.type!=='질문')return '';
  return '<dt>답변</dt><dd>'+(row.answer?'<div style="white-space:pre-wrap">'+esc(row.answer)+'</div><div class="row-f"><select aria-label="남길 유형"><option value="faq">FAQ</option><option value="term">용어</option></select><button class="btn sm"'+A('keepanswer:'+row.id)+'>용어/FAQ로 남기기</button></div>':
   '<textarea class="ta" aria-label="질문 답변"></textarea>'+tpl('reply')+' <button class="btn sm"'+A('answer:'+row.id)+'>답변 저장</button>')+'</dd>';
 }
 function install(app){
  const {host,hosted,plain,toast}=app, repos=new Map(),cache=new Map();
  async function getOrCreate(type,item){
   if(typeof MI_CONTENT!=='undefined'){
    const content=MI_CONTENT.open(type),before=await content.get(item.id);
    if(before)return before;
    await content.save([{before:null,after:MI_CONTENT.draft(item.id,item.title,item)}]);
    return item;
   }
   let repo=repos.get(type);
   if(!repo){
    repo=hosted?MI_ENTITY.open(type,labels[type],MI_STORE,toast):miModuleStore(type,{plain,hosted,toast},MI_STORE);
    repos.set(type,repo);
   }
   if(!hosted){
    const found=(await repo.load()).find(r=>r.id===item.id);
    if(found)return found;
    return (await repo.save([item])).find(r=>r.id===item.id);
   }
   await app.connection;
   if(MI_STORE.s.mode!=='online')throw Error('페이지 연결을 확인해 주세요');
   let route=await repo.settled();
   if(!route.n){
    await repo.migrate({n:0,head:null,items:new Map()});
    route=await repo.settled();
   }
   if(!route.v?.entity)throw Error('항목 페이지 저장 경로를 확인해 주세요');
   const view=await repo.snapshot(route,new Set([item.id]));
   if(view.items.has(item.id))return JSON.parse(view.items.get(item.id));
   await repo.save(view.epoch,view.items,new Map([[item.id,JSON.stringify(item)]]),view.versions);
   return item;
  }
  host.addEventListener('click',async event=>{
   const btn=event.target.closest('[data-writing-template]');
   if(!btn||btn.disabled)return;
   const key=btn.dataset.writingTemplate;
   const area=btn.parentElement.querySelector('textarea'),jr=btn.parentElement.nextElementSibling;
   btn.disabled=true;
   try{
    if(!cache.has(key)){
     const item={id:keyOf(titles[key]),title:titles[key],body:outlines[key].map(s=>s+' · ').join('\n'),status:'초안'};
     cache.set(key,getOrCreate('tpl',item).then(row=>row.body).catch(err=>{cache.delete(key);throw err;}));
    }
    const body=await cache.get(key);
    if(typeof MI_CONTENT!=='undefined')cache.delete(key);
    if(!btn.isConnected)return;
    if(typeof body!=='string'||!body.trim())throw Error('템플릿 본문을 확인해 주세요');
    if(jr?.matches('.jr'))app.appendJournal(jr,body);
    else if(area&&!area.disabled){
     const at=area.selectionEnd;
     const text=(at&&area.value[at-1]!=='\n'?'\n':'')+body+(at<area.value.length?'\n':'');
     area.setRangeText(text,at,at,'end');area.dispatchEvent(new Event('input',{bubbles:true}));area.focus();
    }
   }catch(error){toast('틀을 넣지 못했어요 · '+error.message);}
   finally{btn.disabled=false;}
  });
  async function respond(op,row,node){
   if(!node||node.disabled||row?.type!=='질문')return;
   node.disabled=true;
   try{
    if(op==='answer'){
     const answer=node.parentElement.querySelector('textarea').value.trim();
     if(!answer)throw Error('답변을 입력해 주세요');
     await app.update(row,{answer,stage:Math.max(3,row.stage),eta:'답변 등록'});
     if(node.isConnected)app.reopen(row.id);
    }else if(row.answer){
     const type=node.parentElement.querySelector('select').value;
     const title=row.t||row.desc,id=type==='term'?keyOf(title):'answer-'+row.id;
     const saved=await getOrCreate(type,{id,title,body:row.answer,status:'초안',source:row.id});
     toast(saved.source===row.id?labels[type]+' 초안으로 남겼어요':'같은 이름의 '+labels[type]+' 항목이 이미 있어요');
    }
   }catch(error){toast('저장하지 못했어요 · '+error.message);}
   finally{node.disabled=false;}
  }
  return {respond};
 }
 return {tpl,question,install};
})();
