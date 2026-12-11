/* 앱 검색은 팔레트를 열 때만 색인과 이벤트를 만든다. */
function miSearch({panel, store, index, extra, notes, journal, todos, byUid, esc, act, close, previous, resolveRequest, openRequest}) {
 const rows = index(true).filter(row => row.g !== '실행' && row.g !== '이동');
 for (const t of todos) rows.push({t:t.id+' '+t.t, s:t.who, a:'item:'+t.id});
 for (const n of notes) rows.push({t:n.title, s:(journal[n.id] || []).map(l => l.t).join(' '), a:'go:notes/'+n.id.replace('/','-')});
 panel.innerHTML = '<section role="dialog" aria-label="통합 검색"><div class="pi"><input aria-label="통합 검색어" placeholder="앱과 Confluence 검색" autocomplete="off"><button class="kbd" data-find="close" aria-label="검색 닫기">Esc</button></div>'+
  '<div class="seg" aria-label="서버 검색 범위"><button data-find="space" aria-pressed="true">현재 공간</button><button data-find="all" aria-pressed="false">전체 Confluence</button></div>'+
  '<div class="pl"></div><div class="pf">↑↓ 이동 · Enter 열기 · Ctrl/Cmd F 브라우저 찾기</div></section>';
 const input = panel.querySelector('input'), list = panel.querySelector('.pl');
 const limit = 20;
 let query = '', scope = 'space', local = [], remote = [], selected = 0, start = 0, next = 0;
 let timer, controller, composing = false, message = '', retry = false;
 let localMatches=[], localLimit=50, priorOffsets=[];
 const cqlString = value => '"' + value.replace(/\\/g,'\\\\').replace(/"/g,'\\"') + '"';
 function cancel() {
  clearTimeout(timer);
  controller?.abort();
  controller = null;
 }
 function marked(value) {
  const str = String(value || '');
  if (!query) return esc(str);
  const re = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');
  let html = '', pos = 0;
  for (const match of str.matchAll(re)) {
   html += esc(str.slice(pos,match.index))+'<mark>'+esc(match[0])+'</mark>';
   pos = match.index+match[0].length;
  }
  return html+esc(str.slice(pos));
 }
 function rowHtml(row, i) {
  const detail = String(row.s || ''), at = detail.toLowerCase().indexOf(query.toLowerCase());
  const offset = Math.max(0,at-20);
  return '<button class="po" data-row="'+i+'" aria-selected="'+(i===selected)+'"><span class="ell">'+marked(row.t)+'</span><span class="t3 ell">'+marked(detail.slice(offset,offset+120))+'</span></button>';
 }
 function draw() {
  list.innerHTML = '<div class="pg">앱 데이터</div>'+local.map(rowHtml).join('')+
   (!local.length?'<div class="pg">'+(query?'일치하는 앱 항목이 없습니다':'검색어를 입력하세요')+'</div>':'')+
   (query&&!localMatches.length?'<button class="btn sm landing-guide" data-find="meaning">뜻 요청</button>':'')+
   (local.length<localMatches.length?'<button class="btn sm" data-find="more">앱 결과 더 보기</button>':'')+
   '<div class="pg">Confluence</div>'+remote.map((r,i)=>rowHtml(r,i+local.length)).join('')+
   '<div class="pg" role="status">'+esc(message)+'</div>'+
   (retry?'<button class="btn sm" data-find="retry">다시 검색</button>':'')+
   (start?'<button class="btn sm" data-find="prev">이전 페이지</button>':'')+
   (next?'<button class="btn sm" data-find="next">다음 페이지</button>':'');
 }
 async function serverRow(page,signal) {
  const known = extra.find(r => r.page && String(r.page)===String(page.id));
  const own = page.type==='page' && String(page.ancestors?.at(-1)?.id)===store.s.pid &&
   page.metadata?.labels?.results?.some(l=>l.name==='mi-req');
  const row = {t:page.title,s:page.space?.name || page.space?.key || '',id:page.id};
  // 읽기용 제품·스텝 사본의 제목에는 원본 앱 페이지와 고정 키가 들어간다.
  const tag = / · \[MI (\d+) ([^\s\]]+)(?: ([^\s\]]+))?\]$/.exec(page.title);
  let owner=page.metadata?.properties?.['mi.entity.owner']?.value;
  if(!owner&&!tag&&!own&&!known&&page.type==='page'&&page.ancestors?.some(p=>String(p.id)===store.s.pid)){
   const res=await fetch(store.s.base+'/rest/api/content/'+encodeURIComponent(page.id)+'/property/mi-entity-owner',{signal,credentials:'same-origin'});
   if(res.ok)owner=(await res.json()).value;
   else if(res.status!==404&&res.status!==403)throw Error('HTTP '+res.status);
  }
  let pk=tag?.[2],sk=tag?.[3],dashboard=tag?.[1];
  if(owner?.type==='products'&&/^[ps]:/.test(owner.itemKey)){
   [pk,sk]=owner.itemKey.slice(2).split('/').map(decodeURIComponent);dashboard=owner.dashboard;
  }
  const product=byUid[pk],step=byUid[sk];
  const copy = page.type==='page' && dashboard===store.s.pid && product?.p &&
   page.ancestors?.some(p=>String(p.id)===store.s.pid);
  const entity=page.type==='page'&&page.ancestors?.some(p=>String(p.id)===store.s.pid)&&page.metadata?.labels?.results?.some(l=>l.name==='mi-entity-requests');
  if (entity) row.request='entity';
  else if (own) row.request=true;
  else if (known) row.a='item:'+known.id;
  else if (copy && !sk) row.a='go:product/'+product.p;
  else if (copy && step?.p===product.p && step.s) row.a='gridrow:'+sk;
  else {
   const link = page._links?.webui;
   const url = new URL(link ? store.s.base+link : store.s.base+'/pages/viewpage.action?pageId='+encodeURIComponent(page.id), location.href);
   if (url.origin===location.origin && /^https?:$/.test(url.protocol)) row.url=url.href;
  }
  return row;
 }
 async function fetchPage(offset) {
  cancel();
  const request = controller = new AbortController();
  start=offset; next=0; remote=[]; retry=false;
  if (selected>=local.length) selected=local.length;
  message='검색 중…'; draw();
  try {
   const cql=(scope==='space'?'space='+cqlString(store.s.space)+' AND ':'')+'text ~ '+cqlString(query);
   const params=new URLSearchParams({cql,start,limit,expand:'ancestors,metadata.labels,metadata.properties.mi.entity.owner,space'});
   const res=await fetch(store.s.base+'/rest/api/content/search?'+params,{signal:request.signal,credentials:'same-origin',headers:{Accept:'application/json'}});
   if (!res.ok) throw Error('HTTP '+res.status);
   const data=await res.json();
   if (request!==controller) return;
   const found=await Promise.all(data.results.map(page=>serverRow(page,request.signal)));
   if(request!==controller)return;
   remote=found;
   next=data._links?.next && remote.length ? start+remote.length : 0;
   message=remote.length?(start+1)+'–'+(start+remote.length)+'번째 결과':'일치하는 서버 결과가 없습니다';
  } catch (err) {
   if (request!==controller) return;
   message='서버 검색 실패 · '+err.message; retry=true;
  }
  draw();
 }
 function refresh() {
  cancel();
  query=input.value.trim(); start=0; next=0; priorOffsets=[]; selected=0; retry=false; remote=[];
  const lower=query.toLowerCase();
  localMatches=query?rows.filter(r=>(r.t+' '+(r.s || '')+' '+(r.keywords || '')).toLowerCase().includes(lower)):[];
  localLimit=50; local=localMatches.slice(0,localLimit);
  message='';
  if (query) {
   if (store.s.mode!=='online') message='Confluence 연결 후 서버 결과를 볼 수 있습니다';
   else if (scope==='space' && !store.s.space) message='현재 공간을 확인할 수 없습니다';
   else {message='검색 대기 중…'; timer=setTimeout(()=>fetchPage(0),250);}
  }
  draw();
 }
 async function choose(i) {
  const row=i<local.length?local[i]:remote[i-local.length];
  if (!row) return;
  if (row.a) {close(); act(row.a); return;}
  if (row.url) {window.open(row.url,'_blank','noopener,noreferrer'); close(); return;}
  if (!row.request) return;
  cancel();
  const request=controller=new AbortController();
  try {
   let original;
   if(row.request!=='entity'){
    const res=await fetch(store.s.base+'/rest/api/content/'+encodeURIComponent(row.id)+'/property/mi.item',{signal:request.signal,credentials:'same-origin'});
    if(!res.ok)throw Error('HTTP '+res.status);
    original=(await res.json()).value;
   }
   const value=await resolveRequest(row.id,original);
   if (controller!==request) return;
   if (!/^R-\d+$/.test(value?.id)) throw Error('요청 ID를 확인할 수 없습니다');
   close(); openRequest(value);
  } catch (err) {
   if (controller===request) {message='항목 열기 실패 · '+err.message; draw();}
  }
 }
 function click(e) {
  const button=e.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-row')) {choose(Number(button.dataset.row));return;}
  const action=button.dataset.find;
  if (action==='close') {close();return;}
  if (action==='meaning') {close();act('nh:meaning/'+query);return;}
  if (action==='space' || action==='all') {
   scope=action;
   for (const b of panel.querySelectorAll('.seg button')) b.setAttribute('aria-pressed',String(b===button));
   refresh();
  } else if (action==='next') {priorOffsets.push(start);fetchPage(next);}
  else if (action==='prev') fetchPage(priorOffsets.pop() || 0);
  else if (action==='more') {localLimit+=50;local=localMatches.slice(0,localLimit);draw();}
  else if (action==='retry') fetchPage(start);
  input.focus();
 }
 function key(e) {
  if (composing || e.isComposing || e.keyCode===229) return false;
  if (e.key==='Escape') {e.preventDefault();close();return true;}
  if (e.key==='Tab') {
   const controls=Array.from(panel.querySelectorAll('input,button'));
   const edge=e.shiftKey?controls[0]:controls.at(-1);
   if (e.target===edge) {e.preventDefault();(e.shiftKey?controls.at(-1):controls[0]).focus();return true;}
  }
  if (e.target!==input) return false;
  if (e.key==='Enter') {e.preventDefault();choose(selected);return true;}
  if (e.key!=='ArrowDown' && e.key!=='ArrowUp') return false;
  e.preventDefault();
  selected=Math.max(0,Math.min(local.length+remote.length-1,selected+(e.key==='ArrowDown'?1:-1)));
  list.querySelector('[aria-selected="true"]')?.setAttribute('aria-selected','false');
  const button=list.querySelector('[data-row="'+selected+'"]');
  button?.setAttribute('aria-selected','true'); button?.scrollIntoView({block:'nearest'});
  return true;
 }
 panel.addEventListener('click',click);
 input.addEventListener('compositionstart',()=>{composing=true;cancel();});
 input.addEventListener('compositionend',()=>{composing=false;refresh();});
 input.addEventListener('input',e=>{if (!composing && !e.isComposing) refresh();});
 refresh(); input.focus();
 return {previous,key,dispose(){cancel();panel.removeEventListener('click',click);panel.replaceChildren();}};
}
