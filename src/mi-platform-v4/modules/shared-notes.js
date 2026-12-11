/* 공유 속성에는 명시적으로 공개한 줄만 게시한다. 개인 일지 속성은 조회하지 않는다. */
var MI_SHARED=(function(){
 'use strict';
 const key='mi.notes.shared', esc=MI_RICH.escape;
 const identity=(a,b)=>JSON.stringify([a,b]);
 function rows(input,own=false){
  return input.map(r=>{
   const line={t:String(r.t||''),d:Math.min(12,Math.max(0,r.d|0)),b:!!r.b,
    m:['todo','done','star','urg'].includes(r.m)?r.m:''};
   if(r.rich)line.rich=MI_RICH.clean(String(r.rich));
   if(r.h)line.h=Math.min(3,Math.max(1,r.h|0));
   if(r.col)line.col=Math.min(10000,Math.max(1,r.col|0));
   if(r.number)line.number=true;
   if(r.fold)line.fold=true;
   if(r.tb){line.tb=r.tb.map(cells=>cells.map(String));if(r.spans)line.spans=structuredClone(r.spans);}
   if(r.img){
    line.img={caption:String(r.img.caption||''),width:Number(r.img.width)||320};
    if(r.img.n)line.img.n=String(r.img.n);
    else{
     const url=r.img.u||(own&&r.img.k&&localStorage.getItem('mi4img.'+r.img.k));
     if(/^data:image\/(png|jpeg|gif|webp);base64,/i.test(url||''))line.img.u=url;
    }
   }
   return line;
  });
 }
 function bind(ctx){
  const {host,store,hosted}=ctx,local='mi-shared:'+location.pathname+':'+ctx.plain;
  const author=()=>store.s.user||(hosted?'':'미리보기 사용자');
  const pending=()=>local+':pending:'+identity(store.s.pid,author());
  const subsKey=()=>local+':볼트:'+identity(store.s.pid,author());
  const subs=()=>JSON.parse(localStorage.getItem(subsKey())||'[]');
  let timer,tail=Promise.resolve(),known=[],checking='',loaded=false,cycle=0;
  function ready(){if(!ctx.ready()||!author())throw Error('개인 노트를 불러온 뒤 다시 시도해 주세요');}
  async function snapshot(){
   ready();
   if(!hosted){
    const saved=localStorage.getItem(local);
    if(saved)return JSON.parse(saved);
    return {n:0,items:ctx.plain?[]:[{author:'합성 작성자',id:'sample-check',title:'측정 전 확인',section:'합성 업무 노트',
     rows:[{t:'측정 조건과 반복 횟수를 기록합니다.'}],updated:'2030-02-03T00:00:00Z'}]};
   }
   for(let attempt=0;;attempt++){
    const {n,v}=await store.propGet(key);
    try{return {n,head:v,items:(await store.unpackProperty(key,v))||[]};}
    catch(e){if(!v?.parts||attempt>=3||(await store.propGet(key)).n===n)throw e;}
   }
  }
  function enabled(id){
   const tree=ctx.tree(),node=tree.find(n=>n.id===id);
   if(node?.shared!==undefined)return node.shared;
   const group=MI_OBSIDIAN.section(tree,id);
   return !!tree.find(n=>n.id===group)?.sectionShared;
  }
  function mine(){
   const tree=ctx.tree();
   return ctx.ordered().filter(n=>n.id!==MI_OBSIDIAN.journalSection&&enabled(n.id)).map(n=>{
    const group=MI_OBSIDIAN.section(tree,n.id);
    return {author:author(),id:n.id,title:n.title,section:tree.find(x=>x.id===group)?.title||(group===MI_OBSIDIAN.journalSection?'일지':n.title),
     rows:rows(ctx.journal()[n.id]||[],true)};
   });
  }
  async function publish(){
   for(let attempt=0;attempt<5;attempt++){
    const cur=await snapshot(),others=cur.items.filter(x=>x.author!==author());
    const own=mine().map(item=>{
     const old=cur.items.find(x=>x.author===item.author&&x.id===item.id);
     if(old){const {updated,...data}=old;if(JSON.stringify(data)===JSON.stringify(item))return old;}
     return {...item,updated:new Date().toISOString()};
    });
    if(JSON.stringify(own)===JSON.stringify(cur.items.filter(x=>x.author===author())))return;
    const items=others.concat(own);
    try{
     if(hosted)await store.commitPacked(key,items,cur.n,cur.head,28500);
     else{
      if((JSON.parse(localStorage.getItem(local))?.n||0)!==cur.n)continue;
      localStorage.setItem(local,JSON.stringify({n:cur.n+1,items}));
     }
     return;
    }catch(e){if(attempt===4||![400,409].includes(e.status))throw e;}
   }
   throw Error('공유 목록 저장 충돌 · 다시 시도해 주세요');
  }
  function sync(){
   clearTimeout(timer);
   const run=tail.then(async()=>{
    const token=localStorage.getItem(pending());if(!token)return;
    await publish();if(localStorage.getItem(pending())===token)localStorage.removeItem(pending());
   });
   tail=run.catch(()=>{});return run;
  }
  const hasShares=()=>ctx.tree().some(n=>n.shared||n.sectionShared);
  let active=hasShares();
  function changed(){
   const now=hasShares();
   if(active||now||localStorage.getItem(pending())){
    localStorage.setItem(pending(),MI_NOTE.id());
    clearTimeout(timer);timer=setTimeout(()=>sync().catch(ctx.error),400);
   }
   active=now;
  }
  function button(act,title,attrs=''){return '<button class="btn sm" data-sh="'+act+'" '+attrs+'>'+title+'</button>';}
  function menu(id){
   const group=MI_OBSIDIAN.section(ctx.tree(),id),on=!!ctx.tree().find(n=>n.id===group)?.sectionShared;
   const note=id===MI_OBSIDIAN.journalSection?'':button('toggle',(enabled(id)?'✓ ':'')+'팀에 공유','aria-pressed="'+enabled(id)+'" data-id="'+esc(id)+'"');
   return note+(id===group?button('section',(on?'✓ ':'')+'섹션 전체 팀에 공유','aria-pressed="'+on+'" data-id="'+esc(group)+'"'):'');
  }
  function display(query){
   const slot=host.querySelector('[data-sh-list]');if(!slot)return;
   query=query.trim().toLocaleLowerCase();
   slot.innerHTML=known.map(n=>{
    if(![n.author,n.title].some(x=>x.toLocaleLowerCase().includes(query)))return '';
    return '<div class="rw" data-author="'+esc(n.author)+'" data-id="'+esc(n.id)+'"><div class="mn"><b>'+esc(n.title)+'</b><div class="mt">'+esc(n.author)+' · '+esc(n.section)+'</div></div>'+
     button('read','읽기')+button('copy','내 노트로 복사')+button('vault','내 볼트로')+'</div>';
   }).join('')||'<p class="t3">공유된 노트가 없어요</p>';
  }
  async function refresh(){known=(await snapshot()).items.filter(n=>n.author!==author());loaded=true;}
  function lookup(ref){return known.find(n=>n.author===ref.author&&n.id===ref.id);}
  function status(node){
   if(!node?.origin){checking='';return '';}
   const ref=node.origin;
   if(checking!==node.id){checking=node.id;void refresh().then(updateStatus).catch(ctx.error);}
   queueMicrotask(updateStatus);
   return '<div class="t3">from: '+esc(ref.author)+'/'+esc(ref.id)+' <span data-sh-status="'+esc(node.id)+'"></span></div>';
  }
  function updateStatus(){
   const slot=host.querySelector('[data-sh-status]'),ref=ctx.tree().find(n=>n.id===slot?.dataset.shStatus)?.origin;
   if(!ref||!loaded)return;
   const src=lookup(ref);
   slot.innerHTML=!src?'원본 공유가 꺼졌어요':src.updated!==ref.updated?button('again','원본이 바뀌었어요 · 다시 가져오기'):'';
  }
  function copy(src,target){
   const group=ctx.tree().find(n=>n.importGroup);
   if((target||group)&&MI_OBSIDIAN.source(ctx.tree(),(target||group).id)==='local')
    throw Error('로컬 원본 섹션은 Obsidian에서 고쳐 주세요');
   if(!target){
    const parent=group||{id:'note-'+MI_NOTE.id(),title:'가져온 노트',parent:'',importGroup:true};
    if(!group)ctx.tree().push(parent);
    parent.fold=false;
    target={id:'note-'+MI_NOTE.id(),title:src.title,parent:parent.id};ctx.tree().push(target);
   }
   ctx.journal()[target.id]=rows(src.rows).map(r=>({...r,uid:MI_NOTE.id()}));
   target.origin={author:src.author,id:src.id,updated:src.updated};ctx.saved(target.id);
  }
  let vaultTail=Promise.resolve();
  function vault(src,automatic){
   const write=vaultTail.then(()=>writeVault(src,automatic));
   vaultTail=write.catch(()=>{});return write;
  }
  async function writeVault(src,automatic){
   const list=subs(),entry=list.find(n=>n.author===src.author&&n.id===src.id);
   const path=await ctx.vault(src,rows(src.rows),entry?.title===src.title?entry.path:null,automatic);
   const next={author:src.author,id:src.id,title:src.title,path};
   if(!entry||entry.path!==path)localStorage.setItem(subsKey(),JSON.stringify(list.filter(n=>n!==entry).concat(next)));
  }
  async function click(b){
   ready();const action=b.dataset.sh;
   if(action==='toggle'||action==='section'){
    const id=b.dataset.id;let n=ctx.tree().find(n=>n.id===id);
    if(!n){n=ctx.ordered().find(n=>n.id===id)||{id,title:'일지',parent:''};ctx.tree().push(n);}
    if(action==='section'||id===MI_OBSIDIAN.journalSection){
     n.sectionShared=!n.sectionShared;
     for(const child of ctx.tree())if(MI_OBSIDIAN.section(ctx.tree(),child.id)===id)delete child.shared;
    }else n.shared=!enabled(id);
    ctx.save();await sync();ctx.close();ctx.render();return;
   }
   if(action==='list'){
    await refresh();ctx.modal('다른 사람 노트','<div class="m-b"><input class="in" data-sh-search aria-label="사람·제목 검색" placeholder="사람·제목 검색"><div data-sh-list></div></div>');
    display('');updateStatus();return;
   }
   const target=action==='again'?ctx.tree().find(n=>n.id===b.closest('[data-sh-status]').dataset.shStatus):null;
   const ref=target?.origin||b.closest('[data-author]').dataset;
   await refresh();const src=lookup(ref);
   if(!src){display(host.querySelector('[data-sh-search]')?.value||'');updateStatus();throw Error('원본 공유가 꺼졌어요');}
   if(action==='read')ctx.modal(esc(src.title),'<div class="m-b"><div class="t3">읽기 전용 · '+esc(src.author)+' · '+esc(src.updated)+'</div>'+ctx.body(rows(src.rows))+'</div>');
   else if(action==='vault'){await vault(src,false);ctx.toast('내 볼트에 저장했어요');}
   else copy(src,target);
  }
  host.addEventListener('mi-share-toggle',e=>click({dataset:{sh:'toggle',id:e.detail}}).catch(ctx.error));
  host.addEventListener('click',e=>{const b=e.target.closest('[data-sh]');if(b&&!b.disabled){b.disabled=true;click(b).catch(ctx.error).finally(()=>b.disabled=false);}});
  host.addEventListener('input',e=>{if(e.target.matches('[data-sh-search]'))display(e.target.value);});
  async function tick(){
   if(cycle||document.hidden||!ctx.ready())return;
   cycle++;
   try{
    if(localStorage.getItem(pending()))await sync();
    const list=subs();
    if(list.length||host.querySelector('[data-sh-status],.modal.on [data-sh-list]')){
     await refresh();updateStatus();display(host.querySelector('[data-sh-search]')?.value||'');
     for(const ref of list){const src=lookup(ref);if(src)await vault(src,true);}
    }
   }catch(e){ctx.error(e);}finally{cycle--;}
  }
  setInterval(tick,60000);
  return {enabled,menu,status,changed,loaded:()=>{active=hasShares();checking='';loaded=false;}};
 }
 return {bind};
})();
