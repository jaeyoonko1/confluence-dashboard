function miTeamScreens(plain){
 const key='mi.lenses',legacyKey='mi.lenses.prop';
 const local=()=>!plain&&MI_STORE.s.mode!=='online';
 const author=()=>local()?'합성 사용자':MI_STORE.s.user;
 const available=()=>local()||(MI_STORE.s.mode==='online'&&!!author());
 const editor=()=>!local()&&MI_STORE.s.canUpdate;
 async function read(){
  if(local())return {rows:JSON.parse(localStorage.getItem('mi4.teamScreens')||'[]'),legacy:[],version:0};
  const [head,old]=await Promise.all([MI_STORE.propGet(key),MI_STORE.propGet(legacyKey)]);
  return {rows:head.v||[],legacy:old.v||[],version:head.n};
 }
 function merged({rows,legacy}){
  const ids=new Set(rows.map(row=>row.id));
  return rows.concat(legacy.filter(row=>!ids.has(row.id))).filter(row=>!row.removed);
 }
 async function change(edit){
  if(!available())throw Error('팀 화면을 저장할 연결을 확인해 주세요');
  for(let attempt=0;attempt<4;attempt++){
   const state=await read(),rows=edit(merged(state),state);
   if(local()){localStorage.setItem('mi4.teamScreens',JSON.stringify(rows));return;}
   try{await MI_STORE.propCommit(key,rows,state.version);return;}
   catch(e){if(attempt===3||(e.status!==409&&(state.version||e.status!==400)))throw e;}
  }
 }
 function replace(rows,row){return rows.filter(x=>x.id!==row.id).concat(row);}
 function publish(config,description){
  const id=crypto.randomUUID(),date=new Date().toISOString();
  return change((all,{rows})=>{
   const old=all.find(x=>x.author===author()&&x.config.name===config.name);
   return replace(rows,{...old,id:old?.id||id,config,description,date,author:author(),authorName:local()?author():MI_STORE.s.name,users:old?.users||[]});
  });
 }
 function update(id,op){
  return change((all,{rows,legacy})=>{
   const row=all.find(x=>x.id===id);
   if(!row)throw Error('목록에서 내려간 화면이에요');
   if(op==='remove'){
    if(!row.author||row.author!==author())throw Error('내가 올린 화면만 내릴 수 있어요');
    return legacy.some(x=>x.id===id)?replace(rows,{id,removed:true}):rows.filter(x=>x.id!==id);
   }
   if(op==='hide'||op==='show'){
    if(!editor())throw Error('앱 페이지 편집 권한이 필요해요');
    return replace(rows,{...row,hidden:op==='hide'});
   }
   if(op!=='use'||row.hidden)throw Error('적용할 수 없는 화면이에요');
   let next=rows;
   for(const other of all)if(other.id!==id&&other.users?.includes(author()))
    next=replace(next,{...other,users:other.users.filter(u=>u!==author())});
   return replace(next,{...row,users:[...new Set([...(row.users||[]),author()])]});
  });
 }
 return {author,available,editor,publish,update,async list(){return merged(await read()).filter(x=>!x.hidden||editor()||x.author===author())
  .sort((a,b)=>(b.users?.length||0)-(a.users?.length||0)||String(b.date||'').localeCompare(a.date||''));}};
}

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
 let preview=null,restore=null,timer,dialog=0,previewRow=null,template,requestDraft='';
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
  for(const id of ['apply','preview'])modal.querySelector('[data-ui="'+id+'"]').disabled=!valid;
  modal.querySelector('[data-ui="publish"]').disabled=!screens.available()||!!raw.trim()&&!valid;
  modal.querySelector('[data-ui="errors"]').hidden=!raw.trim()||!r.errors.length;
  return r;
 }
 const prompts=miScreenPrompts(schema,apply,app);
 const screens=miTeamScreens(plain);
 async function fillTeam(node){
  const ready=MI_STORE.s.mode==='checking'?app.connection:Promise.resolve();
  try{
   await ready;
   if(!node.isConnected)return;
   if(!screens.available()){node.textContent='팀 화면을 읽으려면 Confluence에 연결해 주세요';return;}
   const rows=await screens.list();
   if(!node.isConnected)return;
   node.innerHTML='<label>팀 화면<input type="search" class="ta" placeholder="이름·작성자·설명 검색"></label><div class="team-rows"></div>';
   const search=node.querySelector('input'),results=node.lastElementChild;
   function draw(){
    const term=search.value.trim().toLocaleLowerCase();
    results.innerHTML=rows.map((row,i)=>{
     const name=row.config?.name||'팀 화면',by=row.authorName||row.author||'작성자 미상';
     if(![name,by,row.description||''].join(' ').toLocaleLowerCase().includes(term))return '';
     const btn=(op,label)=>'<button type="button" class="btn sm" data-team-op="'+op+'">'+label+'</button>';
     return '<div data-team-index="'+i+'"><b>'+esc(name)+'</b> '+(row.hidden?'숨김 · ':'')+esc(by)+' · '+esc(row.date?.slice(0,10)||'날짜 미상')+' · '+(row.users?.length||0)+'명'+
      (row.description?'<div>'+esc(row.description)+'</div>':'')+'<div class="row-f">'+(row.hidden?'':btn('preview','미리 보기')+btn('use','적용'))+
      (row.author===screens.author()?btn('remove','내리기'):'')+(screens.editor()?btn(row.hidden?'show':'hide',row.hidden?'다시 보이기':'숨기기'):'')+'</div></div>';
    }).join('')||'표시할 팀 화면이 없어요';
   }
   search.oninput=draw;draw();
   node.onclick=async e=>{
    const b=e.target.closest('[data-team-op]');if(!b||b.disabled)return;
    const row=rows[Number(b.closest('[data-team-index]').dataset.teamIndex)],op=b.dataset.teamOp;
    const session=dialog;
    try{
     if(op==='preview'||op==='use'){
      const raw=JSON.stringify(row.config),r=check(raw);if(!r.value)throw Error(r.errors.join(' · '));
      if(op==='preview'){app.closePop();showPreview(raw,r.value,row);return;}
      b.disabled=true;await screens.update(row.id,op);
      if(session===dialog&&node.isConnected){app.closePop();apply(r.value);}return;
     }
     b.disabled=true;await screens.update(row.id,op);if(node.isConnected)await fillTeam(node);
    }catch(err){toast('팀 화면 처리 실패 · '+err.message);}finally{b.disabled=false;}
   };
  }catch(err){if(node.isConnected)node.textContent='팀 화면 읽기 실패 · '+err.message;}
 }
 function open(){
  cancel();app.closePal();const session=dialog;template=prompts.fallback;previewRow=null;
  openModal(app.mh('내 화면 만들기','화면 설정')+'<div class="m-b"><label><input type="checkbox" id="ui-guidance"> 안내 줄이기</label><label>원하는 화면<textarea id="ui-request" class="ta" rows="2" autofocus></textarea></label>'+
   '<label>추가 지시 (200자)<input id="ui-note" class="ta" maxlength="200"></label><div class="row-f">'+button('prompt','프롬프트 복사')+'<small id="ui-version">틀 읽는 중</small></div><div id="ui-template"></div>'+
   '<label>JSON 붙여넣기<textarea id="ui-json" class="ta" rows="4" spellcheck="false"></textarea></label>'+
   '<div id="ui-result" role="status" style="white-space:pre-line"></div>'+button('errors','오류 문구 전체 복사')+'<label>팀 화면 설명<input id="ui-description" class="ta" maxlength="200"></label><div id="ui-team"></div></div>'+
   '<div class="m-f">'+(pref('ui.hist',[]).length?button('undo','이전 화면으로'):'')+button('publish','팀에 올리기')+button('preview','미리 보기')+button('apply','나만 적용',true)+'</div>');
  q('guidance').checked=pref('reduceGuidance',false);
  q('guidance').onchange=e=>{LS.set('reduceGuidance',e.target.checked);render(true);};
  q('request').value=requestDraft;q('request').oninput=()=>{requestDraft=q('request').value;};
  q('note').value=pref('ui.note','');q('note').oninput=()=>LS.set('ui.note',q('note').value);
  q('json').oninput=()=>{clearTimeout(timer);for(const b of modal.querySelectorAll('[data-ui="apply"],[data-ui="preview"],[data-ui="publish"]'))b.disabled=true;timer=setTimeout(inspect,300);};
  inspect();
  modal.querySelector('[data-ui="prompt"]').disabled=true;
  const ready=MI_STORE.s.mode==='checking'?app.connection:Promise.resolve();
  ready.then(()=>prompts.load()).then(state=>{
   if(session!==dialog||!q('template'))return;
   prompts.editor(q('template'),state,(active,label)=>{template=active;q('version').textContent=label;});
   modal.querySelector('[data-ui="prompt"]').disabled=false;
  }).catch(err=>{if(session===dialog&&q('version'))q('version').textContent='틀 읽기 실패 · '+err.message;});
  ready.then(()=>{if(session===dialog&&q('team')){inspect();fillTeam(q('team'));}});

 }
 modal.addEventListener('click',async e=>{
  const b=e.target.closest('[data-ui]');if(!b||b.disabled)return;const id=b.dataset.ui,session=dialog;
  try{
   if(id==='undo')return undo();
   if(id==='prompt'){
    const p=prompts.make(template,current(),q('request').value,q('note').value);
    app.copy(p.text);if(p.warning)toast(p.warning);return;
   }
   if(id==='back'){const raw=q('raw').value;open();q('json').value=raw;inspect();return;}
   if(id==='finish'){
    const value=preview;if(!value)return;
    if(previewRow){b.disabled=true;await screens.update(previewRow.id,'use');if(session!==dialog)return;}
    apply(value);return;
   }
   if(id==='publish'){
    const raw=q('json').value,config=raw.trim()?check(raw).value:current();if(!config)return;
    b.disabled=true;await screens.publish(config,q('description').value.trim());toast('팀에 올렸어요');
    if(session===dialog){await fillTeam(q('team'));if(session===dialog)inspect();}return;
   }
   const r=inspect();if(id==='errors'){app.copy(r.errors.join('\n'));return;}if(!r.value)return;
   if(id==='apply')apply(r.value);
   if(id==='preview')showPreview(q('json').value,r.value,null);
  }catch(err){b.disabled=false;toast('화면 설정 처리 실패 · '+err.message);}
 });
 function showPreview(raw,value,row){
    clearTimeout(timer);previewRow=row;
    dialog++;restore=Object.fromEntries(['lens','theme','density','layout','view','arg'].map(k=>[k,S[k]]));preview=value;updateScreen(preview);S.view='today';S.arg=null;render(true);
    openModal(app.mh('미리 보기','저장하기 전에 배치를 확인하세요')+'<input id="ui-raw" type="hidden"><div class="m-b"><b>'+esc(preview.name)+'</b><p>'+preview.sidebar.map(id=>esc(schema(preview.base).menu[id].name)).join(' → ')+'</p>'+['full','main','side'].map((col,i)=>{const names=preview.today.filter(row=>row[1]===col).map(row=>esc(schema(preview.base).widgets[row[0]].name));return names.length?'<div>'+['전체 폭','왼쪽','오른쪽'][i]+' · '+names.join(' · ')+'</div>':'';}).join('')+'</div><div class="m-f">'+button('back','수정으로 돌아가기')+button('finish','나만 적용',true)+'</div>');q('raw').value=raw;
 }
 function action(id){if(id==='open')open();}
 return {open,action,cancel,menu,start,paint,fillTeam,name:()=>preview?.name||pref('ui.name.'+S.lens,LENS[S.lens].n)};
}
