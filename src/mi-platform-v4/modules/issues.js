/* 스텝의 영속 키로 이슈를 연결하고 기한은 Lot 원본 날짜에서 계산한다. */
var MI_ISSUES=(function(){
 'use strict';
 const phases=['봉쇄','원인 확인','영구 조치','효과 확인'];
 const states=['열림','조치 중','모니터링','종결'];
 const kinds=['레시피','설비','공정 이상','데이터'];
 const levels=['S1','S2','S3'];
 let rows=null, loading=false, failed=false, busy=false, undo=null;
 const filters={};
 function due(lot){
  if(!/^\d{4}-\d\d-\d\d$/.test(lot))return '';
  const d=new Date(lot+'T00:00:00Z');
  if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==lot)return '';
  for(let left=2;left;){d.setUTCDate(d.getUTCDate()-1);if(d.getUTCDay()%6)left--;}
  return d.toISOString().slice(0,10);
 }
 function stepKey(x){return x.uid||x.key;}
 function catalog(c){
  const steps=new Map();
  for(const p of c.products())for(const x of c.pts(p.id)){
   const label=[p.name||p.id,p.source,x.code,x.name,x.m].filter(Boolean).join(' · ');
   steps.set(stepKey(x),{label:label,p:p.id,mod:x.mod});
  }
  return steps;
 }
 async function load(c){
  loading=true;failed=false;
  try{rows=await c.load();}catch(e){failed=true;}finally{loading=false;c.render(true);}
 }
 function btn(c,value,label){return '<button class="btn sm"'+c.A(c.action(value))+'>'+c.esc(label)+'</button>';}
 function options(c,list,current){return list.map(v=>'<option'+(v===current?' selected':'')+'>'+c.esc(v)+'</option>').join('');}
 function band(c,group){
  const week=604800000,now=new Date(),monday=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()-(now.getDay()+6)%7);
  const bins=Array.from({length:26},()=>[]);
  for(const r of group){const slot=25+Math.floor((Date.parse(r.created.slice(0,10))-monday)/week);if(bins[slot])bins[slot].push(r);}
  return '<span aria-label="최근 26주 이슈" class="mono">'+bins.map(b=>'<span style="color:var(--'+(b.length?['blue','orange','purple','green'][kinds.indexOf(b[0].kind)]:'sep')+')" title="'+c.esc(b.map(r=>r.kind+' · '+r.title).join(', ')||'0건')+'">·</span>').join('')+'</span>';
 }
 function render(c,arg){
  if(!rows){if(!loading&&!failed)load(c);return failed?btn(c,'reload','다시 불러오기'):'이슈 불러오는 중…';}
  const steps=catalog(c), groups=new Map();
  for(const r of rows){
   if(['kind','severity','state'].some(k=>filters[k]&&filters[k]!==r[k]))continue;
   for(const key of r.links.length?r.links:['']){
    const s=steps.get(key)||{};
    if((arg&&key!==arg)||(filters.product&&s.p!==filters.product)||(filters.module&&s.mod!==filters.module))continue;
    if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);
   }
  }
  const selects=[['product','제품',c.products().map(p=>p.id)],['module','모듈',Array.from(new Set(Array.from(steps.values(),s=>s.mod)))],['kind','분류',kinds],['severity','심각도',levels],['state','상태',states]];
  let html='<div class="hd"><h1>이슈</h1><div class="acts">'+(undo?btn(c,'undo','되돌리기'):'')+btn(c,'new','＋ 이슈 추가')+'</div></div>';
  if(arg)html+='<p>'+c.esc(steps.get(arg)?.label||'연결된 스텝')+' '+btn(c,'all','전체 이슈')+'</p>';
  html+='<div class="card"><div class="row-f">'+selects.map(([key,label,list])=>'<label>'+label+' <select data-issue-filter="'+key+'"><option value="">전체</option>'+options(c,list,filters[key])+'</select></label>').join(' ')+'</div></div>';
  for(const [key,group] of groups){
   html+='<section class="card flush"><div class="h2 fh">'+c.esc(steps.get(key)?.label||(key?'삭제된 스텝':'미연결'))+' '+band(c,group)+'</div><table class="tbl"><thead><tr><th>증상</th><th>심각도</th><th>조치 단계</th><th>상태</th><th>연결</th></tr></thead><tbody>';
   for(const r of group)html+='<tr>'+[['title',r.title],['severity',r.severity],['phase',phases[r.phase]],['state',r.state],['links',r.links.length+'개 스텝']].map(([f,v])=>'<td><button class="grid-cell"'+c.A(c.action('edit:'+r.id+':'+f))+'>'+c.esc(v)+'</button></td>').join('')+'</tr>';
   html+='</tbody></table></section>';
  }
  return html+(groups.size?'':'<p class="t3">표시할 이슈가 없습니다.</p>');
 }
 function editor(c,r,isNew,focus){
  const steps=catalog(c), fields=[['title','증상'],['owner','담당'],['kind','분류',kinds],['severity','심각도',levels],['phase','조치 단계',phases],['state','상태',states],['temp','임시 조치'],['cause','근본 원인'],['fix','영구 조치'],['prevent','재발 방지'],['evidence','단계 완료 근거 (문서·버전)']];
  let html='<div class="m-h"><h2>'+ (isNew?'이슈 추가':'이슈 편집')+'</h2></div><div class="m-b"><dl class="fl">';
  for(const [key,label,list] of fields){
   const value=key==='phase'?phases[r.phase]:r[key]||'';
   const attrs=(key==='owner'?' list="mi-names-MI"':'')+' name="'+key+'" aria-label="'+label+'"'+(key===focus?' autofocus':'');
   html+='<dt>'+label+'</dt><dd>'+(list?'<select'+attrs+'>'+options(c,list,value)+'</select>':'<input class="in"'+attrs+' value="'+c.esc(value)+'">')+'</dd>';
  }
  for(const key of r.links)if(!steps.has(key))steps.set(key,{label:'삭제된 스텝 · '+key});
  html+='<dt>영향 받는 스텝</dt><dd style="max-height:9em;overflow:auto">'+Array.from(steps,([key,s])=>'<label style="display:block"><input type="checkbox" name="links" value="'+c.esc(key)+'"'+(r.links.includes(key)?' checked':'')+'> '+c.esc(s.label)+'</label>').join('')+'</dd></dl>';
  html+=(r.history||[]).map(h=>'<p class="t3">'+c.esc(phases[h.phase]+' · '+h.evidence)+'</p>').join('')+'<p role="alert"></p></div>';
  c.openModal(html+'<div class="m-f">'+(isNew?'':'<button class="btn" data-issue-delete>삭제</button>')+'<span class="sp"></span><button class="btn"'+c.A('closemodal')+'>취소</button><button class="btn pri" data-issue-save>저장</button></div>',m=>{
   const msg=m.querySelector('[role="alert"]');
   async function submit(remove){
    if(busy)return;
    const next={...r};
    for(const [key] of fields)next[key]=m.querySelector('[name="'+key+'"]').value.trim();
    next.links=Array.from(m.querySelectorAll('[name="links"]:checked'),e=>e.value);
    next.phase=phases.indexOf(next.phase);
    const evidence=next.evidence;delete next.evidence;
    if(!remove){
     if(!next.title){msg.textContent='증상을 입력해 주세요.';return;}
     if(next.phase>r.phase+1||next.phase>r.phase&&!evidence){msg.textContent='완료 근거를 입력하고 한 단계씩 진행해 주세요.';return;}
     if(next.state==='종결'&&(next.phase!==3||!next.cause||!next.fix||(!evidence&&r.state!=='종결'))){msg.textContent='효과 확인 단계에서 근본 원인, 영구 조치와 확인 근거를 입력해 주세요.';return;}
     if(evidence)next.history=(r.history||[]).concat({phase:r.phase,evidence:evidence,at:new Date().toISOString()});
    }
    busy=true;
    try{
     rows=await c.save(remove?[]:[next],remove?[r.id]:[]);
     undo={before:isNew?null:r,after:remove?null:next,id:r.id};
     c.closeModal();c.render(true);
    }catch(e){
     msg.textContent=e.message;
     if(e.message.includes('변경됐어요')){
      try{rows=await c.load();}catch(err){msg.textContent+= ' '+err.message;}
      m.querySelector('[data-issue-save]').disabled=true;
      const del=m.querySelector('[data-issue-delete]');if(del)del.disabled=true;
      msg.textContent+=' 입력 내용을 복사한 뒤 취소하고 최신 이슈를 열어 주세요.';c.render(true);
     }
    }finally{busy=false;}
   }
   m.querySelector('[data-issue-save]').onclick=()=>submit(false);
   if(!isNew)m.querySelector('[data-issue-delete]').onclick=()=>submit(true);
   m.addEventListener('keydown',imeGuard,true);
  });
 }
 function imeGuard(e){if(e.isComposing||e.keyCode===229)e.stopPropagation();}
 let context;
 async function action(c,value,node){
  const [verb,id,field]=value.split(':');
  if(verb==='reload')return load(c);
  if(verb==='all'){for(const key of Object.keys(filters))delete filters[key];return c.go(c.route);}
  if(verb==='new'){
   const step=node.closest('[data-issue-step]')?.dataset.issueStep;
   return editor(c,{id:crypto.randomUUID(),title:'',state:states[0],phase:0,severity:'S2',kind:kinds[0],links:step?[step]:[],created:new Date().toISOString()},true,'title');
  }
  if(verb==='edit'&&field==='title'&&node){
   const r=rows.find(item=>item.id===id),cell=node.closest('td');
   const input=document.createElement('input'),save=document.createElement('button');
   input.className='in';input.value=r.title;input.setAttribute('aria-label','증상 바로 편집');
   save.className='btn sm';save.textContent='저장';
   save.onclick=async()=>{
    const title=input.value.trim();
    if(!title)return c.toast('증상을 입력해 주세요.');
    if(busy)return;
    busy=true;
    try{
     const next={...r,title:title};
     rows=await c.save([next]);undo={before:r,after:next,id:id};c.render(true);
    }catch(e){
     if(e.message.includes('변경됐어요')){
      try{rows=await c.load();}catch(err){c.toast(err.message);}
      save.disabled=true;input.readOnly=true;c.toast('입력 내용을 복사하고 Esc로 최신 이슈를 확인해 주세요.');
     }
    }finally{busy=false;}
   };
   input.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Enter'){e.preventDefault();save.click();}
    if(e.key==='Escape'){e.preventDefault();c.render(true);}
   };
   cell.replaceChildren(input,save);input.focus();return;
  }
  if(verb==='edit')return editor(c,rows.find(r=>r.id===id),false,field);
  if(verb==='undo'&&undo&&!busy){
   const u=undo;busy=true;
   try{
    if(JSON.stringify(rows.find(r=>r.id===u.id)||null)!==JSON.stringify(u.after))return c.toast('변경된 이슈는 되돌릴 수 없습니다.');
    rows=await c.save(u.before?[u.before]:[],u.before?[]:[u.id]);undo=null;c.render(true);
   }catch(e){try{rows=await c.load();c.render(true);}catch(err){c.toast(err.message);}}finally{busy=false;}
  }
 }
 MI_MODULES.register({id:'issues',label:'이슈 관리',icon:'iss',render(c,arg){context=c;return '<div data-issue-step="'+c.esc(arg||'')+'">'+render(c,arg)+'</div>';},action:action});
 document.addEventListener('change',e=>{const select=e.target.closest('[data-issue-filter]');if(select&&context){filters[select.dataset.issueFilter]=select.value;context.render(true);}});
 return {due:due,stepKey:stepKey};
})();
