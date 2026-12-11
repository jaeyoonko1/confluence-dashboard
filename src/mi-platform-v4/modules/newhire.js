const MI_NEWHIRE=(()=>{
 let c,library,readTerms,anchor,hideTimer,showTimer,ticket=0;
 const seenUse=new Set();
 const weeks=[
  ['공정 한 바퀴 · 계측 첫걸음 1~3단원 · 버디와 설비 투어','용어 30개 읽기 · 질문 5개','mod-learn'],
  ['담당 제품 스텝 카드 10개 · 선배 셋업 2건 참관','스텝 설명 1개를 내 말로 요약','product'],
  ['부 담당으로 셋업 1건을 검증까지 진행','해당 셋업 체크리스트 완료','product'],
  ['버디 검토로 요청 3건 회신 · 지식 카드 1개 작성','스킬 수준 1 → 2 확인','requests']
 ];
 const examples=[
  ['검사할 특징을 정한다','대상 위치를 표시한다','측정 결과의 판정 기준을 기록한다'],
  ['시편 식별자를 확인한다','입고 위치를 기록한다','검사 가능한 상태인지 확인한다'],
  ['조건을 레시피에 기록한다','기준 시편으로 실행한다','저장한 버전을 확인한다'],
  ['반복 측정 결과를 비교한다','기준 시편의 판정을 확인한다','검증 결과를 기록한다'],
  ['공정과 레시피의 연결을 확인한다','호출된 버전을 대조한다','시험 실행 결과를 기록한다'],
  ['Lot별 결과를 확인한다','열린 이슈를 확인한다','연속 무이슈 Lot 기록을 대조한다']
 ];
 const attr=(k,v)=>' '+k+'="'+c.esc(String(v??''))+'"';
 const ui=(cmd,text)=>'<button type="button" class="btn sm"'+c.A('nh:'+cmd)+'>'+c.esc(text)+'</button>';
 const libraryButton=text=>ui('library',text);
 const flags=name=>c.prefs.get('nh.'+(c.plain?'plain.':'demo.')+name,[]);
 function writeFlags(name,list){c.prefs.set('nh.'+(c.plain?'plain.':'demo.')+name,list);}
 function toggle(name,key,on){
  const set=new Set(flags(name));if(on)set.add(key);else set.delete(key);
  writeFlags(name,[...set]);
 }
 function term(name,label=name,focus=true){
  const key=MI_CONTENT.key(name);
  if(!readTerms)readTerms=new Set(flags('read'));
  return '<span class="term'+(readTerms.has(key)?' nh-read':'')+'"'+attr('data-t',name)+(focus?' tabindex="0"':'')+'>'+c.esc(label)+'</span>';
 }
 function scope(method,step,ver,process){
  return attr('data-nh-method',method)+attr('data-nh-step',step)+attr('data-nh-ver',ver)+attr('data-nh-process',process);
 }
 function stage(i){return attr('data-nh-stage',i)+attr('aria-label',MI_DATA.STAGES[i]+' 끝 조건');}
 function hide(){
  ++ticket;clearTimeout(hideTimer);clearTimeout(showTimer);
  if(anchor)anchor.removeAttribute('aria-describedby');anchor=null;
  c.tip.classList.remove('on');c.tip.replaceChildren();
 }
 function place(node,html){
  c.tip.innerHTML=html;c.tip.classList.add('on');node.setAttribute('aria-describedby',c.tip.id);
  const r=node.getBoundingClientRect(),host=c.host.getBoundingClientRect(),tip=c.tip.getBoundingClientRect();
  c.tip.style.left=Math.max(0,Math.min(r.left-host.left,host.width-tip.width-6))+'px';
  const below=r.bottom-host.top+4;
  c.tip.style.top=Math.max(0,below+tip.height<=host.height?below:r.top-host.top-tip.height-3)+'px';
 }
 async function showTerm(node,valid){
  const name=node.dataset.t,key=MI_CONTENT.key(name),repo=MI_CONTENT.open('term'),rows=await repo.list();
  const match=rows.find(r=>MI_CONTENT.key(r.title)===key);
  const row=match&&await repo.get(match.id);
  if(!valid())return;
  const demo=!c.plain&&Object.hasOwn(MI_DATA.glossary,name)&&MI_DATA.glossary[name];
  const body=row?.body||demo?.[1];
  if(!body){
   place(node,'<b>'+c.esc(name)+'</b><div class="t3">등록된 풀이가 없습니다.</div>'+ui('request','뜻 요청'));
   return;
  }
  place(node,'<b>'+c.esc(row?.title||demo[0])+'</b>'+c.esc(body)+'<div class="ex2">'+c.esc(row?.example||demo?.[2]||'')+'</div>'+
   (row?'<span class="t3">'+c.esc(MI_CONTENT.status(row))+'</span>':''));
  if(!readTerms)readTerms=new Set(flags('read'));
  if(!readTerms.has(key)){toggle('read',key,true);readTerms.add(key);}
  for(const el of c.host.querySelectorAll('[data-t]'))if(MI_CONTENT.key(el.dataset.t)===key)el.classList.add('nh-read');
  if(row&&!seenUse.has(row.id)){
   seenUse.add(row.id);
   MI_CONTENT.use('term',row.id).catch(error=>{seenUse.delete(row.id);c.toast('용어 사용 기록 · '+error.message);});
  }
 }
 function context(node){
  const parent=node.closest('[data-nh-method]');
  return {method:parent.dataset.nhMethod||'공통',step:parent.dataset.nhStep,ver:parent.dataset.nhVer,
   process:parent.dataset.nhProcess,i:Number(node.dataset.nhStage)};
 }
 async function exits({method,step}){
  const repo=MI_CONTENT.open('exit');
  const [base,own]=await Promise.all([repo.get('method/'+MI_CONTENT.key(method)),step?repo.get('step/'+step):null]);
  return {base,own,repo};
 }
 async function advanced(method,step,previous,selector){
  if(c.prefs.get('reduceGuidance',false))return;
  const button=c.host.querySelector(selector);
  if(!button)return;
  try{
   const {base,own}=await exits({method,step});
   if(!button.isConnected||button.nextElementSibling?.hasAttribute('data-nh-prompt')||
      own?.stages?.[previous]?.length||base?.stages?.[previous]?.length)return;
   const prompt=document.createElement('button');
   prompt.className='btn ghost sm landing-guide';prompt.type='button';prompt.textContent='끝 조건 남기기';prompt.dataset.nhPrompt='';
   prompt.onclick=()=>library.editor('exit',base,{id:'method/'+MI_CONTENT.key(method),title:method});
   button.after(prompt);
  }catch(error){console.warn('선택 안내용 끝 조건 조회 실패',error);}
 }
 function checkId(x,line){return JSON.stringify([x.step,x.i,line]);}
 async function showStage(node,valid,selected){
  const x=context(node),{own,base}=await exits(x);
  if(!valid())return;
  if(selected!==undefined)x.i=selected;
  const source=own?.stages?.[x.i]?.length?own:base,lines=source?.stages?.[x.i];
  const checked=new Set(flags('exit'));
  const detail=(lines||examples[x.i]).map(line=>'<label class="nh-line">'+
   (x.step?'<input type="checkbox"'+attr('data-nh-check',checkId(x,line))+(checked.has(checkId(x,line))?' checked':'')+'>':'')+c.esc(line)+'</label>').join('');
  const changed=source===own&&own&&((own.ver&&own.ver!==x.ver)||(own.process&&own.process!==x.process));
  const state=source&&(changed?'재확인 필요':MI_CONTENT.status(source));
  const choose='<select aria-label="끝 조건 단계" data-nh-choose>'+MI_DATA.STAGES.map((s,i)=>'<option value="'+i+'"'+(i===x.i?' selected':'')+'>'+s+'</option>').join('')+'</select>';
  place(node,'<b>'+c.esc(x.method)+' · '+choose+'</b><div class="t3">'+(lines?'끝 조건 · '+c.esc(state):'작성 예시')+'</div>'+detail+
   (x.i===5?'<div class="row-f">무이슈 Lot '+Math.min(3,own?.lots?.length||0)+'/3 '+(x.step?ui('lots','Lot 기록'):'')+'</div>':'')+
   '<div class="row-f">'+ui('method',lines?'방식 조건 편집':'끝 조건 남기기')+(x.step?ui('override','이 스텝 조건'):'')+'</div>');
 }
 async function show(node){
  if(!node?.isConnected)return;
  hide();anchor=node;const seq=ticket,valid=()=>seq===ticket&&node.isConnected;
  try{
   if(node.hasAttribute('data-nh-stage'))await showStage(node,valid);else await showTerm(node,valid);
  }catch(error){if(valid())place(node,c.esc(error.message)+' '+ui('retry','다시 읽기'));}
 }
 function bind(context){
  c=context;MI_CONTENT.init(c);library=miContentLibrary(c);
  c.tip.id='mi-content-tip';
  const selector='[data-t],[data-nh-stage]';
  function enter(e){
   if(c.tip.contains(e.target)){clearTimeout(hideTimer);return;}
   const node=e.target.closest(selector);if(!node)return;
   clearTimeout(hideTimer);
   if(node===anchor)return;
   clearTimeout(showTimer);showTimer=setTimeout(()=>show(node),e.type==='focusin'?0:120);
  }
  function leave(e){
   if(!e.target.closest(selector)&&!c.tip.contains(e.target))return;
   if(c.tip.contains(e.relatedTarget)||anchor?.contains(e.relatedTarget))return;
   clearTimeout(showTimer);clearTimeout(hideTimer);hideTimer=setTimeout(hide,230);
  }
  c.host.addEventListener('mouseover',enter);c.host.addEventListener('mouseout',leave);
  c.host.addEventListener('focusin',enter);c.host.addEventListener('focusout',leave);
  c.host.addEventListener('click',e=>{
   const node=e.target.closest(selector);
   if(node&&!e.target.closest('button,[data-a],a'))show(node);
   else if(!c.tip.contains(e.target))hide();
  });
  c.tip.addEventListener('change',e=>{
   if(e.target.hasAttribute('data-nh-check'))toggle('exit',e.target.dataset.nhCheck,e.target.checked);
   if(e.target.hasAttribute('data-nh-choose')&&anchor){
    const seq=++ticket,node=anchor;
    showStage(node,()=>seq===ticket&&node.isConnected,Number(e.target.value)).catch(error=>c.toast(error.message));
   }
  });
  window.addEventListener('hashchange',hide);
 }
 function checklist(){
  const done=new Set(flags('weeks'));
  return '<section class="card"><div class="h2">첫 30일 체크리스트<span class="sp"></span>'+weeks.filter((_,i)=>done.has(String(i))).length+'/4</div>'+
   weeks.map(([task,end,path],i)=>'<div class="row-f"><button class="btn sm" aria-pressed="'+done.has(String(i))+'"'+c.A('nh:week/'+i)+'>'+ (done.has(String(i))?'☑':'☐')+' '+(i+1)+'주</button><div class="mn">'+task+'<div class="t3">'+end+'</div></div>'+
   '<button class="btn ghost sm"'+c.A('go:'+(path==='product'?(c.products()[0]?'product/'+c.products()[0].id:'overview'):path))+' aria-label="'+(i+1)+'주 바로가기">열기</button></div>').join('')+'</section>';
 }
 async function fillList(panel,refresh=false){
  try{
   const [terms,tpls]=await Promise.all(['term','tpl'].map(t=>MI_CONTENT.open(t).list(refresh)));
   if(!panel.isConnected)return;
   const top=terms.filter(r=>r.requested>0).sort((a,b)=>b.requested-a.requested||a.title.localeCompare(b.title)).slice(0,5);
   const cutoff=new Date();cutoff.setMonth(cutoff.getMonth()-6);
   const old=[...terms.map(row=>['term',row]),...tpls.map(row=>['tpl',row])].filter(([,r])=>!r.requested&&Date.parse(r.lastUsed||r.created)<cutoff);
   panel.innerHTML=top.map(r=>'<div class="row-f">'+ui('edit/term/'+r.id,r.title)+'<span class="t3">뜻 요청 '+Number(r.requested)+'</span></div>').join('')+
    old.map(([t,r])=>'<div class="row-f">'+ui('edit/'+t+'/'+r.id,r.title)+'<span class="t3">6개월간 사용 없음 · 지울까요?</span></div>').join('')||
    '<span class="t3">채울 항목이 없습니다.</span>';
  }catch(error){if(panel.isConnected)panel.textContent=error.message;}
 }
 function fillWidget(){
  requestAnimationFrame(()=>{const panel=c.host.querySelector('[data-nh-fill]');if(panel)fillList(panel);});
  return '<section class="card"><div class="h2">채울 것<span class="sp"></span>'+ui('fill','새로고침')+'</div><div data-nh-fill>불러오는 중…</div></section>';
 }
 async function action(cmd,node){
  try{
   if(cmd.startsWith('meaning/')){
    const requested=await library.request(cmd.slice(8));
    c.toast(requested?'뜻 요청을 남겼습니다.':'공유 용어에 풀이가 있습니다.');return;
   }
   if(cmd==='library'){hide();return await library.library();}
   if(cmd==='fill')return await fillList(c.host.querySelector('[data-nh-fill]'),true);
   if(cmd.startsWith('week/')){const key=cmd.slice(5);toggle('weeks',key,!flags('weeks').includes(key));c.render(true);return;}
   if(cmd.startsWith('edit/')){
    const [,type,...parts]=cmd.split('/'),before=await MI_CONTENT.open(type).get(parts.join('/'));
    if(before)library.editor(type,before);return;
   }
   const target=anchor;if(!target)return;
   if(cmd==='retry')return await show(target);
   if(cmd==='request'){
    if(node)node.disabled=true;await library.request(target.dataset.t);hide();c.toast('뜻 요청을 남겼습니다.');return;
   }
   const x=context(target);hide();
   const {own,base,repo}=await exits(x);
   const seed={id:'step/'+x.step,title:x.method+' · '+x.step,ver:x.ver,process:x.process};
   if(cmd==='method'||cmd==='override'){
    const shared=cmd==='method',row=shared?base:own;
    library.editor('exit',row,shared?{id:'method/'+MI_CONTENT.key(x.method),title:x.method}:seed);
   }else if(cmd==='lots'){
    c.openModal('<div class="m-h"><h2>연속 무이슈 Lot 기록</h2></div><div class="m-b"><label>확인한 Lot 이름 (한 줄에 하나)<textarea class="in" rows="4">'+c.esc((own?.lots||[]).join('\n'))+'</textarea></label><div role="status"></div></div>'+
     '<div class="m-f"><button class="btn pri" data-save-lots>저장</button><button class="btn"'+c.A('closemodal')+'>닫기</button></div>',modal=>{
     const save=modal.querySelector('[data-save-lots]');save.onclick=async()=>{
      const lots=modal.querySelector('textarea').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
      if(new Set(lots).size!==lots.length){modal.querySelector('[role=status]').textContent='중복된 Lot 이름을 확인하세요.';return;}
      save.disabled=true;
      try{await repo.save([{before:own,after:{...(own||MI_CONTENT.draft(seed.id,seed.title,seed)),lots}}]);if(save.isConnected)c.closeModal();c.toast('Lot 기록을 저장했습니다.');}
      catch(error){if(save.isConnected){modal.querySelector('[role=status]').textContent=error.message;save.disabled=false;}}
     };
    });
   }
  }catch(error){if(node)node.disabled=false;c.toast(error.message);}
 }
 return {bind,term,scope,stage,action,checklist,fillWidget,libraryButton,advanced};
})();
