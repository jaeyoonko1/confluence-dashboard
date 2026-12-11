/* 평가 이력 · 평가 한 건을 하나의 병합 단위로 저장한다. */
(function(){
 'use strict';
 const stages=['준비','측정 1차','측정 2차','분석','결론','보고'];
 const states=['계획','진행','결론','종료'], results=['진행 중','채택','기각','보류','중단'];
 const columns={title:'평가 건',status:'상태',equipment:'설비',stage:'도달 단계',result:'결과'};
 const details={purpose:'목적',hypothesis:'가설',vendor:'설비사',sample:'샘플',owner:'담당',conclusion:'결론 · 중단 이유',resume:'이어서 하려면'};
 let rows=[], phase='initial', busy=false, draft=null, original=null, trash=false, detail='', tab='이력', focus='';
 let conflict='';
 function redraw(c){if(document.querySelector('#mi [data-eval-page]'))c.render(true);}
 function button(c,action,label,style='btn sm'){
  return '<button type="button" class="'+style+'"'+c.A(c.action(action))+'>'+c.esc(label)+'</button>';
 }
 function control(c,key,label,options){
  const attrs=' data-eval-field="'+key+'" aria-label="'+label+'" class="grid-input" style="width:100%;min-width:4em"';
  if(key==='conclusion')return '<textarea rows="2"'+attrs+'>'+c.esc(draft[key])+'</textarea>'+MI_WRITING.tpl('evaluation');
  if(options)return '<select'+attrs+'>'+options.map(v=>'<option'+(v===draft[key]?' selected':'')+'>'+c.esc(v)+'</option>').join('')+'</select>';
  return '<input'+(key==='owner'?' list="mi-names-MI"':'')+attrs+' value="'+c.esc(draft[key])+'">';
 }
 function drawStage(c,r){
  const at=stages.indexOf(r.stage);
  return '<div class="seg5 s6" aria-hidden="true">'+stages.map((_,i)=>'<i class="'+(i===at&&r.result==='중단'?'stop':i<=at?'on':'')+'"></i>').join('')+'</div>'+c.esc(r.stage);
 }
 function summary(c,r){
  const cells=Object.keys(columns).map(k=>{
   const value=k==='stage'?drawStage(c,r):k==='result'?'<span class="chip">'+c.esc(r.result)+'</span>':c.esc(r[k]||'—');
   return '<td><button type="button" aria-label="'+columns[k]+' 편집"'+c.A(c.action('edit:'+r.id+':'+k))+'>'+value+'</button>'+
    (k==='stage'&&r.result==='중단'?'<div class="t3">'+c.esc(r.conclusion)+'</div>':'')+'</td>';
  }).join('');
  const days=Math.floor((Date.now()-Date.parse(r.updated))/86400000);
  return '<tr>'+cells+'<td>'+button(c,'detail:'+r.id,'상세')+' '+button(c,'remove:'+r.id,'삭제')+
   (r.status!=='종료'&&days>=14?'<div class="t3">'+days+'일 활동 없음</div>':'')+'</td></tr>';
 }
 function editor(c){
  const opts={stage:stages,status:states,result:results};
  return '<tr>'+Object.entries(columns).map(([k,label])=>'<td>'+control(c,k,label,opts[k])+'</td>').join('')+
   '<td>'+(conflict==='deleted'?'':button(c,'save',conflict?'확인 후 저장':'저장','btn pri sm'))+' '+button(c,'cancel','취소')+'</td></tr>'+
   '<tr><td colspan="6">'+(conflict?'<p role="alert">'+c.esc(conflict==='deleted'?'다른 사용자가 삭제했습니다. 필요한 내용을 복사한 뒤 취소해 주세요.':conflict)+'</p>':'')+'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px">'+
   Object.entries(details).map(([k,label])=>'<label>'+label+control(c,k,label)+'</label>').join('')+
   '</div><label>진행판 · 한 줄에 설비, Lot·웨이퍼, 진행 내용을 탭으로 구분'+
   '<textarea class="grid-input" data-eval-field="board" aria-label="진행판" rows="2" style="display:block;width:100%">'+c.esc(draft.board)+'</textarea></label></td></tr>';
 }
 function panel(c,r){
  const history=r.history.slice().reverse().map(h=>'<tr>'+[new Date(h.time).toLocaleString('ko-KR'),h.stage,h.status,h.result,h.conclusion,h.resume].map(v=>'<td>'+c.esc(v||'—')+'</td>').join('')+'</tr>');
  const board=r.board.split(/\r?\n/).filter(Boolean).map(line=>'<tr>'+line.split('\t').map(v=>'<td>'+c.esc(v)+'</td>').join('')+'</tr>');
  const isLog=tab==='이력', entries=isLog?history:board, labels=isLog?['기록 시각','도달 단계','상태','결과','결론 · 중단 이유','이어서 하려면']:['설비','Lot·웨이퍼','진행 내용'];
  return '<tr><td colspan="6"><strong>'+c.esc(r.title)+'</strong> '+button(c,'tab:이력','이력')+' '+button(c,'tab:진행판','진행판')+' '+button(c,'edit:'+r.id+':purpose','상세 편집')+
   '<dl class="fl">'+Object.entries(details).map(([k,label])=>'<dt>'+label+'</dt><dd>'+c.esc(r[k]||'—')+'</dd>').join('')+'</dl>'+
   '<table class="tbl" aria-label="'+tab+'"><thead><tr>'+labels.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+entries.join('')+'</tbody></table>'+
   (entries.length?'':'기록이 없습니다.')+'</td></tr>';
 }
 async function load(c){
  phase='loading';
  try{rows=await c.load();phase='ready';}catch{phase='error';}
  redraw(c);
 }
 function bind(c){
  const page=document.querySelector('#mi [data-eval-page]');
  if(!page||!draft)return;
  for(const el of page.querySelectorAll('[data-eval-field]')){
   el.disabled=busy;
   el.oninput=el.onchange=()=>{draft[el.dataset.evalField]=el.value;};
   el.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'||(e.key==='Enter'&&(el.tagName==='INPUT'||el.dataset.evalField==='conclusion'&&!e.shiftKey))){
     e.preventDefault();e.stopPropagation();action(c,e.key==='Escape'?'cancel':'save');
    }
   };
   if(el.dataset.evalField===focus){el.focus();focus='';}
  }
 }
 function render(c){
  if(phase==='initial')load(c);
  const visible=rows.filter(r=>!!r.deleted===trash);
  let body='';
  if(phase==='ready'){
   if(draft&&!original)body+=editor(c);
   for(const r of visible){
    if(trash){body+='<tr><td colspan="5">'+c.esc(r.title)+'</td><td>'+button(c,'restore:'+r.id,'복원')+'</td></tr>';continue;}
    body+=draft&&draft.id===r.id?editor(c):summary(c,r);
    if(detail===r.id&&!draft)body+=panel(c,r);
   }
   if(!body)body='<tr><td colspan="6">'+(trash?'삭제된 평가가 없습니다.':'등록된 평가가 없습니다.')+'</td></tr>';
  }else body='<tr><td colspan="6">'+(phase==='error'?button(c,'reload','다시 불러오기'):'불러오는 중…')+'</td></tr>';
  queueMicrotask(()=>bind(c));
  return '<section data-eval-page><div class="hd"><div><h1>평가 이력</h1><p>'+(c.plain?'':'미리보기 · ')+(trash?'삭제된 평가':'평가')+' '+visible.length+'건</p></div><div class="acts">'+
   (phase==='ready'&&!draft?button(c,'trash',trash?'평가 목록':'삭제함')+(trash?'':button(c,'new','새 평가','btn pri')):'')+'</div></div>'+
   '<div class="card" style="overflow-x:auto"><table class="tbl"><thead><tr>'+Object.values(columns).concat('관리').map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div></section>';
 }
 async function action(c,value){
  if(busy)return;
  const [op,id,key]=value.split(':'), row=rows.find(r=>r.id===id);
  if(op==='reload'){await load(c);return;}
  if(op==='cancel'){conflict='';draft=null;original=null;await load(c);return;}
  if(draft&&op!=='save'){c.toast('편집 중인 평가를 저장하거나 취소해 주세요');return;}
  if(op==='new'||op==='edit'){
   if(op==='new')trash=false;
   original=row||null;
   draft=row?{...row}:{id:'E-'+Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),title:'',equipment:'',status:states[0],stage:stages[0],result:results[0],board:'',history:[]};
   for(const k of Object.keys(details))draft[k]=draft[k]||'';
   focus=key||'title';
  }else if(op==='detail'){detail=detail===id?'':id;tab='이력';}
  else if(op==='tab')tab=id;
  else if(op==='trash'){trash=!trash;detail='';}
  else if(['save','remove','restore'].includes(op)){
   let item;
   if(op==='save'){
    if(!draft||conflict==='deleted')return;
    item={...draft};
    for(const k of Object.keys({...columns,...details}))item[k]=item[k].trim();
    if(!item.title){c.toast('평가 건 이름을 입력해 주세요');return;}
    if((item.status==='종료')!==(item.result!=='진행 중')){c.toast('종료 상태와 최종 결과를 함께 선택해 주세요');return;}
    if(item.status==='종료'&&(!item.conclusion||!item.resume)){c.toast('종료하려면 결론과 이어서 할 일을 입력해 주세요');return;}
    if(item.board.split(/\r?\n/).filter(Boolean).some(line=>line.split('\t').length!==3)){c.toast('진행판 각 줄에 탭으로 구분한 세 값을 입력해 주세요');return;}
   }else item={...row,deleted:op==='remove'};
   item.updated=new Date().toISOString();
   item.history=item.history.concat({time:item.updated,stage:item.stage,status:op==='remove'?'삭제':op==='restore'?'복원':item.status,result:item.result,conclusion:item.conclusion,resume:item.resume});
   busy=true;
   bind(c);
   try{rows=await c.save([item]);draft=null;original=null;conflict='';}
   catch(error){
    // 저장소가 오류를 알린다. 초안은 화면에 남겨 복사하거나 다시 시도할 수 있다.
    if(!draft)await load(c);
    else if(original&&error.message.includes('항목이 변경')){
     try{
      const latest=(await c.load()).find(r=>r.id===original.id);
      if(!latest||latest.deleted)conflict='deleted';
      else{
       const pending={...latest}, overlaps=[];
       for(const [k,label] of Object.entries({...columns,...details,board:'진행판'})){
        if(draft[k]===original[k])continue;
        pending[k]=draft[k];
        if(latest[k]!==original[k]&&latest[k]!==draft[k])overlaps.push(label+' = '+(latest[k]||'빈 값'));
       }
       draft=pending;original=latest;
       conflict=overlaps.length?'동시에 편집된 칸의 현재 값: '+overlaps.join(' / ')+'. 입력값을 확인해 주세요.':'다른 사용자의 변경을 반영했습니다. 입력값을 확인해 주세요.';
      }
     }catch{/* 저장소가 읽기 오류를 표시한다. 기존 초안은 유지한다. */}
    }
   }finally{busy=false;}
  }
  redraw(c);
 }
 MI_MODULES.register({id:'evals',label:'평가 이력',icon:'evl',render,action});
})();

