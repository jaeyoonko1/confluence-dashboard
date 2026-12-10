function miScreenSettings(app){
 const {S,LS,WG,LENS,plainLens,WDEF,modules,plain,root,esc,render,modal,openModal,closeModal,toast}=app;
 const schema=base=>MI_UI_SCHEMA.uiSchema(WG,modules.registry(),LENS,plainLens,plain,base);
 const defaults=base=>{
  const s=schema(base),extra=Object.keys(s.menu).filter(k=>k.startsWith('mod-'));
  const menu=plain?plainLens[base].menu:base==='req'?['td','req','know','learn']:
   [...(base==='lead'?['overview','today','notes']:base==='learn'?['learn','today','notes']:['today','overview','notes']),
    'products',...(base==='eval'?['struct','evl','ven','iss','req']:base==='setup'?['struct','iss','ven','req','evl']:['struct','req','iss','ven','evl']),
    'know','cases',...(base==='learn'?[]:['learn'])];
  const sidebar=menu.concat(extra),start=plain?menu[0]:menu.find(k=>s.menu[k].route===LENS[base].start.split('/')[0])||menu[0];
  return {name:LENS[base].n,base,sidebar,start,today:plain?plainLens[base].widgets.map((id,i)=>[id,i<2?'main':'side']):WDEF[base]};
 };
 let preview=null,restore=null,timer,dialog=0,team=[],proposals=[],editor=false,template,requestDraft='';
 const pref=(k,d)=>LS.get(k,null)??d;
 function current(){
  const base=S.lens,d=defaults(base);
  return {...d,v:3,name:pref('ui.name.'+base,d.name),theme:S.theme,density:S.density,accent:pref('accent','blue'),
   today:app.lay(),sidebar:menu()||d.sidebar,start:pref('start.'+base,d.start)};
 }
 const env={current,schema,defaults,lenses:LENS,plain,previewOnly:(id,base)=>modules.registry().some(([route,def])=>route===id&&def.widget?.plain===false&&(!def.lenses||def.lenses.includes(base)))};
 const check=raw=>MI_UI_SCHEMA.validate(raw,env);
 const q=id=>modal.querySelector('#ui-'+id);
 const button=(id,label,primary=false)=>'<button type="button" class="btn '+(primary?'pri':'sm')+'" data-ui="'+id+'">'+label+'</button>';
 function menu(){
  const saved=preview?.sidebar||LS.get('menu.'+S.lens,null);
  if(!Array.isArray(saved))return null;
  const available=schema(S.lens).menu;
  const visible=saved.filter(id=>Object.hasOwn(available,id));return visible.length?visible:null;
 }
 function start(){const id=preview?.start||LS.get('start.'+S.lens,null);if(!id)return null;
  return id==='products'?app.firstProduct():schema(S.lens).menu[id]?.route;}
 function paint(){root.toggleAttribute('data-reduce-guidance',pref('reduceGuidance',false));const color={violet:'purple',amber:'orange',teal:'teal'}[preview?.accent||LS.get('accent','blue')];
  for(const suffix of ['','-t'])if(color)root.style.setProperty('--blue'+suffix,'var(--'+color+suffix+')');else root.style.removeProperty('--blue'+suffix);}
 function cancel(){
  clearTimeout(timer);dialog++;
  if(restore){Object.assign(S,restore);restore=null;preview=null;render(true);}
 }
 function updateScreen(c){Object.assign(S,{lens:c.base,theme:c.theme,density:c.density,layout:{...S.layout,[c.base]:c.today}});}
 function fields(c){return {lens:c.base,theme:c.theme,density:c.density,accent:c.accent,['ui.name.'+c.base]:c.name,
  ['layout.'+c.base]:c.today,['menu.'+c.base]:c.sidebar,['start.'+c.base]:c.start};}
 function apply(c){
  cancel();const values=fields(c),prior={};
  for(const k of Object.keys(values))prior[k]=LS.get(k,null);
  LS.set('ui.hist',[{prior,screen:{base:S.lens,theme:S.theme,density:S.density}},...pref('ui.hist',[])].slice(0,5));
  for(const [k,v] of Object.entries(values))LS.set(k,v);
  updateScreen(c);closeModal();render(true);app.go(start()||'today');toast('내 화면에 적용했어요',undo);
 }
 function undo(){
  const [last,...rest]=pref('ui.hist',[]);if(!last)return;
  cancel();for(const [k,v] of Object.entries(last.prior))LS.set(k,v);
  // 기존 설정이 없었던 기기도 다음 시작에서 같은 테마와 렌즈로 돌아간다.
  for(const k of ['theme','density','lens'])LS.set(k,k==='lens'?last.screen.base:last.screen[k]);
  LS.set('ui.hist',rest);S.layout={};Object.assign(S,{lens:last.screen.base,theme:last.screen.theme,density:last.screen.density});
  closeModal();render(true);app.go(app.lensStart());toast('이전 화면으로 돌아왔어요');
 }
 function changes(c){
  const old=current(),lines=[];
  const labels={name:'이름',base:'렌즈',theme:'테마',density:'밀도',accent:'강조색',start:'시작 화면'};
  const names={dark:'다크',light:'라이트',compact:'촘촘',normal:'보통',cozy:'여유',blue:'파랑',violet:'보라',teal:'청록',amber:'주황'};
  function display(cfg,k){
   if(k==='name')return cfg.name;
   if(k==='base')return LENS[cfg.base].n;
   if(k==='start')return schema(cfg.base).menu[cfg.start]?.name||cfg.start;
   return names[cfg[k]]||cfg[k];
  }
  for(const k of Object.keys(labels))if(old[k]!==c[k])lines.push(labels[k]+' '+display(old,k)+' → '+display(c,k));
  const label=id=>schema(c.base).widgets[id]?.name||id;
  for(const [a,b,sign] of [[c,old,'+'],[old,c,'−']]){const diff=a.today.filter(x=>!b.today.some(y=>x[0]===y[0]));if(diff.length)lines.push('위젯 '+sign+diff.length+' ('+diff.map(x=>label(x[0])).join(', ')+')');}
  if(JSON.stringify(old.today)!==JSON.stringify(c.today))lines.push('위젯 배치·옵션 변경');
  if(JSON.stringify(old.sidebar)!==JSON.stringify(c.sidebar))lines.push('메뉴 순서 변경');
  return lines.join(' · ')||'현재 화면과 같아요';
 }
 function inspect(){
  const raw=q('json').value,r=check(raw),valid=raw.trim()&&r.value;
  q('result').textContent=raw.trim()?[...r.notes,...r.errors,...(valid?['바뀌는 것 · '+changes(r.value)]:[])].join('\n'):'';
  for(const id of ['apply','preview','propose'])modal.querySelector('[data-ui="'+id+'"]').disabled=!valid||(id==='propose'&&MI_STORE.s.mode!=='online');
  modal.querySelector('[data-ui="errors"]').hidden=!raw.trim()||!r.errors.length;
  return r;
 }
 const prompts=miScreenPrompts(schema,apply);
 async function refreshTeam(){if(MI_STORE.s.mode==='online')team=await miScreenTeam.list('mi.lenses');}
 function teamMenu(){return team.map((x,i)=>'<button class="po" data-a="ui:team-'+i+'"><b>'+esc(x.config?.name||'팀 렌즈')+'</b><span>팀 렌즈</span></button>').join('');}
 async function fillTeam(node){try{await refreshTeam();if(node.isConnected)node.innerHTML=teamMenu();}catch(e){if(node.isConnected)node.textContent='팀 렌즈 읽기 실패 · '+e.message;}}
 function open(){
  cancel();app.closePal();const session=dialog;template=prompts.fallback;proposals=[];editor=false;
  openModal(app.mh('내 화면 만들기','화면 설정')+'<div class="m-b"><label><input type="checkbox" id="ui-guidance"> 안내 줄이기</label><label>원하는 화면<textarea id="ui-request" class="ta" rows="2" autofocus></textarea></label>'+
   '<label>추가 지시 (200자)<input id="ui-note" class="ta" maxlength="200"></label><div class="row-f">'+button('prompt','프롬프트 복사')+'<small id="ui-version">기본 틀</small></div>'+
   '<label>JSON 붙여넣기<textarea id="ui-json" class="ta" rows="4" spellcheck="false"></textarea></label>'+
   '<div id="ui-result" role="status" style="white-space:pre-line"></div>'+button('errors','오류 문구 전체 복사')+'<div id="ui-team"></div></div>'+
   '<div class="m-f">'+(pref('ui.hist',[]).length?button('undo','이전 화면으로'):'')+button('propose','팀 렌즈로 제안')+button('preview','미리 보기')+button('apply','나만 적용',true)+'</div>');
  q('guidance').checked=pref('reduceGuidance',false);
  q('guidance').onchange=e=>{LS.set('reduceGuidance',e.target.checked);render(true);};
  q('request').value=requestDraft;q('request').oninput=()=>{requestDraft=q('request').value;};
  q('note').value=pref('ui.note','');q('note').oninput=()=>LS.set('ui.note',q('note').value);
  q('json').oninput=()=>{clearTimeout(timer);for(const b of modal.querySelectorAll('[data-ui="apply"],[data-ui="preview"],[data-ui="propose"]'))b.disabled=true;timer=setTimeout(inspect,300);};
  inspect();
  modal.querySelector('[data-ui="prompt"]').disabled=true;
  const ready=MI_STORE.s.mode==='checking'?app.connection:Promise.resolve();
  ready.then(()=>prompts.load()).then(t=>{if(session!==dialog||!q('version'))return;template=t;modal.querySelector('[data-ui="prompt"]').disabled=false;q('version').textContent=t.label;
   if(t.edit){const link=document.createElement('a');link.href=t.edit;link.target='_blank';link.rel='noopener';link.textContent='틀 편집';q('version').append(' · ',link);}});
  ready.then(async()=>{
   if(MI_STORE.s.mode!=='online'||session!==dialog||!q('team'))return;
   inspect();const [ok,rows]=await Promise.all([miScreenTeam.canEdit(),miScreenTeam.list('mi.lenses.prop'),refreshTeam()]);
   if(session!==dialog||!q('team'))return;editor=ok;proposals=rows;q('team').innerHTML=ok?rows.map((x,i)=>team.some(y=>y.id===x.id)?'':'<div>'+esc(x.config?.name)+' '+button('register-'+i,'팀 렌즈로 등록')+'</div>').join(''):'';
  }).catch(e=>{if(session===dialog&&q('team'))q('team').textContent='팀 렌즈 읽기 실패 · '+e.message;});
 }
 modal.addEventListener('click',async e=>{
  const b=e.target.closest('[data-ui]');if(!b||b.disabled)return;const id=b.dataset.ui,session=dialog;
  try{
   if(id==='undo')return undo();
   if(id==='prompt'){
    const p=prompts.make(template,current(),q('request').value,q('note').value);
    app.copy(p.text);if(p.warning)toast(p.warning);return;
   }
   if(id.startsWith('register-')&&editor){
    const row=proposals[Number(id.slice(9))],r=check(JSON.stringify(row.config));if(!r.value)throw Error(r.errors.join(' · '));
    b.disabled=true;await miScreenTeam.register({...row,config:r.value});await refreshTeam();if(session===dialog)open();return;
   }
   if(id==='back'){const raw=q('raw').value;open();q('json').value=raw;inspect();return;}
   if(id==='finish'){const raw=q('raw').value;cancel();const r=check(raw);if(r.value)apply(r.value);return;}
   const r=inspect();if(id==='errors'){app.copy(r.errors.join('\n'));return;}if(!r.value)return;
   if(id==='apply')apply(r.value);
   if(id==='preview'){
    const raw=q('json').value;
    dialog++;restore=Object.fromEntries(['lens','theme','density','layout','view','arg'].map(k=>[k,S[k]]));preview=r.value;updateScreen(preview);S.view='today';S.arg=null;render(true);
    openModal(app.mh('미리 보기','저장하기 전에 배치를 확인하세요')+'<input id="ui-raw" type="hidden"><div class="m-b"><b>'+esc(preview.name)+'</b><p>'+preview.sidebar.map(id=>esc(schema(preview.base).menu[id].name)).join(' → ')+'</p>'+['full','main','side'].map((col,i)=>{const names=preview.today.filter(row=>row[1]===col).map(row=>esc(schema(preview.base).widgets[row[0]].name));return names.length?'<div>'+['전체 폭','왼쪽','오른쪽'][i]+' · '+names.join(' · ')+'</div>':'';}).join('')+'</div><div class="m-f">'+button('back','수정으로 돌아가기')+button('finish','나만 적용',true)+'</div>');q('raw').value=raw;
   }
   if(id==='propose'){b.disabled=true;await miScreenTeam.propose(r.value);toast('팀 렌즈로 제안했어요');if(session===dialog)open();}
  }catch(err){b.disabled=false;toast('화면 설정 처리 실패 · '+err.message);}
 });
 function action(id){if(id==='open')open();else if(id.startsWith('team-')){
  const row=team[Number(id.slice(5))];if(!row)return;const r=check(JSON.stringify(row.config));if(r.value)apply(r.value);else toast(r.errors.join(' · '));
 }}
 return {open,action,cancel,menu,start,paint,teamMenu,refreshTeam,fillTeam,name:()=>preview?.name||pref('ui.name.'+S.lens,LENS[S.lens].n)};
}
