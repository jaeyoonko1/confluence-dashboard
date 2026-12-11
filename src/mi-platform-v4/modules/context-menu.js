/* 메뉴를 열 때 현재 화면에 있는 명령만 수집한다. */
function miMoreButton(){
 return '<button type="button" class="btn ghost sm mi-more" aria-label="상황별 메뉴" aria-haspopup="menu" title="상황별 메뉴 (Shift+F10)">⋯</button>';
}
function installContextMenu(host,noteItems,toast,composing){
 'use strict';
 let menu=null,session,previous,hoverRow;
 const floating=document.createElement('button');
 floating.type='button';floating.className='btn ghost sm mi-more';floating.textContent='⋯';
 floating.setAttribute('aria-label','상황별 메뉴');floating.setAttribute('aria-haspopup','menu');
 floating.title='상황별 메뉴 (Shift+F10)';
 floating.style.cssText='position:fixed;z-index:5;background:var(--surface)';
 function clearMore(){floating.remove();hoverRow=null;}
 function showMore(e){
  if(menu||e.target===floating)return;
  const row=e.target.closest('tr,.rw,.wpr,.srw,article');
  if(row===hoverRow)return;
  clearMore();
  if(!row||row.closest('.jr,thead')||row.querySelector('.mi-more')||
     !(row.matches('[data-a],[data-group]')||row.querySelector(controls)))return;
  hoverRow=row;
  const rect=row.getBoundingClientRect();
  floating.style.right=Math.max(4,document.documentElement.clientWidth-rect.right+4)+'px';
  floating.style.top=Math.max(0,rect.top)+'px';
  (row.closest('dialog[open]')||host).append(floating);
 }
 host.addEventListener('pointerover',showMore);
 host.addEventListener('focusin',showMore);
 host.addEventListener('pointerleave',()=>{if(!menu&&document.activeElement!==floating)clearMore();});
 host.addEventListener('scroll',clearMore,true);
 window.addEventListener('hashchange',clearMore);
 window.addEventListener('resize',clearMore);
 const controls='button[data-a],button[data-grid],.srw button[data-field],.srw button[data-detail]';
 function native(target){
  return target.closest('input,textarea,select')||
   (target.isContentEditable&&target.closest('[contenteditable]')===document.activeElement);
 }
 function close(restore){
  if(!menu)return;
  session.abort();menu.remove();menu=null;
  if(restore&&previous?.isConnected)previous.focus({preventScroll:true});
 }
 function items(target){
  const result=[],seen=new Set();
  const add=(label,run,shortcut)=>result.push({label,run,shortcut});
  function control(node,label){
   if(!node||node.matches('.mi-more')||seen.has(node)||node.disabled||node.closest('[hidden],[inert]')||
      node.dataset.a?.startsWith('toast:')||!node.getClientRects().length)return;
   seen.add(node);
   label=label||node.getAttribute('aria-label')||node.title||node.textContent.trim();
   if(label)add(label,()=>{if(node.isConnected)node.click();},{palette:'Ctrl+K',newmenu:'N',shortcuts:'?',capture:'Ctrl+Shift+K'}[node.dataset.a]);
  }
  function copy(label,value){
   if(value)add(label,async()=>{try{await navigator.clipboard.writeText(value);}catch(error){toast('복사 실패 · '+error.message);}});
  }
  const link=target.closest('a[href]'),img=target.closest('img');
  if(link){
   if(['http:','https:','mailto:'].includes(link.protocol))add('링크 열기',()=>window.open(link.href,'_blank','noopener,noreferrer'));
   copy('링크 주소 복사',link.href);
  }
  if(img&&!img.matches('.jimg'))copy('이미지 주소 복사',img.currentSrc||img.src);
  const cell=target.closest('td,th'),table=target.closest('table');
  if(cell)copy('셀 값 복사',cell.innerText);
  if(table)add('표 복사',async()=>{
   const text=Array.from(table.rows,r=>Array.from(r.cells,c=>c.innerText).join('\t')).join('\n');
   try{await navigator.clipboard.writeText(text);}catch(error){toast('복사 실패 · '+error.message);}
  });
  if(cell?.matches('.jtab [data-r]')){
   const select=cell.closest('.jx').querySelector('.jtable-op');
   for(const option of select.options)if(option.value)add(option.text,()=>{
    if(!cell.classList.contains('jtable-selected'))cell.focus();
    select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));
   });
  }
  if(target.closest('.jl')){noteItems(target,add);return result;}
  const section=target.closest('[data-node],[data-ob-journal]')?.querySelector('[data-obs="source"]');
  if(section){
   add('원본: Confluence / 로컬',()=>section.click());
   add('팀에 공유',()=>host.dispatchEvent(new CustomEvent('mi-share-toggle',{detail:section.dataset.key})));
  }
  const action=target.closest('[data-a],[data-grid]');
  const row=target.closest('tr,.rw,.wpr,.srw,article,.card');
  function rowControl(node){
   const field=node?.closest('td');
   const heading=field?.closest('table')?.tHead?.rows[0]?.cells[field.cellIndex];
   control(node,node?.matches('.grid-cell')&&heading?heading.textContent+' 편집':null);
  }
  if(action){
   if(action.matches('.ni,.card,.wpr')&&action.dataset.a)control(action,(action.title||action.querySelector('.lb')?.textContent||'상세')+' 열기');
   else if(action.matches('button'))rowControl(action);
   else control(action,'상세 열기');
   if(action.dataset.a?.startsWith('go:')){
    const url=new URL(location.href);url.hash='/'+action.dataset.a.slice(3);
    copy('화면 링크 복사',url.href);
   }
  }
  if(row){
   if(row.matches('.srw[data-group]'))control(row,row.getAttribute('aria-expanded')==='true'?'그룹 접기':'그룹 펼치기');
   const selector=row.matches('.card:not(article)')?':scope > .h2 button[data-a],:scope > .acts button[data-a]':controls;
   row.querySelectorAll(selector).forEach(rowControl);
  }
  const widget=target.closest('[data-wid]');
  if(widget){
   widget.querySelectorAll('.wg-bar button[data-a]').forEach(node=>control(node));
   control(host.querySelector('[data-a="wedit"]'),widget.matches('.ed')?'위젯 편집 완료':'위젯 배치 편집');
  }
  if(!result.length){
   const dialog=target.closest('[role="dialog"],dialog');
   if(!dialog)control(host.querySelector('[data-a="palette"]'),'검색 또는 명령');
   if(!result.length)add('메뉴 닫기',()=>{});
  }
  return result;
 }
 function open(e,keyboard,trigger){
  const target=trigger===floating?hoverRow:trigger?.closest('.jl,.rw,tr,.srw')||e.target;
  if(!target?.isConnected){clearMore();return;}
  if(e.isComposing||e.keyCode===229||composing()||native(target)||(!keyboard&&e.shiftKey)){close(false);return;}
  e.preventDefault();
  if(menu?.contains(target))return;
  close(false);previous=document.activeElement;
  const actions=items(target);
  menu=document.createElement('div');menu.className='note-popup mi-context';
  menu.setAttribute('role','menu');menu.setAttribute('aria-label','상황별 메뉴');
  for(const action of actions){
   const button=document.createElement('button');button.type='button';button.tabIndex=-1;
   button.setAttribute('role','menuitem');button.textContent=action.label;
   if(action.shortcut){
    const hint=document.createElement('kbd');hint.className='kbd';hint.textContent=action.shortcut;
    hint.setAttribute('aria-hidden','true');button.append(' ',hint);
    button.setAttribute('aria-label',action.label);
   }
   button.onclick=event=>{event.stopPropagation();close(true);if(target.isConnected)action.run();};
   menu.append(button);
  }
  (target.closest('dialog[open]')||host).append(menu);
  const rect=(trigger||target).getBoundingClientRect();
  const size=menu.getBoundingClientRect();
  menu.style.left=Math.max(0,Math.min(keyboard?rect.left:e.clientX,document.documentElement.clientWidth-Math.ceil(size.width)))+'px';
  menu.style.top=Math.max(0,Math.min(keyboard?rect.bottom:e.clientY,innerHeight-Math.ceil(size.height)))+'px';
  menu.firstElementChild?.focus({preventScroll:true});
  session=new AbortController();
  const options={capture:true,signal:session.signal};
  document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target))close(false);},options);
  document.addEventListener('focusin',event=>{if(!menu.contains(event.target))close(false);},options);
  window.addEventListener('resize',()=>close(true),options);
  window.addEventListener('hashchange',()=>close(false),options);
 }
 // Chromium은 contextmenu 전에 오른쪽 버튼으로 편집기에 포커스를 준다.
 host.addEventListener('mousedown',e=>{
  if(e.button===2&&!e.shiftKey&&!native(e.target)&&e.target.isContentEditable&&!composing())e.preventDefault();
 },true);
 host.addEventListener('click',e=>{
  const trigger=e.target.closest('.mi-more');
  if(trigger){e.stopImmediatePropagation();open(e,true,trigger);}
 },true);
 host.addEventListener('contextmenu',e=>open(e,false,e.target.closest('.mi-more')));
 host.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229||composing())return;
  if(e.key==='ContextMenu'||(e.key==='F10'&&e.shiftKey)){open(e,true,e.target.closest('.mi-more'));return;}
  if(!menu?.contains(e.target))return;
  const buttons=Array.from(menu.children),i=buttons.indexOf(document.activeElement);
  if(e.key==='Escape')close(true);
  else if(e.key==='Tab'){close(true);return;}
  else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
   buttons[next].focus();
  }else return;
  e.preventDefault();e.stopImmediatePropagation();
 },true);
}
