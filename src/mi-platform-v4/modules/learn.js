/* 제품의 스텝 순서는 지도에서 읽고, 사람이 작성한 학습 내용만 저장한다. */
(function(){
 'use strict';
 let rows=[], status='idle', draft=null, previous=null, busy=false, message='';
 const labels={lesson:'스텝 설명',card:'읽을거리',term:'용어'};
 const find=id=>rows.find(row=>row.id===id);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function button(c,action,text,extra=''){
  return '<button type="button" class="btn sm"'+c.A(c.action(action))+extra+'>'+text+'</button>';
 }
 async function load(c){
  status='loading';
  try{rows=await c.load();status='ready';}
  catch(e){status='failed';message=e.message;}
  c.render(true);
 }
 function steps(c){
  return c.products().map(product=>({
   label:[product.source,product.name||product.id].filter(Boolean).join(' · '),
   items:c.pts(product.id).map(step=>({
    id:'lesson-'+(step.uid||JSON.stringify([product.id,step.code,step.m])),
    label:[step.code,step.name,step.m].filter(Boolean).join(' · ')
   }))
  }));
 }
 function editor(c){
  const row=draft.row, lesson=row.kind==='lesson';
  const title=row.kind==='term'?'용어':'제목';
  return '<fieldset data-learn-editor class="stack" style="gap:4px;border:0;margin:0;padding:0;min-width:0"'+(busy?' disabled':'')+'>'+
   (lesson?'':'<input class="in" aria-label="'+title+'" data-field="title" placeholder="'+title+'" value="'+c.esc(row.title)+'">')+
   '<textarea class="in" rows="3" aria-label="내용" data-field="body" placeholder="내용을 입력하세요">'+c.esc(row.body)+'</textarea>'+
   '<div class="row-f">'+button(c,'save','저장')+button(c,'cancel','취소')+'</div></fieldset>';
 }
 function entry(c,row){
  if(draft&&draft.row.id===row.id)return editor(c);
  return '<div class="row-f" style="align-items:flex-start">'+
   '<button type="button" class="btn ghost" style="flex:1;min-width:0;height:auto;text-align:left;display:block;white-space:normal;overflow-wrap:anywhere"'+c.A(c.action('edit/'+row.id))+'>'+
   (row.kind==='lesson'?'':'<b>'+c.esc(row.title)+'</b>')+
   '<span class="t2" style="display:block;white-space:pre-wrap">'+c.esc(row.body)+'</span></button>'+
   button(c,'delete/'+row.id,'삭제',' aria-label="'+c.esc((row.title||labels[row.kind])+' 삭제')+'"')+'</div>';
 }
 function section(c,kind,title,items){
  const adding=draft&&!draft.before&&draft.row.kind===kind;
  return '<section class="card"><div class="h2">'+title+'<span class="sp"></span>'+
   button(c,'new/'+kind,'추가',' aria-label="'+labels[kind]+' 추가"')+'</div>'+
   (adding?editor(c):'')+items.map(r=>entry(c,r)).join('')+
   (!items.length&&!adding?'<div class="t3">등록된 '+(kind==='term'?'용어가':'읽을거리가')+' 없습니다.</div>':'')+'</section>';
 }
 function render(c){
  let html='<div class="hd"><div><h1>공부</h1></div>'+MI_NEWHIRE.libraryButton('공유 용어 · 기본 팩')+'</div>';
  if(status==='idle')load(c);
  if(status!=='ready')return html+(status==='failed'?c.esc(message)+' '+button(c,'reload','다시 불러오기'):'학습 내용을 불러오는 중…');
  if(message)html+='<div role="status" class="row-f">'+c.esc(message)+'</div>';
  if(previous)html+=button(c,'undo',labels[(previous.after||previous.before).kind]+' 변경 되돌리기');
  const groups=steps(c), seen=new Set();
  let path='<section class="card"><div class="h2">우리 스텝으로 배우는 경로</div>';
  if(!c.plain)path+='<p class="t3">미리보기 · 기본 제품과 스텝은 합성 예시입니다.</p>';
  for(const group of groups){
   path+='<div class="mod-h">'+c.esc(group.label)+'</div>';
   if(!group.items.length)path+='<div class="t3">등록된 스텝이 없습니다.</div>';
   for(const step of group.items){
    seen.add(step.id);
    const row=find(step.id);
    path+='<div class="row-f"><b>'+c.esc(step.label)+'</b><span class="sp"></span>'+
     (!row&&draft?.row.id!==step.id?button(c,'lesson/'+step.id,'설명 입력'):'')+'</div>'+
     (row?entry(c,row):draft?.row.id===step.id?editor(c):'');
   }
  }
  if(!groups.length)path+='<div class="t3">제품 화면에 제품과 스텝을 등록하면 여기에 학습 경로가 표시됩니다.</div>';
  for(const row of rows.filter(r=>r.kind==='lesson'&&!seen.has(r.id))){
   path+='<div class="mod-h">연결된 스텝 없음 · '+c.esc(row.title)+'</div>'+entry(c,row);
  }
  if(draft?.row.kind==='lesson'&&!seen.has(draft.row.id)&&!find(draft.row.id))path+=editor(c);
  const cards=rows.filter(r=>r.kind==='card'),now=new Date();
  const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
  const today=cards[day%cards.length], rest=cards.filter(r=>r!==today);
  let daily=section(c,'card','오늘의 한 장',today?[today]:[]);
  if(rest.length)daily+='<details class="card"'+(rest.some(r=>r.id===draft?.row.id)?' open':'')+'><summary>다른 읽을거리 · '+rest.length+'</summary>'+rest.map(r=>entry(c,r)).join('')+'</details>';
  return html+'<div class="grid g-21"><div class="stack">'+path+'</section></div><div class="stack">'+daily+
   section(c,'term','용어 설명',rows.filter(r=>r.kind==='term'))+'</div></div>';
 }
 function start(c,row,before){
  draft={row:{...row},before};message='';c.render(true);
  document.querySelector('[data-learn-editor] [data-field]')?.focus();
 }
 async function persist(c,before,after,undo){
  busy=true;
  const fieldset=document.querySelector('[data-learn-editor]');
  if(fieldset)fieldset.disabled=true;
  try{
   rows=await c.save(after?[after]:[],after?[]:[before.id]);
   previous=undo?null:{before,after};draft=null;message='';
  }catch(e){
   message=e.message;
   try{
    rows=await c.load();
    if(!same(find((after||before).id),before)){
     message+=' 최신 내용과 비교한 뒤 다시 저장하세요.';
     if(draft){
      draft.before=find(draft.row.id);
      message+=' 현재 저장 내용: '+(draft.before?[draft.before.title,draft.before.body].join(' · '):'삭제됨');
     }
    }
   }catch(readError){message+=' · '+readError.message;}
  }finally{busy=false;c.render(true);}
 }
 function action(c,value){
  if(busy)return;
  if(value==='reload'){load(c);return;}
  if(value==='cancel'){draft=null;message='';c.render(true);return;}
  if(value==='save'&&draft){
   const row={...draft.row,title:draft.row.title.trim(),body:draft.row.body.trim()};
   if(!row.title||!row.body){c.toast('제목 또는 용어와 내용을 입력하세요.');return;}
   return persist(c,draft.before,row,false);
  }
  if(draft){c.toast('편집 중인 내용을 저장하거나 취소하세요.');return;}
  const slash=value.indexOf('/'),cmd=value.slice(0,slash),id=value.slice(slash+1),row=find(id);
  if(cmd==='new'&&(id==='card'||id==='term')){
   start(c,{id:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),kind:id,title:'',body:''});
  }else if(cmd==='lesson'){
   const step=steps(c).flatMap(group=>group.items).find(s=>s.id===id);
   if(step)start(c,{id,kind:'lesson',title:step.label,body:''});
  }else if(cmd==='edit'&&row)start(c,row,row);
  else if(cmd==='delete'&&row)return persist(c,row,undefined,false);
  else if(value==='undo'&&previous){
   const {before,after}=previous;
   if(!same(find((before||after).id),after)){c.toast('다른 사용자가 변경한 내용은 되돌릴 수 없습니다.');return;}
   return persist(c,after,before,true);
  }
 }
 document.addEventListener('input',event=>{
  const field=event.target;
  if(!busy&&draft&&field.closest('[data-learn-editor]')&&['title','body'].includes(field.dataset.field)){
   draft.row[field.dataset.field]=field.value;
  }
 });
 MI_MODULES.register({id:'learn',label:'공부',icon:'learn',render,action});
})();
