/* 편집 가능한 결함 사례. 이미지 원본은 사내 페이지 첨부로 보관한다. */
(function () {
 'use strict';
 const labels = {title:'제목', product:'제품', step:'스텝', doi:'DOI', lot:'Lot·웨이퍼',
  equipment:'검출 설비', symptom:'증상', method:'분석 방법', analysis:'분석 결과',
  category:'원인 분류', cause:'원인', action:'조치', result:'조치 결과', status:'상태', date:'날짜'};
 const required = ['title','product','step','doi'];
 const columns = ['title','product','step','doi','method','cause','action','status'];
 const facets = ['product','step','doi','method','category'];
 const longFields = ['symptom','analysis','cause','action','result'];
 let rows = [], phase = 'initial', view = 'gallery', filters = {}, query = '', undo, busy = false;
 const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(16).padStart(8,'0')).join('');
 function button(c, key, label, cls='btn sm') {
  return '<button type="button" class="'+cls+'"'+c.A(c.action(key))+'>'+c.esc(label)+'</button>';
 }
 async function load(c) {
  phase = 'loading';
  try { rows = await c.load(); phase = 'ready'; }
  catch { phase = 'error'; } // 공용 저장소가 오류 원문을 표시한다.
  c.render(true);
 }
 function imageUrl(c, file, thumb) {
  const name = thumb ? file.thumb : file.original;
  if (c.hosted) return MI_STORE.attUrl(name);
  return /^data:image\/(png|jpeg|webp);base64,/i.test(name) ? name : '';
 }
 function gallery(c, list) {
  return '<div class="csg">'+list.map(r => {
   const photo = r.images[0];
   return '<button class="card" style="text-align:left"'+c.A(c.action('open:'+r.id))+'>'+
    (photo ? '<img loading="lazy" style="width:100%;height:110px;object-fit:contain" alt="'+c.esc(photo.label)+'" src="'+c.esc(imageUrl(c,photo,true))+'">' : '')+
    '<div class="row-f"><span class="chip c-case">'+c.esc(r.doi)+'</span><span class="t3">'+c.esc(r.method)+' · 이미지 '+r.images.length+'장</span></div><b>'+c.esc(r.title)+'</b><div>'+c.esc(r.product+' · '+r.step)+'</div><div class="t2">'+c.esc(r.cause||'원인 미기록')+'</div><small>'+c.esc(r.status+' · '+r.date)+'</small></button>';
  }).join('')+'</div>';
 }
 function table(c,list) {
  return '<div class="card flush" style="overflow:auto"><table class="tbl"><thead><tr><th>사례</th>'+
   columns.map(k=>'<th>'+labels[k]+'</th>').join('')+'</tr></thead><tbody>'+list.map(r=>
    '<tr><td>'+button(c,'open:'+r.id,'열기')+'</td>'+columns.map(k=>'<td>'+button(c,'cell:'+r.id+':'+k,r[k]||'입력','btn ghost sm')+'</td>').join('')+'</tr>'
   ).join('')+'</tbody></table></div>';
 }
 function matrix(c,list) {
  const counts = new Map(), dois = [...new Set(list.map(r=>r.doi))].sort();
  for (const r of list) {
   if (!counts.has(r.product)) counts.set(r.product,new Map());
   const m=counts.get(r.product);
   m.set(r.doi,(m.get(r.doi)||0)+1);
  }
  return '<div class="card flush" style="overflow:auto"><table class="tbl"><thead><tr><th>제품 × DOI</th>'+dois.map(d=>'<th>'+c.esc(d)+'</th>').join('')+'</tr></thead><tbody>'+
   Array.from(counts,([p,m])=>'<tr><th>'+c.esc(p)+'</th>'+dois.map(d=>'<td>'+(m.has(d)?button(c,'pair:'+JSON.stringify([p,d]),m.get(d)):'0')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function render(c) {
  if (phase==='initial') load(c);
  const head='<div class="hd"><div><h1>결함 사례 DB</h1><p>'+ (c.plain?'제품·스텝·DOI별 사례':'합성 미리보기 · 브라우저에 저장')+'</p></div><div class="acts">'+
   (phase==='ready' ? (undo?button(c,'undo','되돌리기'):'')+button(c,'new','사례 등록','btn pri'):'')+'</div></div>';
  if (phase!=='ready') return head+(phase==='error'?button(c,'reload','다시 불러오기'):'사례 불러오는 중…');
  const match=(r,skip)=>facets.every(k=>k===skip||!filters[k]||r[k]===filters[k]) &&
   ['title','cause','lot','equipment'].some(k=>(r[k]||'').toLowerCase().includes(query.toLowerCase()));
  const list=rows.filter(r=>match(r));
  const bar='<div class="card csbar"><div class="row-f"><input aria-label="사례 검색" placeholder="제목·원인·Lot·설비" value="'+c.esc(query)+'">'+button(c,'search','검색')+
   '<span class="sp"></span><div class="seg">'+Object.entries({gallery:'갤러리',table:'표',matrix:'제품 × DOI'}).map(([k,v])=>'<button aria-pressed="'+(view===k)+'"'+c.A(c.action('view:'+k))+'>'+v+'</button>').join('')+'</div><span>'+list.length+'건</span></div>'+
   facets.map(k=>{
    const counts=new Map();
    rows.filter(r=>match(r,k)&&r[k]).forEach(r=>counts.set(r[k],(counts.get(r[k])||0)+1));
    if (!counts.size&&!filters[k]) return '';
    return '<div class="csf"><span class="t3 csl">'+labels[k]+'</span>'+['',...new Set([...counts.keys(),filters[k]].filter(Boolean))].map(v=>'<button class="chip" aria-pressed="'+((filters[k]||'')===v)+'"'+c.A(c.action('filter:'+JSON.stringify([k,v])))+'>'+c.esc(v||'전체')+(v?' '+(counts.get(v)||0):'')+'</button>').join('')+'</div>';
   }).join('')+'</div>';
  return head+bar+(list.length ? (view==='matrix'?matrix:view==='table'?table:gallery)(c,list) :
   '<div class="card t3">'+(rows.length?'조건에 맞는 사례가 없습니다.':'아직 등록된 사례가 없습니다.')+'</div>');
 }
 function field(c,k,r) {
  const attr=' name="'+k+'" aria-label="'+labels[k]+'"'+(required.includes(k)?' required':'');
  if (k==='status') return '<select'+attr+'>'+['초안','검토','확정'].map(s=>'<option'+(s===r[k]?' selected':'')+'>'+s+'</option>').join('')+'</select>';
  if (longFields.includes(k)) return '<textarea rows="2"'+attr+'>'+c.esc(r[k])+'</textarea>'+(k==='symptom'?MI_WRITING.tpl('case'):'');
  return '<input'+attr+(k==='date'?' type="date"':'')+' value="'+c.esc(r[k])+'">';
 }
 async function persist(c,before,after,remember=true) {
  const id=(before||after).id;
  if (JSON.stringify(rows.find(r=>r.id===id)||null)!==JSON.stringify(before)) {
   c.toast('사례가 변경됐습니다. 최신 내용을 열어 확인해 주세요.'); return false;
  }
  try { rows=await c.save(after?[after]:[],after?[]:[id]); }
  catch {
   try { rows=await c.load(); } catch { phase='error'; }
   return false;
  }
  undo=remember?{before,after}:null;
  c.render(true);
  return true;
 }
 function dataUrl(blob) {
  return new Promise((resolve,reject)=>{
   const reader=new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=()=>reject(reader.error); reader.readAsDataURL(blob);
  });
 }
 async function attachment(c,file) {
  const sig=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const ext=sig[0]===0xff&&sig[1]===0xd8&&sig[2]===0xff?'jpeg':[137,80,78,71,13,10,26,10].every((n,i)=>sig[i]===n)?'png':
   String.fromCharCode(...sig.slice(0,4))==='RIFF'&&String.fromCharCode(...sig.slice(8,12))==='WEBP'?'webp':'';
  if (!ext||file.size>25*1024*1024) throw Error('25MB 이하 PNG·JPEG·WebP 이미지를 선택해 주세요.');
  const original=file.slice(0,file.size,'image/'+ext);
  const bitmap=await createImageBitmap(original), canvas=document.createElement('canvas');
  const ratio=Math.min(1,480/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio)); canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height); bitmap.close();
  const thumb=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if (!thumb) throw Error('썸네일 생성에 실패했습니다.');
  const name='case-'+uid();
  return {label:file.name,original:c.hosted?await MI_STORE.attach(original,name+'.'+ext):await dataUrl(original),
   thumb:c.hosted?await MI_STORE.attach(thumb,name+'-thumb.png'):await dataUrl(thumb)};
 }
 function editor(c,before) {
  const r=before||{id:'DC-'+uid(),status:'초안',date:new Date().toLocaleDateString('sv-SE'),images:[]};
  c.openModal('<div class="m-h"><h2>'+(before?'사례 상세':'사례 등록')+'</h2></div><form class="m-b" data-case-form><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 10px">'+
   Object.keys(labels).map(k=>'<label style="display:grid">'+labels[k]+field(c,k,r)+'</label>').join('')+'</div><div class="row-f" style="flex-wrap:wrap">'+
   r.images.map((p,i)=>'<div><button type="button" data-case-image="'+i+'" aria-label="'+c.esc(p.label+' 크게 보기')+'"><img width="80" alt="" src="'+c.esc(imageUrl(c,p,true))+'"></button><label><input type="checkbox" name="remove" value="'+i+'">제외</label></div>').join('')+
   '</div><label>이미지 첨부 (최대 40장)<input type="file" multiple accept="image/png,image/jpeg,image/webp"></label></form><div class="m-f">'+(before?button(c,'delete','삭제'):'')+
   '<span class="sp"></span><button class="btn"'+c.A('closemodal')+'>닫기</button><button class="btn pri" type="button" data-case-save>저장</button></div>', modal=>{
    const form=modal.querySelector('form'),save=modal.querySelector('[data-case-save]'),cache=new Map();
    form.querySelectorAll('[data-case-image]').forEach(button=>{
     button.onclick=()=>{
      const photo=r.images[Number(button.dataset.caseImage)], dialog=document.createElement('dialog');
      dialog.innerHTML='<div class="row-f"><b>'+c.esc(photo.label)+'</b><span class="sp"></span><button type="button" class="btn sm">닫기</button></div><img style="max-width:85vw;max-height:75vh;object-fit:contain" alt="'+c.esc(photo.label)+'" src="'+c.esc(imageUrl(c,photo,false))+'">';
      dialog.querySelector('button').onclick=()=>dialog.close();
      dialog.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation();};
      dialog.onclose=()=>dialog.remove();
      form.append(dialog);dialog.showModal();
     };
    });
    const product=form.elements.product, step=form.elements.step;
    function suggest(input,values) {
     const id='case-options-'+input.name;
     let dl=form.querySelector('#'+id);
     if (!dl) {dl=document.createElement('datalist');dl.id=id;form.append(dl);input.setAttribute('list',id);}
     dl.innerHTML=values.map(v=>'<option value="'+c.esc(v)+'"></option>').join('');
    }
    suggest(product,c.products().map(p=>p.id));
    const steps=()=>suggest(step,c.pts(product.value).map(p=>p.code));
    steps();product.onchange=steps;
    form.onsubmit=e=>e.preventDefault();
    save.onclick=async()=>{
     if (busy||!form.reportValidity()) return;
     const next={...r};
     for (const k of Object.keys(labels)) next[k]=form.elements[k].value.trim();
     if (required.some(k=>!next[k])) return c.toast('제목·제품·스텝·DOI를 입력해 주세요.');
     next.images=r.images.filter((_,i)=>!form.querySelector('[name="remove"][value="'+i+'"]:checked'));
     const files=Array.from(form.querySelector('[type="file"]').files);
     if (next.images.length+files.length>40) return c.toast('이미지는 사례당 최대 40장입니다.');
     busy=true;save.disabled=true;form.inert=true;
     try {
      for (const f of files) {
       if (!cache.has(f)) cache.set(f,await attachment(c,f));
       next.images.push(cache.get(f));
      }
      if (await persist(c,before,next) && save.isConnected) c.closeModal();
     } catch(e) {c.toast('이미지 저장 실패 · '+e.message);}
     finally {busy=false;save.disabled=false;form.inert=false;}
    };
    const del=modal.querySelector('[data-a="mod:cases:delete"]');
    if (del) del.onclick=async e=>{
     e.stopPropagation();if(busy)return;busy=true;
     try {if(await persist(c,before,null)) c.closeModal();} finally {busy=false;}
    };
   });
 }
 function editCell(c,row,k,node) {
  const td=node.parentElement;
  td.innerHTML=field(c,k,row)+'<button class="btn sm" type="button">저장</button>';
  const input=td.firstElementChild;input.focus();
  async function commit() {
   if (busy||!input.reportValidity()) return;
   const value=input.value.trim();
   if (!value&&required.includes(k)) return c.toast(labels[k]+' 값을 입력해 주세요.');
   busy=true;input.disabled=true;
   try {await persist(c,row,{...row,[k]:value});} finally {busy=false;input.disabled=false;}
  }
  td.lastElementChild.onclick=commit;
  input.onkeydown=e=>{
   if (e.isComposing||e.keyCode===229) return;
   if (e.key==='Escape') {e.stopPropagation();c.render(true);}
   if (e.key==='Enter'&&!e.shiftKey) {e.preventDefault();commit();}
  };
 }
 MI_MODULES.register({id:'cases',label:'결함 사례 DB',icon:'target',render,
  async action(c,value,node) {
   if (busy) return;
   const i=value.indexOf(':'), op=i<0?value:value.slice(0,i), arg=value.slice(i+1);
   if (op==='reload') return load(c);
   if (op==='new') return editor(c,null);
   if (op==='open') return editor(c,rows.find(r=>r.id===arg));
   if (op==='undo'&&undo) {
    busy=true;try {await persist(c,undo.after,undo.before,false);} finally {busy=false;}return;
   }
   if (op==='cell') {
    const [id,k]=arg.split(':');return editCell(c,rows.find(r=>r.id===id),k,node);
   }
   if (op==='pair') {const [product,doi]=JSON.parse(arg);filters={...filters,product,doi};view='gallery';}
   if (op==='filter') {const [k,v]=JSON.parse(arg);filters[k]=v;}
   if (op==='search') query=node.parentElement.querySelector('input').value.trim();
   if (op==='view') view=arg;
   c.render(true);
  }
 });
})();
