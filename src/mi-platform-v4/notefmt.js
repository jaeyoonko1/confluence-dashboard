/* 개인 노트의 파일/클립보드 경계. 외부 HTML은 inert template 안에서만 읽는다. */
var MI_NOTEFMT=(function(){
'use strict';
const esc=MI_RICH.escape;
function fragment(html){const box=document.createElement('template');box.innerHTML=html;return box.content;}
function line(t=''){return {d:0,b:0,m:'',t};}
function inline(row){return row.rich?MI_RICH.clean(row.rich):esc(row.t);}
function setBody(row,html){
 const clean=MI_RICH.clean(html);
 row.t=fragment(clean).textContent;
 if(clean!==esc(row.t))row.rich=clean;
 return row;
}
function filename(s,used){
 const base=String(s).replace(/[\\/:*?"<>|\x00-\x1f]/g,'').trim().replace(/[. ]+$/,'')||'이름 없음';
 if(!used)return base;
 const ext=/\.[^.]+$/.exec(base)?.[0]||'',stem=base.slice(0,base.length-ext.length);
 let name=base,n=2;while(used.has(name.toLowerCase()))name=stem+' ('+(n++)+')'+ext;
 used.add(name.toLowerCase());return name;
}
function hash(s){let h=2166136261;for(const b of new TextEncoder().encode(s))h=Math.imul(h^b,16777619);return (h>>>0).toString(16).padStart(8,'0');}
const keys=['mi_id','mi_page','mi_ver','mi_order','mi_src','mi_hash','mi_exported','tags'];
function header(meta){return '---\n'+keys.filter(k=>meta[k]!=null).map(k=>k+': '+(k==='mi_src'&&['conf','local'].includes(meta[k])?meta[k]:JSON.stringify(meta[k]))).join('\n')+'\n---\n';}
function splitHeader(text){
 const match=/^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text),meta={};
 if(match)for(const entry of match[1].split('\n')){
  const part=/^(\w+):\s*(.*?)\s*$/.exec(entry);
  if(!part||!keys.includes(part[1]))continue;
  const v=part[2].startsWith('"')?part[2]:part[2].replace(/\s+#.*$/,'');
  try{meta[part[1]]=JSON.parse(v);}catch{meta[part[1]]=part[1]==='tags'?v.replace(/^\[|\]$/g,'').split(/,\s*/):v;}
 }
 return {meta,body:match?text.slice(match[0].length):text};
}
const syntax={strong:'**',em:'*',s:'~~',mark:'=='};
function mdNode(n){
 if(n.nodeType===3)return n.data.replace(/[\\*<>]/g,'\\$&').replace(/~~|==/g,pair=>'\\'+pair[0]+'\\'+pair[1]).replace(/\]\(/g,'\\](');
 const body=Array.from(n.childNodes,mdNode).join(''),tag=n.localName;
 if(syntax[tag])return syntax[tag]+body+syntax[tag];
 if(tag==='a')return '['+body+']('+n.href.replace(/[()]/g,c=>c==='('? '%28':'%29')+')';
 if(tag==='span'&&n.style.backgroundColor){
  const inner=n.style.color?'<span style="color:'+n.style.color+'">'+body+'</span>':body;
  return '=='+inner+'==';
 }
 if(tag==='u')return '<u>'+body+'</u>';
 if(tag==='span')return '<span style="'+esc(n.getAttribute('style'))+'">'+body+'</span>';
 return body;
}
function mdInline(s){
 const tokens=[];
 function token(html){tokens.push(html);return '\x00'+(tokens.length-1)+'\x00';}
 let body=s.replace(/\x00/g,'').replace(/\\(.)/g,(_,c)=>token(esc(c)))
  .replace(/<\/?u>|<\/span>|<span style="(?:color:[#\w(),.% ;]+|font-weight:normal);?">/gi,v=>token(v));
 body=esc(body).replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/gi,(_,label,url)=>'<a href="'+url+'">'+label+'</a>')
 .replace(/\*\*\*([^*]+)\*\*\*/g,'<strong><em>$1</em></strong>').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
 .replace(/\*([^*]+)\*/g,'<em>$1</em>').replace(/~~(.+?)~~/g,'<s>$1</s>').replace(/==(.+?)==/g,'<mark>$1</mark>');
 return body.replace(/\x00(\d+)\x00/g,(_,i)=>tokens[i]);
}
const marks={todo:'☐',done:'☑',star:'★',urg:'❗'};
function markdown(rows){
 return rows.map(r=>{
  const indent='\t'.repeat(r.d||0);
  if(r.tb){
   const table=r.tb.map(row=>'| '+row.map(c=>c.replace(/\\/g,'\\\\').replace(/\|/g,'\\|')).join(' | ')+' |');
   table.splice(1,0,'| '+r.tb[0].map(()=>'---').join(' | ')+' |');return table.map(s=>indent+s).join('\n');
  }
  if(r.img)return indent+'![[MI/첨부/'+filename(r.img.n||r.img.name||r.img.k)+']]';
  let body=Array.from(fragment(inline(r)).childNodes,mdNode).join('');
  body=body.replace(/^ +/,spaces=>'\\ '+spaces.slice(1));
  const id=r.t.match(/\bT-\d+\b/);
  const prefix=r.m?'- '+({todo:'[ ]',done:'[x]',star:'★',urg:'❗'}[r.m])+' ':r.number?'1. ':r.b||r.d?'- ':'';
  if(!r.h&&/^(?:#{1,6} |[-+] |\d+\. |!\[\[|---$|\||\[[ xX]\] |★ |❗ )/.test(body))body='\\'+body;
  const losses=(r.d&&!r.b&&!r.number&&!r.m?'b':'')+(/background-color:/i.test(r.rich||'')?'h':'');
  const shape=r.m&&r.b?' <!--mi-bullet-->':'';
  return indent+prefix+(r.h?'#'.repeat(r.h)+' ':'')+body+shape+(losses?' <!--mi-loss:'+losses+'-->':'')+(r.m&&id?' ^'+id[0].toLowerCase():'');
 }).join('\n');
}
function cells(s){
 const result=[];let value='',escaped=false;
 for(const ch of s.trim().slice(1,-1)){
  if(escaped){value+=ch;escaped=false;}
  else if(ch==='\\')escaped=true;
  else if(ch==='|'){result.push(value.trim());value='';}
  else value+=ch;
 }
 result.push(value.trim());return result;
}
function parseMarkdown(text){
 const {meta,body}=splitHeader(text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'));
 const raw=body.split('\n'),rows=[],loss={bullet:0,highlight:0};
 for(let i=0;i<raw.length;i++){
  const [,space,rest]=/^([ \t]*)(.*)$/.exec(raw[i]);let s=rest;
  const r=line();r.d=Math.min(4,Math.floor(space.replace(/\t/g,'    ').length/4));
  const image=/^!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/.exec(s);
  if(image){r.img={n:image[1].split('/').pop()};r.attachment=image[1];}
  else if(/^\|.*\|$/.test(s)&&/^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(raw[i+1]||'')){
   r.tb=[cells(s)];i++;while(i+1<raw.length&&/^\s*\|.*\|\s*$/.test(raw[i+1]))r.tb.push(cells(raw[++i]));
  }else{
   const block=/\s+\^(t-\d+)$/i.exec(s);
   if(block)s=s.slice(0,-block[0].length);
   s=s.replace(/ <!--mi-loss:(b?h?)-->$/,(_,flags)=>{if(flags.includes('b'))loss.bullet++;if(flags.includes('h'))loss.highlight++;return '';});
   const combined=s.endsWith(' <!--mi-bullet-->');if(combined)s=s.slice(0,-' <!--mi-bullet-->'.length);
   const list=/^([-+*]|\d+\.)\s+/.exec(s);
   if(list){s=s.slice(list[0].length);if(/\d/.test(list[1]))r.number=true;else r.b=1;}
   const flag=/^(\[[ xX]\]|★|❗)\s+/.exec(s);
   if(flag){r.m=flag[1]==='[ ]'?'todo':flag[1].startsWith('[')?'done':flag[1]==='★'?'star':'urg';r.b=+combined;s=s.slice(flag[0].length);}
   if(r.d&&!list){r.b=1;loss.bullet++;}
   const h=/^(#{1,6})\s+/.exec(s);if(h){r.h=Math.min(3,h[1].length);s=s.slice(h[0].length);}
   if(block){
    if(!r.m)s+=block[0];
    else if(!s.toUpperCase().includes(block[1].toUpperCase()))s+=' → '+block[1].toUpperCase();
   }
   if(/background-color\s*:/i.test(s)){loss.highlight++;s=s.replace(/<span style="background-color:[^"]+">([^<]*)<\/span>/gi,'==$1==');}
   setBody(r,mdInline(s));
  }
  rows.push(r);
 }
 return {meta,rows,loss,bodyHash:hash(body)};
}
function toHTML(rows,imageUrl){
 const doc=fragment('').ownerDocument,root=doc.createElement('div'),lists=[];
 for(const r of rows){
  const d=r.d||0,list=!!(d||r.b||r.number||r.m);
  let parent=root;
  if(list){
   lists.length=Math.min(lists.length,d+1);
   for(let i=0;i<=d;i++){
    const type=i===d&&r.number?'ol':'ul';
    if(!lists[i]||(i===d&&lists[i].localName!==type)){
     lists[i]=doc.createElement(type);
     if(i){const prev=lists[i-1];if(!prev.lastElementChild)prev.append(doc.createElement('li'));prev.lastElementChild.append(lists[i]);}
     else root.append(lists[i]);
    }
   }
   parent=doc.createElement('li');lists[d].append(parent);
   if(r.m&&r.b)parent.dataset.miBullet='1';
   if(!r.b&&!r.number){parent.style.listStyle='none';}
  }else lists.length=0;
  const block=doc.createElement(r.h?'h'+r.h:'p');
  if(r.tb){const table=doc.createElement('table');for(const row of r.tb){const tr=table.insertRow();for(const c of row)tr.insertCell().textContent=c;}parent.append(table);}
  else if(r.img){const im=doc.createElement('img');im.alt=r.img.n||r.img.name||r.img.k;im.setAttribute('src',imageUrl?.(r.img)||im.alt);parent.append(im);}
  else{block.innerHTML=(marks[r.m]?marks[r.m]+' ':'')+inline(r);parent.append(block);}
 }
 return root.innerHTML;
}
function oneNote(html){return Array.from(fragment(html).querySelectorAll('meta[name]')).some(n=>n.name.toLowerCase()==='generator'&&/Microsoft OneNote/i.test(n.content));}
function taskIcon(n){return /to[\s-]?do|할 일/i.test(n.alt+' '+n.title);}
function fromHTML(html){
 const rows=[];
 function visit(nodes,depth=0,list='',bullet=true){
  let run=[];
  function flush(){if(run.length&&run.some(n=>n.nodeType===1||n.textContent.trim()))emit(run);run=[];}
  function emit(group,h=0,tag=''){
   const box=fragment('').ownerDocument.createElement('div');group.forEach(n=>box.append(n.cloneNode(true)));
   const r=line();r.d=Math.min(4,depth);r.b=+(list==='ul'&&bullet);if(list==='ol')r.number=true;if(h)r.h=h;
   const check=box.querySelector('input[type=checkbox]');if(check)tag=check.checked?'done':'todo';
   for(const icon of box.querySelectorAll('img[alt],img[title]')){
    if(taskIcon(icon)){tag=/completed|checked|완료/i.test(icon.alt+' '+icon.title)?'done':'todo';icon.remove();}
   }
   const marker=/^\s*([☐☑☒★❗])\s*/.exec(box.textContent);
   if(marker){
    const walk=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);let left=marker[0].length,n;
    while(left&&(n=walk.nextNode())){const take=Math.min(left,n.length);n.deleteData(0,take);left-=take;}
    tag={ '☐':'todo','☑':'done','☒':'done','★':'star','❗':'urg'}[marker[1]];
   }
   if(tag){r.m=tag;r.b=+(bullet==='marked');}
   rows.push(setBody(r,box.innerHTML));
  }
  for(const n of nodes){
   const name=n.localName;
   if(['head','meta','title','style','script','link'].includes(name))continue;
   if(name==='ul'||name==='ol'){flush();for(const li of n.children)visit(li.childNodes,list?depth+1:depth,name,li.dataset.miBullet==='1'?'marked':li.style.listStyle!=='none'&&n.style.listStyle!=='none');}
   else if(name==='table'){
    flush();rows.push(Object.assign(line(),{d:Math.min(4,depth),tb:Array.from(n.rows,tr=>Array.from(tr.cells,c=>c.textContent))}));
    visit(Array.from(n.querySelectorAll('img')).filter(im=>!taskIcon(im)),depth);
   }
   else if(name==='img'&&taskIcon(n))run.push(n);
   else if(name==='img'){flush();const src=n.getAttribute('src');if(src)rows.push(Object.assign(line(),{img:{n:n.alt||src.split('/').pop()},attachment:src}));}
   else if(name==='br'){flush();}
   else if(/^(p|div|section|body|html|h[1-6])$/.test(name)){
    flush();if(n.querySelector('p,div,ul,ol,table,br,h1,h2,h3')||Array.from(n.querySelectorAll('img')).some(im=>!taskIcon(im)))visit(n.childNodes,depth,list,bullet);
    else emit(Array.from(n.childNodes),/^h\d$/.test(name)?Math.min(3,+name[1]):0,/mso-list:\s*(?:l\d+.*)?(?:to do|todo)|mso-(?:one-)?note-tag:\s*[^;]*(?:to do|todo)/i.test(n.getAttribute('style')||'')?'todo':'');
   }else if(name&&n.querySelector('img')&&!['svg','script','style','template','object','iframe'].includes(name)){flush();visit(n.childNodes,depth,list,bullet);}
   else run.push(n);
  }flush();
 }
 visit(fragment(html).childNodes);return rows;
}
function imageURL(img){return img.u||(img.k&&localStorage.getItem('mi4img.'+img.k))||(img.n&&MI_STORE.attUrl(img.n));}
async function copy(rows){
 const html=toHTML(rows,imageURL),plain=rows.map(r=>r.tb?r.tb.map(c=>c.join('\t')).join('\n'):r.img?r.img.n||'이미지':(marks[r.m]?marks[r.m]+' ':'')+r.t).join('\n');
 await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})]);
}
function fileStem(name){return filename(name.replace(/\.(?:md|mht|mhtml)$/i,''));}
function asset(path,files,base=''){
 const clean=s=>s.replace(/\\/g,'/').replace(/^\.\//,'');
 const name=clean(path),matches=files.filter(f=>{
  const p=clean(f.webkitRelativePath||f.name);
  return p===name||p===base+name||p.endsWith('/'+name)||(!f.webkitRelativePath&&f.name===name.split('/').pop());
 });
 if(matches.length!==1)throw Error('첨부 경로를 확인해 주세요 · '+path);
 return matches[0];
}
function validDate(s){return /^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().startsWith(s);}
function dayKey(date,journal){
 if(!validDate(date))throw Error('일지 날짜를 확인해 주세요');
 const [y,m,d]=date.split('-').map(Number);
 const year=new Date().getFullYear();
 const existing=Object.keys(journal).find(key=>{
  const parts=/^(?:(\d{4})-)?(\d{1,2})\/(\d{1,2})$/.exec(key);
  return parts&&Number(parts[1]||year)===y&&+parts[2]===m&&+parts[3]===d;
 });
 return existing||(y===year?'':y+'-')+m+'/'+d;
}
async function readFiles(files){
 const pages=[];
 const paths=files.map(f=>f.webkitRelativePath||f.name);
 const allowed=files.filter((f,i)=>!f.webkitRelativePath||/(?:^|\/)MI\//.test(paths[i]));
 for(const [i,f] of files.entries()){
  const path=paths[i];
  if(f.webkitRelativePath&&!/(?:^|\/)MI\//.test(path))continue;
  if(/(?:^|\/)할일\.md$/i.test(path)||/(?:^|\/)MI\/(?:첨부|보관)\//.test(path))continue;
  if(/\.mht(?:ml)?$/i.test(path)){pages.push(...await mht(f));continue;}
  if(!/\.md$/i.test(path))continue;
  const page=parseMarkdown((await f.text()).replace(/\r?\n$/,''));page.title=fileStem(f.name);
  for(const row of page.rows)if(row.attachment)row.file=asset(row.attachment,allowed,path.slice(0,path.lastIndexOf('/')+1));
  pages.push(page);
 }
 if(!pages.length)throw Error('가져올 Markdown 또는 MHT 페이지가 없어요');
 return pages;
}
function mimeParts(raw){
 const result=[];
 function read(part){
  const sep=part.indexOf('\n\n');if(sep<0)throw Error('MHT 머리와 본문을 구분할 수 없어요');
  const fields={};
  for(const s of part.slice(0,sep).replace(/\n[ \t]+/g,' ').split('\n')){
   const i=s.indexOf(':');if(i>0)fields[s.slice(0,i).toLowerCase()]=s.slice(i+1).trim();
  }
  const type=fields['content-type']||'',payload=part.slice(sep+2);
  if(/^multipart\//i.test(type)){
   const match=/boundary\s*=\s*(?:"([^"]+)"|([^;\s]+))/i.exec(type);
   if(!match)throw Error('MHT 경계가 없어요');
   const marker='--'+(match[1]||match[2]);let chunk=null;
   for(const rawLine of payload.split('\n')){
    const s=rawLine.trimEnd();
    if(s===marker||s===marker+'--'){
     if(chunk)read(chunk.join('\n'));
     if(s.endsWith('--')&&s!==marker)return;
     chunk=[];
    }else if(chunk)chunk.push(rawLine);
   }
   throw Error('MHT 끝 경계가 없어요');
  }
  const encoding=(fields['content-transfer-encoding']||'').toLowerCase();
  let binary=payload;
  if(encoding==='base64')binary=atob(payload.replace(/\s/g,''));
  if(encoding==='quoted-printable')binary=payload.replace(/=\n/g,'').replace(/=([\da-f]{2})/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)));
  result.push({type:type.split(';')[0].toLowerCase(),charset:(/charset=["']?([^;"'\s]+)/i.exec(type)||[])[1]||'utf-8',location:fields['content-location']||'',cid:(fields['content-id']||'').replace(/^<|>$/g,''),bytes:Uint8Array.from(binary,c=>c.charCodeAt(0))});
 }
 read(raw.replace(/\r\n/g,'\n'));return result;
}
async function mht(file){
 const bytes=new Uint8Array(await file.arrayBuffer()),chunks=[];
 for(let i=0;i<bytes.length;i+=8192)chunks.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
 const parts=mimeParts(chunks.join('')),pages=[];
 function resolve(s,base){try{return new URL(s,base||'file:///').href;}catch{return s;}}
 for(const part of parts.filter(p=>p.type==='text/html')){
  const html=new TextDecoder(part.charset).decode(part.bytes),rows=fromHTML(html);
  for(const row of rows.filter(r=>r.attachment)){
   const ref=row.attachment;
   const img=parts.find(p=>/^image\/(png|jpeg|gif|webp|bmp)$/.test(p.type)&&
    ((p.cid&&ref==='cid:'+p.cid)||(p.location&&resolve(ref,resolve(part.location))===resolve(p.location,resolve(part.location)))));
   if(!img)throw Error('MHT 안에서 이미지를 찾지 못했어요 · '+ref);
   row.file=new File([img.bytes],filename(img.location.split('/').pop()||img.cid||'이미지'),{type:img.type});
  }
  pages.push({title:fragment(html).querySelector('title')?.textContent||fileStem(file.name),rows,meta:{},loss:{bullet:0,highlight:0}});
 }
 if(!pages.length)throw Error('MHT에 HTML 페이지가 없어요');
 return pages;
}
async function imageRef(file){
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const signature=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 const type=signature.startsWith('89504e470d0a1a0a')?'png':signature.startsWith('ffd8ff')?'jpeg':
  signature.startsWith('47494638')?'gif':signature.startsWith('424d')?'bmp':
  signature.startsWith('52494646')&&signature.endsWith('57454250')?'webp':'';
 if(!type)throw Error('지원하는 첨부 이미지인지 확인해 주세요 · '+(file.name||'이미지'));
 const blob=file.slice(0,file.size,'image/'+type);
 const bitmap=await createImageBitmap(blob);bitmap.close();
 const key=Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');
 const stem=filename((file.name||'이미지').replace(/\.[^.]*$/,'')).slice(0,80);
 const name='jr-'+key+'-'+stem+'.'+(type==='jpeg'?'jpg':type);
 if(MI_STORE.s.mode==='online')return {n:await MI_STORE.attach(blob,name)};
 const url=await new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
 });
 localStorage.setItem('mi4img.'+key,url);return {k:key,name};
}
async function readyRows(rows,cache){
 const out=[];
 for(const r of rows){
  const {file,attachment,...row}=r;
  if(attachment){
   if(!file)throw Error('이미지 파일을 함께 선택해 주세요');
   if(!cache.has(file))cache.set(file,await imageRef(file));
   row.img=cache.get(file);
  }
  out.push(row);
 }
 return out;
}
function bind(ctx){
 const {host,toast}=ctx;
 let session;
 function modal(content){ctx.modal('노트 가져오기',content);}
 function chooser(){
  session={};modal('<div class="m-b"><label>Markdown·MHT 파일과 첨부 이미지<input class="in" data-nf-files type="file" multiple></label><label>볼트 폴더 선택<input class="in" data-nf-files type="file" webkitdirectory></label><p>파일을 이 창에 끌어 놓아도 돼요.</p></div>');
 }
 async function preview(files){
  const picker=host.querySelector('.modal.on [data-nf-files]');
  const state=session={};
  const pages=await readFiles(files);if(session!==state||(picker&&!picker.closest('.modal.on')))return;
  state.pages=pages;state.cache=new Map();
  const content=pages.map(p=>{
   const id=String(p.meta.mi_id||''),samePage=!p.meta.mi_page||!MI_STORE.s.pid||String(p.meta.mi_page)===String(MI_STORE.s.pid);
   p.target=samePage&&id.startsWith('note/')&&ctx.tree().some(n=>n.id===id.slice(5)&&!n.id.includes('/'))?id.slice(5):'';
   const date=samePage&&id.startsWith('jr/')?id.slice(3):p.title;
   const choice=p.target?'<option value="same">같은 노트에 반영</option>':'';
   const existing=p.target?ctx.journal()[p.target]||[]:[];
   p.before=JSON.stringify(existing);
   const localChanged=p.target&&p.meta.mi_hash&&String(p.meta.mi_hash)!==hash(markdown(existing));
   const conflict=localChanged&&String(p.meta.mi_hash)!==p.bodyHash;
   const original=samePage&&/^note\/(note-[\w-]+)$/.exec(id);
   p.newId=!p.target&&original&&!Object.hasOwn(ctx.journal(),original[1])?original[1]:'';

   return '<section data-nf-page><b>'+esc(p.title)+'</b><p>'+p.rows.length+'줄 · 글머리가 생기는 줄 '+p.loss.bullet+'개 · 형광펜 색이 바뀌는 줄 '+p.loss.highlight+'개</p>'+
    (conflict?'<details open><summary>양쪽 변경 · 현재 노트</summary><pre>'+esc(markdown(existing))+'</pre></details>':'')+
    '<details><summary>가져올 내용</summary><pre>'+esc(markdown(p.rows))+'</pre></details><select aria-label="저장 대상">'+(localChanged?'<option value="skip">현재 노트 유지</option>':'')+choice+
    '<option value="new">새 노트로</option><option value="day"'+(id.startsWith('jr/')&&validDate(date)?' selected':'')+'>날짜 일지에 합치기</option></select> <input aria-label="일지 날짜" type="date" value="'+(validDate(date)?date:new Date().toLocaleDateString('sv-SE'))+'"></section>';
  }).join('');
  modal('<div class="m-b">'+content+'</div><div class="m-f"><button class="btn pri" data-nf="save">가져오기 저장</button></div>');
 }
 async function save(button){
  const state=session;if(!state?.pages||button.disabled)return;button.disabled=true;
  try{
   const plans=[];
   for(const [i,section] of Array.from(host.querySelectorAll('[data-nf-page]')).entries()){
    const p=state.pages[i],mode=section.querySelector('select').value;if(mode==='skip')continue;
    const key=mode==='day'?dayKey(section.querySelector('input').value,ctx.journal()):mode==='same'?p.target:p.newId||'note-'+Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-');
    if(mode!=='day'&&plans.some(x=>x.key===key))throw Error('같은 노트에 두 파일을 덮어쓸 수 없어요');
    plans.push({p,key,mode,rows:await readyRows(p.rows,state.cache)});
   }
   if(!button.closest('.modal.on')||session!==state)return;
   if(plans.some(x=>MI_OBSIDIAN.source(ctx.tree(),x.key)==='local'))throw Error('로컬 원본 · Obsidian에서 고치세요');
   for(const {key,mode} of plans)if(mode==='new'&&Object.hasOwn(ctx.journal(),key))throw Error('대상 노트가 새로 생겼어요. 미리보기를 다시 열어 주세요');
   for(const {p,key,mode} of plans)if(mode==='same'&&(!ctx.tree().some(n=>n.id===key)||JSON.stringify(ctx.journal()[key]||[])!==p.before))throw Error('미리보기 뒤 노트가 바뀌었어요. 파일을 다시 선택해 주세요');
   for(const {p,key,mode,rows} of plans){
    if(mode==='new')ctx.tree().push({id:key,title:p.title,parent:'',month:new Date().toLocaleDateString('sv-SE').slice(0,7)});
    ctx.journal()[key]=mode==='day'?(ctx.journal()[key]||[]).concat(rows):rows;
   }
   ctx.saved(plans.at(-1)?.key);session=null;
  }finally{button.disabled=false;}
 }
 function report(error){toast('노트 연동 실패 · '+error.message);}
 host.addEventListener('click',e=>{
  const b=e.target.closest('[data-nf]');if(!b)return;
  if(b.dataset.nf==='import')chooser();
  if(b.dataset.nf==='copy'){const day=b.closest('.nmain').querySelector('[data-day]').dataset.day;copy(ctx.journal()[day]||[]).then(()=>toast('OneNote에 붙여넣을 수 있어요')).catch(report);}
  if(b.dataset.nf==='save')save(b).catch(report);
 });
 host.addEventListener('change',e=>{if(e.target.matches('[data-nf-files]'))preview(Array.from(e.target.files)).catch(report);});
 function dropArea(e){return e.dataTransfer?.types.includes('Files')&&e.target.closest('.nmain:has(.jr),[data-nf-files],.m-b:has([data-nf-files])');}
 host.addEventListener('dragover',e=>{if(dropArea(e))e.preventDefault();});
 host.addEventListener('drop',e=>{if(dropArea(e)){e.preventDefault();preview(Array.from(e.dataTransfer.files)).catch(report);}});
 host.addEventListener('paste',e=>{
  const jt=e.target.closest('.jt'),html=e.clipboardData?.getData('text/html');
  if(!jt||!html||!oneNote(html))return;
  e.preventDefault();e.stopImmediatePropagation();
  const jr=jt.closest('.jr'),day=jr.dataset.day,lines=ctx.journal()[day],anchor=lines[+jt.closest('.jl').dataset.i];
  const rows=fromHTML(html),files=Array.from(e.clipboardData.files).filter(f=>f.type.startsWith('image/'));
  const images=rows.filter(r=>r.attachment);
  images.forEach((r,i)=>{r.file=files[i];});
  files.slice(images.length).forEach(file=>rows.push({...line(),img:{},attachment:file.name,file}));
  async function insert(){
   for(const r of images)if(!r.file&&/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(r.attachment)){
    const data=r.attachment.split(',');r.file=new Blob([Uint8Array.from(atob(data[1]),c=>c.charCodeAt(0))],{type:data[0].slice(5,-7)});
   }
   const added=await readyRows(rows,new Map()),i=lines.indexOf(anchor);
   if(i<0||ctx.journal()[day]!==lines||!added.length)return;
   const blank=!anchor.t&&!anchor.img&&!anchor.tb;
   lines.splice(blank?i:i+1,blank?1:0,...added);ctx.pasted(jr,blank?i:i+1);
  }
  insert().catch(report);
 },true);
}
return {markdown,parseMarkdown,toHTML,fromHTML,header,splitHeader,filename,hash,readyRows,imageURL,dayKey,bind};
})();
