/* 개인 속성의 배열 순서는 본문 순서다. 기존 줄에는 원본 위치로 같은 식별자를 부여한다. */
var MI_NOTE = (function () {
 function id(){return Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-');}
 function legacy(line,i){return Object.assign({d:0,b:0,m:'',t:'',uid:'old-'+i},line);}
 function same(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  var keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
 }
 function rows(base,local,remote,key,resolve){
  var bm=new Map(base.map(x=>[key(x),x])),lm=new Map(local.map(x=>[key(x),x])),rm=new Map(remote.map(x=>[key(x),x]));
  var moved=local.filter(x=>bm.has(key(x))).map(key);
  var localOrder=!same(moved,base.map(key).filter(k=>lm.has(k)));
  var primary=localOrder?local:remote,secondary=localOrder?remote:local,keys=new Set(primary.map(key));
  var inserts=new Map(),after=null;
  secondary.forEach(x=>{var k=key(x);if(keys.has(k)){after=k;return;}
   if(!inserts.has(after))inserts.set(after,[]);inserts.get(after).push(k);
  });
  var order=(inserts.get(null)||[]).concat(primary.flatMap(x=>[key(x),...(inserts.get(key(x))||[])]));
  return order.flatMap(k=>{
   var b=bm.get(k),l=lm.get(k),r=rm.get(k);
   if(same(l,r)||same(b,r))return l?[l]:[];
   if(same(l,b))return r?[r]:[];
   return resolve(l,r,k,b);
  });
 }
 function merge(base,local,remote,choose){
  var out={...remote};
  for(var name of new Set([...Object.keys(local),...Object.keys(remote)])){
   var b=base[name],l=local[name],r=remote[name];
   if(l===r||b===r){if(l===undefined)delete out[name];else out[name]=l;continue;}
   if(b===l)continue;
   if(name==='jr'){
    var B=JSON.parse(b||'{}'),L=JSON.parse(l||'{}'),R=JSON.parse(r||'{}'),docs=Object.create(null);
    for(var day of new Set([...Object.keys(L),...Object.keys(R)])){
     if(same(L[day],R[day])||same(B[day],R[day])){if(L[day])docs[day]=L[day];continue;}
     if(same(B[day],L[day])){if(R[day])docs[day]=R[day];continue;}
     var merged=rows((B[day]||[]).map(legacy),(L[day]||[]).map(legacy),(R[day]||[]).map(legacy),x=>x.uid,(left,right,k,old)=>{
      const table=MI_TABLE.combine(old,left,right,same);return table?[table]:choose(day,left,right);
     });
     if(merged.length||(L[day]&&R[day]))docs[day]=merged;
    }
    out[name]=JSON.stringify(docs);
   }else if(name==='tseq')out[name]=String(Math.max(Number(l)||0,Number(r)||0));
   else out[name]=JSON.stringify(rows(JSON.parse(b||'[]'),JSON.parse(l||'[]'),JSON.parse(r||'[]'),x=>x.id,(left,right,k,old)=>{
    var item={...right};for(var prop of Object.keys(left||{}))if(!right||!same(left[prop],old?.[prop]))item[prop]=left[prop];
    return [item];
   }));
  }
  // 한쪽에서 노트를 삭제했지만 편집한 본문을 보관하기로 한 경우 트리에서도 복구한다.
  if(out.jr&&(local.noteTree||remote.noteTree)){
   var content=JSON.parse(out.jr),tree=JSON.parse(out.noteTree||'[]'),known=new Set(tree.map(n=>n.id));
   for(var node of [...JSON.parse(local.noteTree||'[]'),...JSON.parse(remote.noteTree||'[]')]){
    if(!known.has(node.id)&&content[node.id]?.length){tree.push(node);known.add(node.id);}
   }
   for(var entry of tree)if(entry.parent&&!known.has(entry.parent)&&!Object.hasOwn(content,entry.parent))entry.parent='';
   out.noteTree=JSON.stringify(tree);
  }
  return out;
 }
 function groups(lines){
  var cols=[];
  lines.forEach((line,i)=>{if(!i||line.col)cols.push({start:i,width:Math.min(10000,Math.max(1,Number(line.col)||50)),items:[]});cols.at(-1).items.push(i);});
  return cols;
 }
 return {id:id,legacy:legacy,merge:merge,groups:groups};
})();

function installNoteTools(host,S,api){
 var histories=new Map(),attachments=new Map(),selection=null,anchor=null,drag=null,busy=false,menu=null,copied=null;
 function open(day){
  if(!histories.has(day))histories.set(day,{past:[],now:JSON.stringify(S.jr[day]),future:[]});
 }
 function record(){
  var jr=host.querySelector('.jr');if(!jr||busy)return;
  var day=jr.dataset.day;open(day);
  var h=histories.get(day),next=JSON.stringify(S.jr[day]);
  if(next!==h.now){h.past.push(h.now);if(h.past.length>80)h.past.shift();h.now=next;h.future=[];}
 }
 function undo(jr,redo){
  var day=jr.dataset.day;record();var h=histories.get(day),from=redo?h.future:h.past;
  if(!from.length)return;
  (redo?h.past:h.future).push(h.now);S.jr[day]=JSON.parse(from.pop());
  S.jr[day].forEach(l=>{if(attachments.has(l.img?.k)){l.img.n=attachments.get(l.img.k);delete l.img.k;delete l.img.err;}});
  h.now=JSON.stringify(S.jr[day]);clear();api.refresh(jr,0,0);
 }
 function clear(){selection=null;CSS.highlights?.delete('note-range');}
 function editor(jr,i){return jr.querySelector('.jl[data-i="'+i+'"] .jt');}
 function point(el,n){
  var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),t;
  while((t=w.nextNode())){if(n<=t.length)return [t,n];n-=t.length;}return [el,el.childNodes.length];
 }
 function range(el,start,end){
  var r=document.createRange();r.setStart(...point(el,start));r.setEnd(...point(el,end));return r;
 }
 function at(el,node,offset){
  var r=document.createRange();r.selectNodeContents(el);
  if(el.contains(node))r.setEnd(node,offset);
  return {i:+el.closest('.jl').dataset.i,n:r.toString().length};
 }
 function mousePoint(el,e){
  var r=document.caretRangeFromPoint(e.clientX,e.clientY);
  return at(el,r?.startContainer,r?.startOffset);
 }
 function selected(jr){return selection&&selection.jr===jr&&jr.isConnected;}
 function parts(jr){
  if(!selected(jr))return [];
  var {a,b}=selection;if(a.i>b.i)[a,b]=[b,a];
  return Array.from(jr.querySelectorAll('.jl')).map(row=>{
   var i=+row.dataset.i,el=row.querySelector('.jt');
   if(i<a.i||i>b.i)return null;
   return {i,el,r:el?range(el,i===a.i?a.n:0,i===b.i?b.n:el.textContent.length):null};
  }).filter(Boolean);
 }
 function select(jr,a,b){
  clear();if(a.i===b.i||!editor(jr,a.i)||!editor(jr,b.i))return;
  selection={jr,a,b};if(CSS.highlights)CSS.highlights.set('note-range',new Highlight(...parts(jr).map(p=>p.r).filter(Boolean)));
 }
 function textLines(jr){
  return parts(jr).map(p=>{
   var l={...S.jr[jr.dataset.day][p.i]};delete l.uid;delete l.col;
   if(p.r)api.read(l,p.r.cloneContents());return l;
  });
 }
 function replacement(jr){
  var list=parts(jr),first=list[0],last=list.at(-1);
  var head=first.r.cloneRange(),tail=last.r.cloneRange();
  head.collapse(true);head.setStart(first.el,0);tail.collapse(false);tail.setEnd(last.el,last.el.childNodes.length);
  var prefix={},suffix={};api.read(prefix,head.cloneContents());api.read(suffix,tail.cloneContents());
  return {list,first,prefix,suffix};
 }
 function replace(jr,insert,plan){
  var {list,first,prefix,suffix}=plan||replacement(jr),lines=S.jr[jr.dataset.day];
  var added=insert.length?insert.map(l=>({...l,uid:MI_NOTE.id()})):[{t:''}];
  added[0]={...lines[first.i],...added[0],uid:lines[first.i].uid};
  function concat(target,left,right){
   target.t=left.t+right.t;
   if(left.rich||right.rich)target.rich=(left.rich||MI_RICH.escape(left.t))+(right.rich||MI_RICH.escape(right.t));else delete target.rich;
  }
  concat(added[0],prefix,insert[0]||{t:''});var end=added.at(-1),off=end.t.length;concat(end,{...end},suffix);
  for(var p of list.slice().reverse())lines.splice(p.i,1);
  lines.splice(first.i,0,...added);clear();api.refresh(jr,first.i+added.length-1,off);
 }
 function format(jr,op,value){
  if(!selected(jr))return false;
  var {a,b}=selection,items=parts(jr),lines=S.jr[jr.dataset.day];
  busy=true;
  function activate(p){p.el.focus();var sel=getSelection();sel.removeAllRanges();sel.addRange(p.r);}
  try{
   items=items.filter(p=>p.el&&!p.r.collapsed);
   var toggle=['bold','italic','underline','strikeThrough'].includes(op);
   var turnOn=toggle&&!items.every(p=>{activate(p);return document.queryCommandState(op);});
   for(var p of items){
    activate(p);if(toggle&&document.queryCommandState(op)===turnOn)continue;
    if(turnOn&&['underline','strikeThrough'].includes(op)){
     var wrap=document.createElement(op==='underline'?'u':'s');wrap.appendChild(p.r.extractContents());p.r.insertNode(wrap);
    }else document.execCommand(op,false,value);
    api.read(lines[p.i],p.el);
   }
  }
  finally{busy=false;}
  api.refresh(jr,a.i,a.n);select(host.querySelector('.jr'),a,b);return true;
 }
 function layout(jr,i,op){
  var lines=S.jr[jr.dataset.day],cols=MI_NOTE.groups(lines).map(c=>({w:c.width,rows:c.items.map(n=>lines[n])}));
  var line=lines[i],index=cols.findIndex(c=>c.rows.includes(line)),col=cols[index],pos=col.rows.indexOf(line);
  var direction=op.endsWith('Left')?-1:1,next=cols[index+direction];
  if(op==='column'){
   var moved=pos?col.rows.splice(pos):[{t:'',b:0,d:0,m:'',uid:MI_NOTE.id()}];
   cols.splice(index+1,0,{w:50,rows:moved});line=moved[0];
  }else if(op==='mergeColumn'){
   if(cols.length===1)return;var left=index?index-1:0;cols[left].rows.push(...cols[left+1].rows);cols.splice(left+1,1);
  }else if(!next)return;
  else if(op.startsWith('column'))[cols[index],cols[index+direction]]=[next,col];
  else {next.rows.push(...col.rows.splice(pos,1));if(!col.rows.length)cols.splice(index,1);}
  var result=cols.flatMap(c=>{c.rows.forEach(l=>delete l.col);if(cols.length>1)c.rows[0].col=c.w;return c.rows;});
  S.jr[jr.dataset.day]=result;clear();api.refresh(jr,result.indexOf(line),0);
 }
 function command(jr,i,op){
  if(['column','columnLeft','columnRight','lineLeft','lineRight','mergeColumn'].includes(op)){layout(jr,i,op);return true;}
  if(!selected(jr))return false;
  var lines=S.jr[jr.dataset.day],items=parts(jr),{a,b}=selection;
  var first=lines[items[0].i];
  if(!['heading','number','bullet','indent','outdent','mark','done','h0','h1','h2','h3'].includes(op))return false;
  var marks=['','todo','done','star','urg'],mark=marks[(marks.indexOf(first.m)+1)%marks.length],active=!!first[{heading:'h',number:'number',bullet:'b'}[op]],done=first.m==='done';
  items.forEach(p=>{var l=lines[p.i];
   if(op==='heading')l.h=active?0:1;
   if(/^h[0-3]$/.test(op))l.h=Number(op[1]);
   if(op==='number'||op==='bullet'){l.number=op==='number'&&!active;l.b=op==='bullet'&&!active?1:0;}
   if(op==='indent'||op==='outdent')l.d=Math.max(0,Math.min(4,(l.d||0)+(op==='indent'?1:-1)));
   if(op==='mark'||op==='done'){l.m=op==='mark'?mark:done?'todo':'done';api.sync(l);}
  });
  api.refresh(jr,a.i,a.n);select(host.querySelector('.jr'),a,b);return true;
 }
 host.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  var el=e.target.closest('.jt'),jr=e.target.closest('.jr'),divider=e.target.closest('.note-divider');
  if(divider){
   var col=divider.parentElement,prev=col.previousElementSibling;
   var w=prev.getBoundingClientRect().width,total=w+col.getBoundingClientRect().width,x=e.clientX;
   var lines=S.jr[jr.dataset.day],l=lines[+prev.dataset.start],r=lines[+col.dataset.start],weight=(l.col||50)+(r.col||50);
   divider.setPointerCapture(e.pointerId);e.preventDefault();
   divider.onpointermove=ev=>{var frac=Math.min(.85,Math.max(.15,(w+ev.clientX-x)/total));prev.style.flexGrow=weight*frac;col.style.flexGrow=weight*(1-frac);};
   divider.onpointerup=()=>{l.col=+prev.style.flexGrow;r.col=+col.style.flexGrow;api.refresh(jr);};
   return;
  }
  if(!el){if(!e.target.closest('.jtb,.note-popup'))clear();return;}
  var pos=mousePoint(el,e);
  if(e.shiftKey&&anchor?.jr===jr&&anchor.pos.i!==pos.i){e.preventDefault();select(jr,anchor.pos,pos);return;}
  clear();anchor={jr,pos};drag=anchor;
 });
 document.addEventListener('pointermove',e=>{
  if(!drag||!(e.buttons&1))return;var el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.jt');
  if(!el||el.closest('.jr')!==drag.jr)return;
  var pos=mousePoint(el,e);if(pos.i!==drag.pos.i){getSelection().removeAllRanges();select(drag.jr,drag.pos,pos);}
 });
 document.addEventListener('pointerup',()=>{drag=null;});
 document.addEventListener('keydown',e=>{
  var k=e.key.toLowerCase();
  if(S.view!=='notes'||!(e.ctrlKey||e.metaKey)||e.altKey||!['z','y'].includes(k)||api.composing()||e.isComposing||e.keyCode===229)return;
  if(e.target.closest('.jr,dialog,input,textarea,select,[contenteditable],.modal,.sheet'))return;
  if(e.target!==document.body&&!host.contains(e.target))return;
  var jr=host.querySelector('.jr');if(jr){e.preventDefault();e.stopImmediatePropagation();undo(jr,k==='y'||e.shiftKey);}
 },true);
 host.addEventListener('keydown',e=>{
  var jr=e.target.closest('.jr');if(!jr||api.composing()||e.isComposing||e.keyCode===229)return;
  var ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase(),el=e.target.closest('.jt');
  function stop(){e.preventDefault();e.stopImmediatePropagation();}
  if(ctrl&&!e.altKey&&['z','y'].includes(k)){stop();undo(jr,k==='y'||e.shiftKey);return;}
  if(!el)return;
  var editors=Array.from(jr.querySelectorAll('.jt')),s=getSelection();
  if(ctrl&&k==='a'&&editors.length>1){stop();select(jr,{i:+editors[0].closest('.jl').dataset.i,n:0},{i:+editors.at(-1).closest('.jl').dataset.i,n:editors.at(-1).textContent.length});return;}
  if(e.shiftKey&&['arrowup','arrowdown'].includes(k)){
   var a=selected(jr)?selection.a:at(el,s.anchorNode,s.anchorOffset),b=selected(jr)?selection.b:a;
   var target=editors[editors.indexOf(editor(jr,b.i))+(k==='arrowup'?-1:1)];
   if(target){stop();var next={i:+target.closest('.jl').dataset.i,n:Math.min(b.n,target.textContent.length)};select(jr,a,next);}
   return;
  }
  if(!selected(jr))return;
  if(['delete','backspace','enter'].includes(k)&&!ctrl){stop();replace(jr,k==='enter'?[{t:''},{t:''}]:[]);return;}
  if(ctrl&&e.altKey&&/^[0-3]$/.test(k)){stop();command(jr,selection.a.i,'h'+k);return;}
  if(!ctrl&&k.startsWith('arrow'))clear();
 },true);
 host.addEventListener('beforeinput',e=>{
  var jr=e.target.closest('.jr');if(jr&&selected(jr)&&!busy&&!e.isComposing&&e.inputType==='insertText'){e.preventDefault();replace(jr,[{t:e.data||''}]);}
 },true);
 var composition=null;
 host.addEventListener('compositionstart',e=>{
  var jr=e.target.closest('.jr');if(!selected(jr))return;
  var i=+e.target.closest('.jl').dataset.i;
  composition={jr,i,original:{...S.jr[jr.dataset.day][i]},plan:replacement(jr)};
 });
 function endComposition(e){
  if(composition){
   var {jr,i,original,plan}=composition;composition=null;
   if(jr.isConnected){S.jr[jr.dataset.day][i]=original;
    if(e.data)replace(jr,[{t:e.data}],plan);else {clear();api.refresh(jr,i,0);}
   }
  }else record();
 }
 for(var type of ['copy','cut'])host.addEventListener(type,e=>{
  var jr=e.target.closest('.jr');if(!selected(jr))return;var rows=textLines(jr);
  e.clipboardData.setData('text/plain',rows.map(l=>l.t).join('\n'));
  copied={token:MI_NOTE.id(),rows};e.clipboardData.setData('application/x-mi-note-selection',copied.token);
  e.clipboardData.setData('text/html',rows.map(l=>'<div>'+(l.rich||MI_RICH.escape(l.t))+'</div>').join(''));
  e.preventDefault();if(e.type==='cut')replace(jr,[]);
 });
 host.addEventListener('paste',e=>{
  var jr=e.target.closest('.jr');if(!jr)return;
  if(copied&&e.clipboardData.getData('application/x-mi-note-selection')===copied.token){
   var el=e.target.closest('.jt');
   if(!selected(jr)&&el){
    var s=getSelection(),r=s.rangeCount?s.getRangeAt(0):null;
    if(r&&el.contains(r.commonAncestorContainer))selection={jr,a:at(el,r.startContainer,r.startOffset),b:at(el,r.endContainer,r.endOffset)};
   }
   if(selected(jr)){e.preventDefault();e.stopImmediatePropagation();replace(jr,copied.rows);return;}
  }
  if(!selected(jr))return;
  e.preventDefault();e.stopImmediatePropagation();busy=true;
  try{replace(jr,[]);document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:e.clipboardData,bubbles:true,cancelable:true}));}finally{busy=false;record();}
 },true);
 function closeMenu(){if(menu){menu.remove();menu=null;}}
 function imageDialog(jr,i){
  var line=S.jr[jr.dataset.day][i],img=jr.querySelector('.jl[data-i="'+i+'"] img');if(!img)return;
  var dialog=document.createElement('dialog');dialog.className='note-photo';
  dialog.innerHTML='<div class="note-photo-view"><img></div><form method="dialog"><button type="button" name="zoom">두 배 확대</button> <label>설명 <input name="caption"></label> <label>표시 폭(px) <input name="width" type="number" min="48" max="1600"></label> <button type="button" name="rotate">오른쪽 회전</button> <button value="ok">적용</button> <button value="cancel" formnovalidate>닫기</button></form>';
  dialog.querySelector('img').src=img.src;var f=dialog.querySelector('form');
  f.elements.caption.value=line.img.caption||'';f.elements.width.value=line.img.width||Math.max(48,Math.round(img.width));
  var preview=dialog.querySelector('img'),turns=0;
  f.elements.zoom.onclick=()=>{
   var zoom=preview.classList.toggle('zoom');preview.style.width=zoom?preview.naturalWidth*2+'px':'';
   f.elements.zoom.textContent=zoom?'화면에 맞춤':'두 배 확대';
  };
  f.elements.rotate.onclick=()=>{
   if(!preview.complete||!preview.naturalWidth)return;
   try{var canvas=document.createElement('canvas');canvas.width=preview.naturalHeight;canvas.height=preview.naturalWidth;
    var ctx=canvas.getContext('2d');ctx.translate(canvas.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(preview,0,0);
    preview.src=canvas.toDataURL('image/jpeg',.95);turns=(turns+1)%4;
   }catch(error){api.toast('사진을 회전하지 못했어요 · '+error.message);}
  };
  host.append(dialog);f.onsubmit=e=>{
   if(e.submitter?.value==='ok'&&jr.isConnected){
    if(turns){var k=MI_NOTE.id();try{localStorage.setItem('mi4img.'+k,preview.src);}catch(error){e.preventDefault();api.toast('편집 사진 저장 실패 · '+error.message);return;}line.img={k};}
    line.img.caption=f.elements.caption.value;line.img.width=Number(f.elements.width.value)||320;api.refresh(jr);if(turns)api.upload();
   }
  };dialog.onclose=()=>dialog.remove();dialog.showModal();
 }
 host.addEventListener('click',e=>{var img=e.target.closest('.jimg');if(img)imageDialog(img.closest('.jr'),+img.closest('.jl').dataset.i);});
 host.addEventListener('contextmenu',e=>{
  var row=e.target.closest('.jl');if(!row)return;e.preventDefault();closeMenu();
  var jr=row.closest('.jr'),i=+row.dataset.i;
  menu=document.createElement('div');menu.className='note-popup';menu.setAttribute('role','menu');
  var link=e.target.closest('.jt a[href]'),ops=[['굵게','bold'],['제목','heading'],['들여쓰기','indent'],['열 추가','column']];
  if(link)ops.push(['링크 주소 복사','copyLink'],['링크 해제','unlink']);
  if(jr.querySelector('.note-columns'))ops.push(['열을 왼쪽으로','columnLeft'],['열을 오른쪽으로','columnRight'],['줄을 왼쪽 열로','lineLeft'],['줄을 오른쪽 열로','lineRight'],['인접 열 병합','mergeColumn']);
  if(row.querySelector('.jimg'))ops.push(['사진 확대·편집','photo']);
  for(let [label,op] of ops){var btn=document.createElement('button');btn.textContent=label;btn.onmousedown=ev=>ev.preventDefault();btn.onclick=async ()=>{
   closeMenu();
   if(op==='photo')imageDialog(jr,i);
   else if(op==='copyLink'){try{await navigator.clipboard.writeText(link.href);}catch(error){api.toast('주소 복사 실패 · '+error.message);}}
   else if(op==='unlink'){link.replaceWith(...link.childNodes);api.read(S.jr[jr.dataset.day][i],editor(jr,i));api.refresh(jr,i,0);}
   else api.op(jr,i,op,0);
  };menu.append(btn);}
  host.append(menu);menu.style.left=Math.max(0,Math.min(e.clientX,innerWidth-menu.offsetWidth))+'px';menu.style.top=Math.max(0,Math.min(e.clientY,innerHeight-menu.offsetHeight))+'px';
 });
 document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))closeMenu();},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();clear();}});
 return {forget:days=>days.forEach(day=>histories.delete(day)),record,open,selected,format,command,endComposition,uploaded:(k,n)=>attachments.set(k,n),reset:()=>{clear();histories.clear();}};
}
