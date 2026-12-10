/* 요청자 렌즈. 제품과 문의는 원래 저장소에서 읽고 대기 항목만 모듈에 기록한다. */
(function(){
 'use strict';
 const fields=[['product','제품'],['step','스텝'],['title','기다리는 것'],['due','필요일'],['reply','제공 예정일']];
 const stages=['접수','담당 배정','진행','회신','완료'];
 let rows=[], phase='initial', draft=null, deleted=null, busy=false;
 function button(c,action,label,cls='btn sm'){
  return '<button class="'+cls+'"'+c.A(c.action(action))+'>'+c.esc(label)+'</button>';
 }
 async function load(c){
  phase='loading';
  try{
   rows=await c.load();
   if(draft)draft.conflict=JSON.stringify(rows.find(r=>r.id===draft.values.id))!==JSON.stringify(draft.base);
   phase='ready';
  }catch(e){phase='error';}
  c.render(true);
 }
 function expected(c,p,s){
  const id='date-'+encodeURIComponent(JSON.stringify(s.uid?['uid',s.uid]:[p.id,s.code]));
  const record=rows.find(r=>r.id===id);
  if(draft&&draft.values.id===id){
   return '<input type="date" class="in" style="width:auto" aria-label="예상 준비일" data-rq-field="date" value="'+c.esc(draft.values.date)+'">'+button(c,'save','저장')+button(c,'cancel','취소');
  }
  return phase==='ready'?button(c,'date:'+id,'준비 '+(record?.date||'예정일 입력'),'btn sm ghost'):'';
 }
 function products(c){
  return c.products().map(p=>{
   const points=c.pts(p.id), ready=points.filter(s=>s.stage>=4).length;
   const risk=points.filter(s=>s.st==='red'||s.st==='orange');
   const percent=points.length?Math.round(100*ready/points.length)+'%':'산정 전';
   return '<div class="rq"><div class="row-f"><button class="btn sm ghost"'+c.A('go:product/'+p.id)+'>'+c.esc(p.name||p.id)+'</button><small class="t3">'+c.esc(p.source)+'</small><span class="sp"></span><b class="num">'+percent+'</b><small class="t3">준비 '+ready+' / '+points.length+'</small></div>'+
    risk.map(s=>'<div class="row-f"><span class="dot d-'+s.st+'"></span><span>'+c.esc(s.code+' '+s.name)+'</span><span class="sp"></span><small class="t3">'+c.esc(s.note||'준비 일정 확인 필요')+(s.dd==null?'':' · Lot D-'+c.esc(s.dd))+'</small>'+expected(c,p,s)+'</div>').join('')+'</div>';
  }).join('')||'<div class="rq t3">등록된 제품이 없습니다.</div>';
 }
 function requests(c){
  return c.myRequests().map(r=>{
   const stage=stages[r.stage]||'단계 미확인';
   return '<button class="rw" style="width:100%"'+c.A('item:'+r.id)+'><span class="mn"><b class="tt">'+c.esc(r.t)+'</b><small class="mt">'+c.esc([r.id,r.type,r.p,r.s].filter(Boolean).join(' · '))+'</small></span><span><b>'+stage+'</b><span class="seg5">'+stages.map((_,i)=>'<i class="'+(i<=r.stage?'on':'')+'"></i>').join('')+'</span><small>'+c.esc(r.eta||'착수 일정 미정')+'</small></span></button>';
  }).join('')||'<div class="rq t3">내가 접수한 요청이 없습니다.</div>';
 }
 function editor(c){
  return '<tr data-rq-edit>'+fields.map(([k,label])=>'<td><input class="in" style="min-width:6em;width:100%" aria-label="'+label+'" data-rq-field="'+k+'" type="'+(['due','reply'].includes(k)?'date':'text')+'"'+(k==='product'?' list="rq-products"':'')+' value="'+c.esc(draft.values[k])+'"'+(busy?' disabled':'')+'></td>').join('')+
   '<td style="white-space:nowrap">'+button(c,'save','저장')+button(c,'cancel','취소')+'</td></tr>';
 }
 function waiting(c){
  if(phase!=='ready')return '<div class="rq t3">'+(phase==='error'?button(c,'reload','다시 불러오기'):'대기 항목을 불러오는 중…')+'</div>';
  const body=rows.filter(r=>r.kind!=='date').map(row=>{
   if(draft&&draft.values.id===row.id)return editor(c);
   return '<tr>'+fields.map(([k,label])=>'<td><button title="'+label+' 편집"'+c.A(c.action('edit:'+row.id+':'+k))+'>'+c.esc(row[k]||'—')+'</button></td>').join('')+'<td>'+button(c,'delete:'+row.id,'삭제','btn sm ghost')+'</td></tr>';
  }).join('')+(draft&&draft.values.kind!=='date'&&!rows.some(r=>r.id===draft.values.id)?editor(c):'');
  return '<datalist id="rq-products">'+c.products().map(p=>'<option value="'+c.esc(p.id)+'">').join('')+'</datalist>'+
   (body?'<div style="overflow:auto"><table class="tbl"><thead><tr>'+fields.map(f=>'<th>'+f[1]+'</th>').join('')+'<th>작업</th></tr></thead><tbody>'+body+'</tbody></table></div>':'<div class="rq t3">현재 기다리는 항목이 없습니다.</div>')+
   (draft&&draft.conflict?'<p class="t3">다른 사용자가 이 항목을 변경했습니다. 입력값을 확인하고 취소하면 최신 값이 보입니다.</p>':'');
 }
 function render(c){
  if(phase==='initial')load(c);
  return '<div class="row-f"><h1>요청자 화면</h1>'+(c.plain?'':'<span class="chip c-purple">합성 미리보기</span>')+'<span class="sp"></span><button class="btn sm"'+c.A('askt:공정 변경')+'>공정 변경 알리기</button><button class="btn pri sm"'+c.A('ask')+'>문의하기</button></div>'+
   '<div class="grid g-21"><section class="card flush"><h2 class="h2 fh">제품별 MI 준비 현황</h2>'+products(c)+'</section><section class="card flush"><h2 class="h2 fh">내 요청 진행</h2>'+requests(c)+'</section></div>'+
   '<section class="card flush"><h2 class="h2 fh">MI가 기다리는 것<span class="sp"></span>'+(deleted?button(c,'undo','삭제 되돌리기'):'')+(phase==='ready'&&!draft?button(c,'new','항목 추가'):'')+'</h2>'+waiting(c)+'</section>';
 }
 function begin(c,row,key,initial){
  if(draft){c.toast('편집 중인 행을 먼저 저장하거나 취소해 주세요');return;}
  draft={base:row,values:row?{...row}:(initial||{id:Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('')}),conflict:false};
  c.render(true);
  const scope=document.querySelector('#mi');
  const field=scope.querySelector('[data-rq-field="'+key+'"]');
  if(field)field.focus();
  if(scope.dataset.rqBound)return;
  scope.dataset.rqBound='1';
  scope.addEventListener('input',e=>{
   if(draft&&e.target.dataset.rqField)draft.values[e.target.dataset.rqField]=e.target.value;
  });
  scope.addEventListener('keydown',e=>{
   if(!draft||!e.target.dataset.rqField||e.isComposing||e.keyCode===229)return;
   if(e.key==='Enter'||e.key==='Escape'){
    e.preventDefault();e.stopPropagation();action(c,e.key==='Enter'?'save':'cancel');
   }
  });
 }
 async function action(c,value){
  if(busy)return;
  const [op,id,key]=value.split(':'),row=rows.find(r=>r.id===id);
  if(op==='reload')return load(c);
  if(op==='date')return begin(c,row,'date',{id,kind:'date'});
  if(op==='new'||op==='edit')return begin(c,row,key||'product');
  if(op==='cancel'){draft=null;c.render(true);return;}
  if(phase!=='ready')return;
  if(op==='save'&&(!draft||draft.conflict))return;
  if(op==='save'&&draft.values.kind!=='date'&&!(draft.values.title||'').trim()){c.toast('기다리는 내용을 입력해 주세요');return;}
  if((op==='delete'&&(!row||draft))||(op==='undo'&&(!deleted||draft)))return;
  busy=true;
  try{
   if(op==='delete'){rows=await c.save([],[id]);deleted=row;}
   if(op==='undo'){rows=await c.save([deleted]);deleted=null;}
   if(op==='save'){
    const item={...draft.values};
    if(item.kind==='date'&&!item.date)rows=await c.save([],[item.id]);
    else {if(item.title)item.title=item.title.trim();rows=await c.save([item]);}
    draft=null;}
  }catch(error){
   try{
    rows=await c.load();
    if(draft){
     const current=rows.find(r=>r.id===draft.values.id);
     draft.conflict=JSON.stringify(current)!==JSON.stringify(draft.base);
    }
   }catch(loadError){phase='error';}
  }finally{busy=false;c.render(true);}
 }
 MI_MODULES.register({id:'requester',label:'요청자 화면',icon:'req',lenses:['req'],render,action});
})();
