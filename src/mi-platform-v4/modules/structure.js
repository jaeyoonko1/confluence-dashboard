/* 구조는 원본 업무를 묶어 보여 준다. 이 화면에서 추가한 업무만 자체 저장소에 둔다. */
(function(){
 'use strict';
 const names={p:'제품',kind:'유형',who:'담당',st:'상태',part:'파트',t:'이름',due:'기한'};
 const dimensions=['p','kind','who','st','part'], states=['대기','진행','멈춤','완료'];
 const presets=[['p','kind'],['who','st'],['st','kind'],['part','who']];
 let ctx, records=[], recordsLoaded=false, external=[], phase='new', trouble='',busy=false, undo=null, draft=null;
 let fields, saved=[], folded=new Set(), expanded=new Set(), collapse=false, foldTouched=false, mine=false, hideDone=false;
 let rows=[], rowIndices=new Map(), paths=[], drag=null, focusKey=null;
 const esc=v=>ctx.esc(v);
 const key=(...parts)=>JSON.stringify(parts);
 const title=group=>group.map(f=>names[f]).join(' › ');
 const valid=g=>Array.isArray(g)&&g.length>0&&new Set(g).size===g.length&&g.every(f=>dimensions.includes(f));
 const btn=(label,cmd,attrs='')=>'<button class="btn sm" data-cmd="'+esc(cmd)+'" '+attrs+'>'+esc(label)+'</button>';
 function groupValue(r,f){return r[f]||({who:'미배정',p:'공통',part:'미지정'}[f]||'미지정');}
 function product(v){const p=ctx.prod(v);return p?(p.source?p.name+' · '+p.source:p.name||p.id):v;}
 function make(source,id,data,params){
  return Object.assign({key:key(source,id),source,id,t:'',kind:'업무',p:'',who:'',st:'대기',part:'',due:'',edit:[]},data,params);
 }
 function allRows(){
  const api=ctx.structureSource;
  const result=records.map(r=>make('own',r.id,r,{raw:r,edit:['t','who','st','p','due']}));
  for(const p of ctx.products()){
   for(const s of ctx.pts(p.id)){
    result.push(make('step',s.uid||key(p.id,s.code),{kind:'셋업',t:s.name,p:p.id,who:s.who,st:s.stage>=4?'완료':s.stage<=1?'대기':'진행'},
     {raw:s,edit:s.uid?['t','who','st']:[],open:s.uid?'gridrow:'+s.uid:'step:'+p.id+'/'+s.code+'/his'}));
   }
  }
  const ids=new Set();
  for(const r of api.requests()){
   if(ids.has(r.id))continue;
   ids.add(r.id);
   result.push(make('req',r.id,{kind:'요청',t:r.t,p:r.p,who:r.who==='—'?'':r.who,st:r.stage>=4?'완료':r.stage>=2?'진행':'대기',due:r.due},
    {raw:r,edit:['t','p','who','st','due'],open:'item:'+r.id}));
  }
  for(const r of api.todos())result.push(make('todo',r.id,{kind:'할일',t:r.t,who:r.who,p:r.p,st:r.done?'완료':r.st==='완료'?'대기':r.st||'대기',due:r.due},
   {raw:r,edit:['t','who','st','p','due'],open:'todo:'+r.id}));
  for(const r of api.demos())result.push(make('demo',r.id,r));
  for(const r of result)if(!r.part)r.part=api.part(r.who);
  return result.concat(external);
 }
 async function refresh(force=false){
  if(busy||phase==='loading')return;
  phase='loading';trouble='';
  try{
   const types={issues:'이슈',issue:'이슈',vendor:'설비사',vendors:'설비사',eval:'평가',evals:'평가',evaluation:'평가',evaluations:'평가'};
   const sources=ctx.workSources().filter(s=>s.project||Object.hasOwn(types,s.id));
   const results=await Promise.allSettled(sources.map(async s=>{
    const items=await s.load(force);
    return items.flatMap(item=>{
     const r=s.project?s.project(item):{t:item.t||item.title,st:item.st||item.status,p:item.p||item.product,who:item.who||item.owner,part:item.part,due:item.due};
     return r&&r.t?[make(s.id,item.id,Object.assign({kind:types[s.id]||s.label},r),{edit:[],open:'go:'+s.route})]:[];
    });
   }));
   external=results.flatMap((r,i)=>{
    if(r.status==='fulfilled')return r.value;
    trouble+=sources[i].label+' 읽기 실패 · ';return [];
   });
   if(force||!recordsLoaded){records=await ctx.load();recordsLoaded=true;}
   phase='ready';
  }catch(e){phase='failed';trouble+=e.message;}
  ctx.render(true);
 }
 function tree(items,depth,path){
  if(depth===fields.length)return items.map(r=>rowHTML(r,path)).join('');
  const f=fields[depth],groups=new Map();
  for(const r of items){const v=r[f]||'';if(!groups.has(v))groups.set(v,[]);groups.get(v).push(r);}
  return Array.from(groups).sort(([a],[b])=>String(a).localeCompare(String(b),'ko')).map(([v,children])=>{
   const pairs=path.concat([[f,v]]), k=key(pairs), i=paths.push(pairs)-1;
   const shut=collapse?!expanded.has(k):folded.has(k), done=children.filter(r=>r.st==='완료').length;
   return '<div class="srw grp" data-group="'+i+'" role="treeitem" tabindex="0" aria-level="'+(depth+1)+'" aria-expanded="'+!shut+'" style="--d:'+depth+'"><span class="c1"><span class="fd">'+ctx.icon('chev')+'</span><b class="ell">'+esc(f==='p'&&v?product(v):groupValue({[f]:v},f))+'</b><small class="lvn">'+names[f]+'</small></span><span class="rl"><span class="bar"><i data-w="'+Math.round(100*done/children.length)+'"></i></span><span class="cnt">'+done+'/'+children.length+'</span></span></div>'+
    (shut?'':tree(children,depth+1,pairs));
  }).join('');
 }
 function editor(r,f){
  const d=draft;
  const opts=f==='p'?[['','공통'],...ctx.products().map(p=>[p.id,product(p.id)])]:f==='st'?states.filter(v=>v!=='멈춤'||!['req','step'].includes(r.source)).map(v=>[v,v]):null;
  return opts?'<select class="grid-input" data-editor aria-label="'+names[f]+' 편집">'+opts.map(([v,l])=>'<option value="'+esc(v)+'"'+(d.value===v?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>':
   '<input class="grid-input" data-editor'+(f==='who'?' list="mi-names-MI"':'')+' aria-label="'+names[f]+' 편집" value="'+esc(d.value)+'">';
 }
 function rowHTML(r,path){
  const i=rowIndices.get(r);
  function cell(f){
   if(draft&&draft.key===r.key&&draft.f===f)return editor(r,f);
   const value=f==='p'?product(r.p)||'공통':r[f]||(f==='who'?'미배정':'—');
   return r.edit.includes(f)?'<button class="ell ghost" data-field="'+f+'" title="'+names[f]+' 편집">'+esc(value)+'</button>':'<span class="ell">'+esc(value)+'</span>';
  }
  return '<div class="srw it" data-row="'+i+'" data-target="'+esc(key(path))+'" tabindex="0" role="treeitem" aria-level="'+(path.length+1)+'" draggable="'+(!draft&&!!r.edit.length)+'" style="--d:'+path.length+'"><span class="c1">'+
   '<button class="ib" data-detail title="일 상세">'+ctx.icon('note')+'</button>'+cell('t')+'</span>'+cell('st')+cell('who')+cell('due')+cell('p')+'</div>';
 }
 function render(c){
  ctx=c;
  if(!fields){
   const prefs=c.structureSource.prefs;
   fields=prefs.get('stG',presets[0]);if(!valid(fields))fields=presets[0];
   const views=prefs.get('structureViews',[]);saved=Array.isArray(views)?views.filter(valid):[];
   bind();
  }
  if(phase==='new')refresh();
  const all=allRows(), me=c.structureSource.me();
  rows=all.filter(r=>(!hideDone||r.st!=='완료')&&(!mine||(r.source==='step'?MI_STEP_CARD.matches(r.who,r.raw.owners,MI_STORE.s.user,me):r.source==='req'&&r.raw.ownerKey?r.raw.ownerKey===MI_STORE.s.user:r.who===me||r.source==='todo'&&r.who==='나')));
  rowIndices=new Map(rows.map((r,i)=>[r,i]));
  if(!foldTouched)collapse=all.length>1000;
  paths=[];
  const ready=phase==='ready'&&!busy;
  const choose=(arr,i)=>btn(title(arr),'preset:'+i,'aria-pressed="'+(key(fields)===key(arr))+'"'+(draft||busy?' disabled':''));
  const form=draft?'<div class="sbar">'+(draft.new?'<label>일 이름 <input class="in" data-editor aria-label="새 일 이름" value="'+esc(draft.value)+'"></label>':'<span>'+names[draft.f]+' 편집</span>')+btn('저장','commit')+btn('취소','cancel')+'</div>':'';
  const bar=fields.map((f,i)=>btn(names[f],'chip:'+f,'draggable="true" data-chip="'+f+'" title="끌어서 순서 바꾸기"')).join(' › ');
  const message=phase==='loading'?'업무 불러오는 중…':trouble;
  const html='<mi-structure><div class="hd"><div><h1>구조</h1><p>'+(!ctx.plain?'합성 미리보기 · ':'')+'일 '+rows.length+'개 · 완료 '+rows.filter(r=>r.st==='완료').length+'개</p></div><div class="acts">'+btn('새로고침','refresh')+btn('일 추가','add',ready?'':'disabled')+'</div></div>'+
   '<div class="card flush stv"><div class="sbar">'+presets.concat(saved).map(choose).join('')+btn('보기 저장','saveview')+'</div><div class="sbar"><span class="sk">묶기</span>'+bar+
   (fields.length<5?btn('묶기 추가','more'):'')+'<span class="sp"></span>'+btn('내 것만','mine','aria-pressed="'+mine+'"')+btn('완료 숨기기','hide','aria-pressed="'+hideDone+'"')+btn('모두 접기','fold')+btn('모두 펼치기','expand')+(undo?btn('되돌리기','undo'):'')+'</div>'+form+
   (message?'<div class="sft">'+esc(message)+'</div>':'')+'<div class="shd"><span>이름</span><span>진행·상태</span><span>담당</span><span>기한</span><span>제품</span></div><div role="tree" aria-label="구조">'+
   (rows.length?tree(rows,0,[]):phase==='ready'?'<p class="sft">표시할 일이 없습니다.</p>':'')+'</div></div></mi-structure>';
  if(draft||focusKey)queueMicrotask(()=>{
   const el=root();if(!el)return;
   const input=el.querySelector('[data-editor]');if(input){input.focus();return;}
   if(focusKey){const g=Array.from(el.querySelectorAll('[data-group]')).find(n=>key(paths[n.dataset.group])===focusKey);if(g)g.focus();focusKey=null;}
  });
  return html;
 }
 const root=()=>document.querySelector('mi-structure');
 function setGroup(g){fields=g;ctx.structureSource.prefs.set('stG',g);folded.clear();expanded.clear();ctx.closeModal();ctx.render(true);}
 function toggle(i){
  const k=key(paths[i]), set=collapse?expanded:folded;
  foldTouched=true;if(set.has(k))set.delete(k);else set.add(k);focusKey=k;ctx.render(true);
 }
 async function run(fn){
  if(busy||phase!=='ready')return;
  busy=true;
  try{await fn();}
  catch(e){ctx.toast('구조 · '+e.message);}
  finally{busy=false;ctx.render(true);}
 }
 async function store(old,next){
  records=await ctx.save(next?[next]:[],next?[]:[old.id]);
 }
 function changed(r,patch){
  if(r.source==='own'){
   const before=r.raw, after=Object.assign({},before,patch);
   return [()=>store(before,after),()=>store(after,before)];
  }
  const source=ctx.structureSource, raw=r.raw, values={};
  for(const [f,v] of Object.entries(patch)){
   if(f==='st'&&r.source==='todo'){values.done=v==='완료';values.st=v;}
   else if(f==='st'){values.stage=v==='완료'?4:v==='진행'?2:0;}
   else if(f==='p'&&r.source==='req'){Object.assign(values,{p:v,pk:source.productKey(v),s:'',sk:''});}
   else values[f==='t'&&r.source==='step'?'name':f]=v;
  }
  const before=Object.fromEntries(Object.keys(values).map(k=>[k,raw[k]]));
  const write=(v,expected)=>r.source==='req'?source.updateRequest(raw,v):r.source==='todo'?source.updateTodo(raw,v):source.updateStep(r.p,raw.uid,v,expected);
  return [()=>write(values,before),()=>write(before,values)];
 }
 function remember(fn){undo=fn;ctx.toast('변경을 저장했어요',undoLast);}
 function undoLast(){return run(async()=>{if(undo){await undo();undo=null;}});}
 function commit(){
  if(!draft)return;
  const d=draft, v=d.value.trim();
  if((d.new||d.f==='t')&&!v){ctx.toast('일 이름을 입력해 주세요');return;}
  return run(async()=>{
   if(d.new){
    const item={id:d.id,t:v,kind:'업무',who:ctx.structureSource.me(),st:'대기',p:'',part:'',due:''};
    await store(null,item);remember(()=>store(item,null));
   }else if(v!==String(d.row[d.f]||'')){
    const [apply,revert]=changed(d.row,{[d.f]:v});await apply();remember(revert);
   }
   draft=null;
  });
 }
 function modal(title,buttons){ctx.openModal('<div class="m-b"><b>'+esc(title)+'</b><div class="sbar">'+buttons+'</div></div>');}
 function command(cmd){
  const [op,arg]=cmd.split(':');
  if(busy)return;
  if(op==='commit')return commit();
  if(op==='cancel'){draft=null;ctx.render(true);return;}
  if(draft){ctx.toast('입력을 저장하거나 Esc로 취소해 주세요');return;}
  if(op==='add'){draft={new:true,id:'W-'+Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),value:''};}
  else if(op==='refresh'){undo=null;return refresh(true);}
  else if(op==='undo')return undoLast();
  else if(op==='preset')return setGroup(presets.concat(saved)[+arg]);
  else if(op==='saveview'){
   if(!presets.concat(saved).some(g=>key(g)===key(fields))){saved.push(fields.slice());ctx.structureSource.prefs.set('structureViews',saved);}
   ctx.toast('내 보기에 저장했어요');
  }else if(op==='more'||op==='chip'){
   const action=(l,a)=>'<button class="btn sm"'+ctx.A(ctx.action(a))+'>'+esc(l)+'</button>';
   return modal('묶기 순서',op==='more'?dimensions.filter(f=>!fields.includes(f)).map(f=>action(names[f],'append:'+f)).join(''):
    (fields[0]!==arg?action('맨 앞으로','front:'+arg):'')+(fields.length>1?action('빼기','remove:'+arg):'')+action('닫기','close'));
  }else if(op==='mine')mine=!mine;
  else if(op==='hide')hideDone=!hideDone;
  else if(op==='fold'||op==='expand'){foldTouched=true;collapse=op==='fold';folded.clear();expanded.clear();}
  ctx.render(true);
 }
 function detail(r){
  const line=(f)=>'<dt>'+names[f]+'</dt><dd>'+esc(f==='p'?product(r.p)||'공통':groupValue(r,f))+'</dd>';
  ctx.openSheet('<div class="sh-h"><h2>'+esc(r.t)+'</h2><button class="btn sm"'+ctx.A('closesheet')+'>닫기</button></div><div class="sh-b"><dl class="fl">'+['kind','p','who','st','part','due'].map(line).join('')+'</dl></div><div class="sh-f">'+
   (r.open?'<button class="btn"'+ctx.A(r.open)+'>원본 열기</button>':'')+(r.source==='own'?'<button class="btn"'+ctx.A(ctx.action('delete:'+r.id))+'>일 삭제</button>':'')+'</div>');
 }
 function bind(){
  if(customElements.get('mi-structure'))return;
  customElements.define('mi-structure',class extends HTMLElement{
   disconnectedCallback(){
    queueMicrotask(()=>{if(!root()&&!busy&&phase==='ready'){phase='new';undo=null;}});
   }
   connectedCallback(){
    this.onclick=e=>{
     const cmd=e.target.closest('[data-cmd]');if(cmd)return command(cmd.dataset.cmd);
     if(draft||busy||phase!=='ready')return;
     const group=e.target.closest('[data-group]');if(group)return toggle(+group.dataset.group);
     const node=e.target.closest('[data-row]');if(!node)return;
     const r=rows[node.dataset.row], cell=e.target.closest('[data-field]');
     if(!cell)return detail(r);
     const f=cell.dataset.field;draft={key:r.key,row:r,f,value:String(r[f]||'')};ctx.render(true);
     const input=root().querySelector('[data-editor]');input.focus();if(input.select)input.select();
    };
    this.oninput=e=>{if(draft&&e.target.matches('[data-editor]'))draft.value=e.target.value;};
    this.addEventListener('compositionstart',e=>{if(e.target.matches('[data-editor]'))e.target.dataset.composing='1';});
    this.addEventListener('compositionend',e=>{delete e.target.dataset.composing;});
    this.onchange=e=>{if(e.target.matches('select[data-editor]')){draft.value=e.target.value;commit();}};
    this.onkeydown=e=>{
     if(e.isComposing||e.keyCode===229)return;
     if(e.target.matches('[data-editor]')){
      if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();command(e.key==='Enter'?'commit':'cancel');}return;
     }
     const n=e.target.closest('[role="treeitem"]');if(!n||e.target!==n)return;
     const list=Array.from(this.querySelectorAll('[role="treeitem"]')),i=list.indexOf(n);
     if(e.key==='ArrowDown'||e.key==='ArrowUp')list[Math.max(0,Math.min(list.length-1,i+(e.key==='ArrowDown'?1:-1)))].focus();
     else if(e.key==='Enter')n.click();
     else if(n.hasAttribute('data-group')&&['ArrowLeft','ArrowRight'].includes(e.key)){
      if((e.key==='ArrowLeft')===(n.getAttribute('aria-expanded')==='true'))n.click();
     }else return;
     e.preventDefault();e.stopPropagation();
    };
    this.ondragstart=e=>{
     const n=e.target.closest('[draggable="true"]');if(!n||draft||busy)return e.preventDefault();
     drag=n.dataset.chip?{chip:n.dataset.chip}:{row:rows[n.dataset.row]};
     e.dataTransfer.setData('text/plain',drag.chip||drag.row.key);e.stopPropagation();
    };
    const target=e=>e.target.closest(drag?.chip?'[data-chip]':'[data-group],[data-row]');
    this.ondragover=e=>{if(drag&&target(e)){e.preventDefault();target(e).classList.add('drop-in');}};
    this.ondragleave=e=>e.target.closest('.drop-in')?.classList.remove('drop-in');
    this.ondragend=()=>{drag=null;this.querySelectorAll('.drop-in').forEach(n=>n.classList.remove('drop-in'));};
    this.ondrop=e=>{
     const n=target(e),src=drag;this.ondragend();if(!src||!n)return;
     e.preventDefault();e.stopPropagation();
     if(src.chip){const g=fields.filter(f=>f!==src.chip);g.splice(fields.indexOf(n.dataset.chip),0,src.chip);return setGroup(g);}
     const r=src.row, path=n.hasAttribute('data-group')?paths[n.dataset.group]:JSON.parse(n.dataset.target);
     const patch=Object.fromEntries(path.filter(([f,v])=>(r[f]||'')!==v));
     for(const [f,v] of Object.entries(patch)){
      if(!r.edit.includes(f)||f==='st'&&v==='멈춤'&&['req','step'].includes(r.source)){ctx.toast(names[f]+' 값은 이 일에서 바꿀 수 없어요');return;}
     }
     if(Object.keys(patch).length)run(async()=>{const [apply,revert]=changed(r,patch);await apply();remember(revert);});
    };
   }
  });
 }
 MI_MODULES.register({id:'structure',label:'구조',icon:'tree',render,action(c,value){
  const [op,id]=value.split(':');
  if(op==='close')return c.closeModal();
  if(op==='append')return setGroup(fields.concat(id));
  if(op==='front')return setGroup([id,...fields.filter(f=>f!==id)]);
  if(op==='remove')return setGroup(fields.filter(f=>f!==id));
  if(op==='delete'){
   const r=records.find(x=>x.id===id);
   if(r)run(async()=>{await store(r,null);c.closeSheet();remember(()=>store(null,r));});
  }
 }});
})();
