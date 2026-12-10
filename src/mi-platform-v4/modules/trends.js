/* 제품별 주간 관측값과 일정은 서로 다른 저장 항목으로 병합한다. */
(function () {
 'use strict';
 const day = 86400000;
 let rows = [], status = 'idle', selected, draft, undo, busy = false;
 const actual = r => r.total ? Math.round(100 * r.ready / r.total) : null;
 const pct = n => n == null ? '—' : n + '%';
 const productKey = p => p.key || p.id;
 const stamp = date => Date.parse(date + 'T00:00:00Z');
 const iso = time => new Date(time).toISOString().slice(0, 10);
 function monday(date) {
  const time = stamp(date);
  return iso(time - (new Date(time).getUTCDay() + 6) % 7 * day);
 }
 function today() {
  const d = new Date();
  return iso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
 }
 function button(c, command, label, attrs = '') {
  return '<button class="btn sm"' + c.A(c.action(command)) + attrs + '>' + c.esc(label) + '</button>';
 }
 function chart(c, weeks, milestones) {
  const dates = weeks.concat(milestones).map(r => stamp(r.date)).sort((a,b) => a-b);
  if (!dates.length) return '<p class="t3">주간 기록이나 마일스톤을 추가하면 그래프에 표시됩니다.</p>';
  const first = dates[0], span = dates[dates.length-1] - first;
  const x = date => span ? 45 + 590 * (stamp(date)-first)/span : 340;
  const y = n => 136 - n * 1.04;
  let svg = '<svg viewBox="0 0 680 164" width="100%" style="display:block;max-height:208px" role="img" aria-label="주별 계획과 실제 셋업률 및 마일스톤" fill="currentColor" font-size="11">';
  for (const n of [0, 25, 50, 75, 100]) {
   svg += '<text x="37" y="'+(y(n)+4)+'" text-anchor="end">'+n+'%</text><path stroke="var(--sep)" d="M45 '+y(n)+'h590"/>';
  }
  for (const m of milestones) {
   const pos = x(m.date);
   svg += '<g><title>'+c.esc(m.date+' · '+m.name)+'</title><path d="M'+pos+' 21V136" stroke="var(--orange)" stroke-dasharray="2 4"/><text x="'+pos+'" y="19" text-anchor="middle" fill="var(--orange-t)">◆</text></g>';
  }
  for (const plan of [true, false]) {
   let path = '', dots = '', prev;
   const color = plan ? 'var(--text-3)' : 'var(--blue)';
   for (const r of weeks) {
    const value = plan ? r.plan : actual(r);
    if (value == null) { prev = null; continue; }
    const pos = x(r.date), height = y(value);
    path += (prev && stamp(r.date)-stamp(prev) === 7*day ? 'L' : 'M')+pos+' '+height;
    dots += '<circle cx="'+pos+'" cy="'+height+'" r="'+(plan?4:2.7)+'" fill="'+(plan?'var(--surface)':color)+'" stroke="'+color+'"><title>'+c.esc(r.date+' · '+(plan?'계획 ':'실제 ')+pct(value))+'</title></circle>';
    prev = r.date;
   }
   svg += '<path fill="none" stroke="'+color+'" stroke-width="2" '+(plan?'stroke-dasharray="5 3"':'')+' d="'+path+'"/>'+dots;
  }
  const ticks = span ? [first, dates[dates.length-1]] : [first];
  for (const t of ticks) svg += '<text x="'+x(iso(t))+'" y="158" text-anchor="middle">'+iso(t)+'</text>';
  return svg+'</svg>';
 }
 function field(c, key, label, type, attrs = '') {
  return '<label>'+label+' <input class="in" name="'+key+'" type="'+type+'" value="'+c.esc(draft[key] ?? '')+'" '+attrs+'></label>';
 }
 function editor(c) {
  const week = draft.kind === 'week';
  return '<div data-trend-editor class="row-f" style="flex-wrap:wrap;padding:4px 0">'+
   field(c,'date',week?'기준 주':'일정일','date')+
   (week ? field(c,'plan','계획 %','number','min="0" max="100" style="width:64px"')+
    field(c,'ready','PRP 연동 이상','number','min="0" style="width:72px"')+
    field(c,'total','필요 포인트','number','min="0" style="width:72px"') :
    field(c,'name','마일스톤 이름','text','maxlength="120"'))+
   (draft.conflict ? '<span>다른 사용자가 변경했습니다. 초안을 확인하고 닫아 주세요.</span>' : button(c,'save','저장'))+button(c,'cancel',draft.conflict?'초안 닫기':'취소')+'</div>';
 }
 async function load(c) {
  status = 'loading';
  try { rows = await c.load(); status = 'ready'; }
  catch { status = 'error'; }
  c.render(true);
 }
 function render(c) {
  if (!listening) { document.addEventListener('input', rememberInput); listening=true; }
  const products = c.products();
  const p = products.find(p => productKey(p) === selected) || products[0];
  if (p) selected = productKey(p);
  let html = '<div class="hd"><div><h1>제품별 셋업률 추이</h1><p>주간 계획과 실제 · PRP 연동 이상 ÷ 필요한 MI 포인트'+(c.plain?'':' · 합성 데이터 미리보기')+'</p></div></div>';
  if (status === 'idle') load(c);
  if (status !== 'ready') return html + (status === 'error' ? button(c,'reload','다시 불러오기') : '주간 기록을 불러오는 중…');
  if (!p) return html+'<div class="card">제품을 가져오면 주간 셋업률을 기록할 수 있습니다.</div>';
  const items = rows.filter(r => r.product === selected).sort((a,b) => a.date.localeCompare(b.date));
  const weeks = items.filter(r => r.kind === 'week'), milestones = items.filter(r => r.kind === 'milestone');
  html += '<div class="row-f" style="flex-wrap:wrap;margin-bottom:var(--gap)">'+products.map((v,i) =>
   button(c,'product/'+i,(v.name||v.id)+(v.source?' · '+v.source:''),' aria-pressed="'+(v===p)+'"'+(draft||busy?' disabled':''))).join('')+'</div>';
  html += '<div class="card"><div class="h2">셋업률 <span class="t3">점선 계획 · 실선 실제 · ◆ 마일스톤</span></div>'+chart(c,weeks,milestones)+'</div>';
  for (const kind of ['week','milestone']) {
   const week = kind === 'week', list = week ? weeks.slice().reverse() : milestones;
   html += '<div class="card" style="margin-top:var(--gap)"><div class="h2">'+(week?'주간 스냅샷':'마일스톤')+
    '<span class="sp"></span>'+button(c,'new/'+kind,week?'이번 주 기록':'마일스톤 추가',draft||busy?' disabled':'')+'</div>';
   const editing = draft && draft.kind === kind && draft.product === selected;
   if (editing && !list.some(r=>r.id===draft.original)) html += editor(c);
   for (const r of list) {
    if (editing && draft.original === r.id) { html += editor(c); continue; }
    const attr = busy||draft?' disabled':'';
    const edit = 'edit/'+r.id;
    html += '<div class="row-f" style="flex-wrap:wrap;border-top:1px solid var(--sep);padding:3px 0">'+button(c,edit,r.date,attr+' data-field-name="date"')+
     (week ? button(c,edit,'계획 '+pct(r.plan),attr+' data-field-name="plan"')+button(c,edit,'실제 '+pct(actual(r))+' ('+r.ready+'/'+r.total+')',attr+' data-field-name="ready"') :
      button(c,edit,r.name,attr+' data-field-name="name"'))+'<span class="sp"></span>'+button(c,'delete/'+r.id,'삭제',attr)+'</div>';
   }
   if (!list.length && !editing) html += '<span class="t3">등록된 '+(week?'주간 기록이':'마일스톤이')+' 없습니다.</span>';
   html += '</div>';
  }
  if (undo && undo.product === selected && !draft) html += button(c,'undo','되돌리기',busy?' disabled':'');
  return html;
 }
 // 조합 중에는 DOM을 교체하지 않고, 입력 중인 값을 보관한다.
 let listening=false;
 function rememberInput(e) {
  if (draft && e.target.closest?.('[data-trend-editor]') && e.target.name) draft[e.target.name] = e.target.value;
 }
 async function action(c, cmd, node) {
  if (busy) return;
  if (cmd === 'reload') return load(c);
  const sep = cmd.indexOf('/'), op = sep<0?cmd:cmd.slice(0,sep), key = cmd.slice(sep+1);
  const p = c.products().find(p => productKey(p) === selected);
  if (!p) return;
  const r = rows.find(r => r.id === key && r.product === selected);
  let put = [], del = [], previous;
  if (op === 'product') selected = productKey(c.products()[Number(key)]);
  else if (op === 'cancel') draft = null;
  else if (op === 'edit' && r) draft = {...r, original:r.id};
  else if (op === 'new') {
   const date = key==='week'?monday(today()):today();
   const existing = rows.find(r => r.product === selected && r.kind === key && r.date === date);
   const points = c.pts(p.id);
   draft = key==='week' && existing ? {...existing,original:existing.id} :
    {kind:key,product:selected,date,plan:p.imported?p.setupPlan:p.plan,ready:points.filter(pt=>pt.stage>=4).length,total:points.length,name:''};
  } else if (op === 'save' && draft && !draft.conflict) {
   const d = draft;
   if (!/^\d{4}-\d\d-\d\d$/.test(d.date) || !Number.isFinite(stamp(d.date)) || iso(stamp(d.date))!==d.date) return c.toast('유효한 날짜를 입력해 주세요');
   let item = {product:selected,kind:d.kind,date:d.date};
   previous = rows.find(r => r.id === d.original);
   if (d.kind === 'week') {
    const ready = Number(d.ready), total = Number(d.total), plan = d.plan==null||d.plan===''?null:Number(d.plan);
    if ([d.ready,d.total].includes('') || !Number.isSafeInteger(ready) || !Number.isSafeInteger(total) || ready<0 || total<ready ||
        (plan!==null && (!Number.isFinite(plan)||plan<0||plan>100))) return c.toast('포인트 수와 계획 범위(0~100%)를 확인해 주세요');
    const date = monday(d.date), id = JSON.stringify([selected,date]);
    if (id!==d.original && rows.some(r=>r.id===id)) return c.toast('이미 기록된 주입니다. 해당 주의 칸을 눌러 수정해 주세요');
    Object.assign(item,{id,date,ready,total,plan});
   } else {
    const name = d.name.trim();
    if (!name) return c.toast('마일스톤 이름을 입력해 주세요');
    Object.assign(item,{id:d.original||'m-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),name});
   }
   if (previous && previous.id!==item.id) del=[previous.id];
   put=[item];
  } else if (op==='delete' && r) { previous=r; del=[r.id]; }
  else if (op==='undo' && undo) { put=undo.put; del=undo.del; }
  if (!put.length && !del.length) {
   c.render(true);
   if (draft && (op==='edit' || op==='new')) {
    const fieldName=node?.dataset.fieldName || (draft.kind==='week'?'plan':'name');
    const input=document.querySelector('[data-trend-editor] [name="'+fieldName+'"]');
    if (input) { input.focus(); if (input.type!=='date') input.select(); }
   }
   return;
  }
  busy=true;
  c.render(true);
  const panel=document.querySelector('[data-trend-editor]');
  if(panel) panel.querySelectorAll('button,input').forEach(el=>el.disabled=true);
  try {
   rows=await c.save(put,del);
   undo=op==='undo'?null:{product:selected,put:previous?[previous]:[],del:put.filter(v=>v.id!==previous?.id).map(v=>v.id)};
   draft=null;
  } catch (error) {
   if (/항목이 변경/.test(error.message)) {
    // 최신 행을 확인한 뒤에만 새 편집을 시작한다. 충돌한 초안은 복사할 수 있다.
    try { rows=await c.load(); undo=null; if(draft) draft.conflict=true; }
    catch { status='error'; }
   }
  } finally { busy=false; c.render(true); }
 }
 MI_MODULES.register({id:'trends',label:'셋업률 추이',icon:'overview',render,action});
})();
