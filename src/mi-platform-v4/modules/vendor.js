/* 설비사 표와 오늘 위젯은 같은 요청 기록을 사용한다. */
(function () {
 'use strict';
 const phases=['요청','접수','분석','조치 계획','조치','검증','종결'];
 const replies=['응답 대기','회신 받음'];
 const fields={vendor:'설비사',title:'요청 내용',phase:'진행 단계',reply:'회신 상태',last:'마지막 회신일',due:'기한',follow:'다음 확인일'};
 let rows=[], state='initial', draft=null, undo=null, busy=false, conflict=false;

 function today() {
  const now=new Date();
  return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
 }
 function waiting(r) { return r.phase!=='종결' && r.reply==='응답 대기'; }
 function days(r) {
  const start=Date.parse(r.last||r.created), span=Math.max(0,(Date.parse(today())-start)/86400000);
  let count=Math.floor(span/7)*5;
  for(let i=1;i<=span%7;i++) {
   const weekday=(new Date(start).getUTCDay()+i)%7;
   if(weekday!==0 && weekday!==6) count++;
  }
  return count;
 }
 function meter(r) {
  if(!waiting(r)) return '—';
  const n=days(r);
  return '<span class="chip c-'+(n>10?'red':n>5?'orange':'gray')+'">'+n+'영업일</span>'+
   '<div class="bar"><i data-w="'+Math.min(100,n*8)+'"></i></div>';
 }
 function button(c,action,label,disabled=false) {
  return '<button type="button" class="btn sm"'+c.A(c.action(action))+(disabled?' disabled':'')+'>'+c.esc(label)+'</button>';
 }
 function load(c) {
  state='loading';
  c.load().then(all=>{rows=all;state='ready';},()=>{state='error';}).then(()=>c.render(true));
 }
 function status(c) {
  if(state==='initial') load(c);
  return state==='error'?button(c,'reload','다시 불러오기'):'불러오는 중…';
 }
 function editor(c,key) {
  const options=key==='phase'?phases:key==='reply'?replies:null;
  const attrs=' data-vendor-field="'+key+'" aria-label="'+fields[key]+'"'+(busy?' disabled':'');
  if(options) return '<select'+attrs+'>'+options.map(v=>'<option'+(draft[key]===v?' selected':'')+'>'+v+'</option>').join('')+'</select>';
  const type=['last','due','follow'].includes(key)?'date':'text';
  return '<input'+attrs+' style="width:100%;min-width:6em;box-sizing:border-box" type="'+type+'" value="'+c.esc(draft[key])+'">';
 }
 function rowHTML(c,row) {
  const editing=draft && draft.id===row.id;
  return '<tr data-vendor-row="'+c.esc(row.id)+'">'+Object.keys(fields).map(key=>{
   const cell=editing?editor(c,key):button(c,'edit:'+key+':'+row.id,row[key]||'—',!!draft||busy);
   return '<td>'+cell+'</td>';
  }).join('')+'<td>'+meter(row)+'</td><td>'+(editing?
   button(c,'save','저장',busy||conflict)+button(c,'cancel','취소',busy):
   button(c,'delete:'+row.id,'삭제',!!draft||busy))+'</td></tr>';
 }
 function render(c,arg) {
  const head='<div class="h2">설비사 요청<div class="acts">'+button(c,'new','요청 추가',state!=='ready'||!!draft||busy)+
   (undo?button(c,'undo','되돌리기',!!draft||busy):'')+'</div></div>';
  if(state!=='ready') return head+status(c);
  const list=rows.filter(r=>!arg||r.id===arg||r.id===draft?.id);
  list.sort((a,b)=>a.vendor.localeCompare(b.vendor,'ko')||a.follow.localeCompare(b.follow));
  if(draft && !list.some(r=>r.id===draft.id)) list.unshift(draft);
  return '<div class="card flush">'+head+(arg?'<button class="btn sm"'+c.A('go:'+c.route)+'>전체 요청</button>':'')+
   (conflict?'<p role="alert">다른 사용자가 요청을 변경했습니다. 초안을 확인하고 취소한 뒤 최신 요청을 편집해 주세요.</p>':'')+
   (list.length?'<div style="overflow-x:auto"><table class="tbl"><thead><tr>'+
    Object.values(fields).concat(['응답 대기','작업']).map(v=>'<th>'+v+'</th>').join('')+
    '</tr></thead><tbody>'+list.map(r=>rowHTML(c,r)).join('')+'</tbody></table></div>':'<div class="rw">등록된 설비사 요청이 없습니다.</div>')+'</div>';
 }
 function widget(c) {
  const date=today();
  const list=rows.filter(r=>waiting(r)||(r.phase!=='종결'&&r.follow===date)).sort((a,b)=>
   Number(b.follow===date)-Number(a.follow===date)||days(b)-days(a));
  return '<div class="card flush"><div class="h2">설비사 응답 대기<div class="acts"><button class="btn sm"'+
   c.A('go:'+c.route)+'>전체 요청</button></div></div>'+(state!=='ready'?status(c):
   list.map(r=>'<button class="rw"'+c.A('go:'+c.route+'/'+r.id)+'><span class="mn">'+c.esc(r.vendor)+' · '+c.esc(r.title)+
    (r.follow===date?' · 오늘 확인':'')+'</span>'+meter(r)+'</button>').join('')||'<div class="rw">응답 대기·오늘 확인할 요청이 없습니다.</div>')+'</div>';
 }
 function track(event) {
  const key=event.target.dataset?.vendorField;
  if(draft && Object.hasOwn(fields,key)) draft[key]=event.target.value;
 }
 document.addEventListener('input',track,true);
 document.addEventListener('change',track,true);

 async function action(c,value) {
  if(busy) return;
  if(value==='reload') {load(c);return;}
  if(state!=='ready') return;
  const [op,key,id]=value.split(':');
  if(op==='new'||op==='edit') {
   if(draft) return;
   draft=op==='new'?{id:crypto.randomUUID(),created:today(),vendor:'',title:'',phase:'요청',reply:'응답 대기',last:'',due:'',follow:today()}:
    {...rows.find(r=>r.id===id)};
   c.render(true);
   document.querySelector('[data-vendor-field="'+(op==='new'?'vendor':key)+'"]')?.focus();
   return;
  }
  if(op==='cancel') {draft=null;conflict=false;c.render(true);return;}
  let before,after;
  if(op==='save' && draft && !conflict) {
   after={...draft,vendor:draft.vendor.trim(),title:draft.title.trim()};
   if(!after.vendor||!after.title||!after.follow) {c.toast('설비사, 요청 내용, 다음 확인일을 입력해 주세요');return;}
   before=rows.find(r=>r.id===after.id);
   if(after.reply==='회신 받음' && before?.reply!==after.reply && after.last===(before?.last||'')) after.last=today();
  } else if(op==='delete' && !draft) before=rows.find(r=>r.id===key);
  else if(op==='undo' && undo && !draft) {
   before=undo.after;after=undo.before;
   const current=rows.find(r=>r.id===(before||after).id);
   if(JSON.stringify(current)!==JSON.stringify(before)) {undo=null;c.toast('요청이 변경되어 되돌릴 수 없습니다');c.render(true);return;}
  } else return;
  if(!after&&!before) return;
  busy=true;c.render(true);
  try {
   rows=await c.save(after?[after]:[],after?[]:[before.id]);
   undo=op==='undo'?null:{before,after};draft=null;
  } catch(error) {
   // 공용 저장소가 오류를 알린다. 같은 건의 충돌에서는 초안과 최신 행을 따로 유지한다.
   if(error.message.includes('항목이 변경')) {
    conflict=!!draft;
    try {rows=await c.load();} catch {state='error';}
   }
  } finally {busy=false;c.render(true);}
 }
 MI_MODULES.register({id:'vendor',label:'설비사',icon:'ven',render,action,
  widget:{label:'설비사 응답 대기',description:'요청별 응답 대기일과 오늘 확인할 건',col:'side',render:widget}});
})();
