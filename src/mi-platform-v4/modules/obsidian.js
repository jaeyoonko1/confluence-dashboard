/* 개인 노트 볼트. 모든 파일 경로는 선택한 MI 디렉터리에 상대적이다. */
var MI_OBSIDIAN=(function(){
'use strict';
const f=MI_NOTEFMT, esc=MI_RICH.escape, encoder=new TextEncoder();
const supported=()=>typeof window.showDirectoryPicker==='function';
const today=()=>new Date().toLocaleDateString('sv-SE');
const owner=()=>JSON.stringify([MI_STORE.s.pid,MI_STORE.s.user]);
function segment(name,used){
 let safe=f.filename(name).replace(/[\[\]#^]/g,'_');
 if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(safe))safe='_'+safe;
 return f.filename(safe,used);
}
function dateOf(key){
 const m=/^(?:(\d{4})-)?(\d{1,2})\/(\d{1,2})$/.exec(key);
 return m&&[m[1]||today().slice(0,4),m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-');
}
const journalSection='@journal';
function section(tree,key){
 const seen=new Set();
 while(key&&!seen.has(key)){
  if(key===journalSection||dateOf(key))return journalSection;
  seen.add(key);
  const parent=tree.find(n=>n.id===key)?.parent;
  if(!parent)return key;
  key=parent;
 }
 throw Error('노트 트리 순환');
}
function source(tree,key){const group=section(tree,key);return tree.find(n=>n.id===group)?.src==='local'?'local':'conf';}
function catalog(ctx){
 const journal=ctx.journal(),tree=ctx.tree(),docs=[],assets=new Map(),names=new Set(),paths=new Map(),siblings=new Map();
 function location(id,seen=new Set()){
  if(paths.has(id))return paths.get(id);
  const node=tree.find(n=>n.id===id);
  if(!node)return '';
  if(seen.has(id))throw Error('노트 트리 순환');
  seen.add(id);
  const parent=location(node.parent,seen);
  if(!siblings.has(parent))siblings.set(parent,new Set());
  const path=parent+segment(node.title,siblings.get(parent))+'/';
  paths.set(id,path);return path;
 }
 function add(key,id,path,order){
  const images=new Set(),rows=(journal[key]||[]).map(row=>{
   if(!row.img)return row;
   const img=row.img,identity=img.n||img.k||img.u;
   if(!assets.has(identity))assets.set(identity,{img,name:segment(img.n||img.name||img.k||'이미지',names)});
   const asset=assets.get(identity);images.add(asset);
   return {...row,img:{n:asset.name}};
  });
  const body=f.markdown(rows),hash=f.hash(body),version=MI_STORE.journalVersion()||0;
  const group=section(tree,key),src=source(tree,key);
  const text=f.header({mi_src:src,mi_id:id,mi_page:MI_STORE.s.pid,mi_ver:version,mi_order:order,mi_hash:hash,mi_exported:new Date().toISOString(),tags:['mi',id.startsWith('jr/')?'mi/일지':'mi/노트']})+body;
  docs.push({id,key,group,src,path,hash,text,images,snapshot:JSON.stringify(journal[key]||[])});
 }
 for(const [key] of Object.entries(journal)){
  const date=dateOf(key);if(date)add(key,'jr/'+date,'일지/'+date.slice(0,4)+'/'+date+'.md');
 }
 for(const node of tree)if(node.id!==journalSection&&!dateOf(node.id))add(node.id,'note/'+node.id,'노트/'+location(node.id).slice(0,-1)+'.md',tree.filter(n=>n.parent===node.parent).indexOf(node));
 return docs;
}
async function assetBytes(asset){
 const src=f.imageURL(asset.img);
 if(!src||(!/^data:image\//i.test(src)&&!(MI_STORE.s.pid&&src===MI_STORE.attUrl(asset.img.n))))throw Error('첨부를 읽을 수 없어요 · '+asset.name);
 const res=await fetch(src,{credentials:'same-origin',redirect:'error'});
 if(!res.ok)throw Error('첨부 읽기 실패 · '+asset.name);
 return new Uint8Array(await res.arrayBuffer());
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let n=0;n<8;n++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0;
});
function zip(files){
 const chunks=[],central=[];let offset=0,centralSize=0;
 for(const [path,content] of files){
  const name=encoder.encode('MI/'+path),data=typeof content==='string'?encoder.encode(content):content;
  let crc=0xffffffff;for(const b of data)crc=crcTable[(crc^b)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;
  const local=new Uint8Array(30+name.length),dir=new Uint8Array(46+name.length);
  for(const [buf,isDir] of [[local,false],[dir,true]]){
   const v=new DataView(buf.buffer),p=isDir?2:0;
   v.setUint32(0,isDir?0x02014b50:0x04034b50,true);
   if(isDir){v.setUint16(4,20,true);v.setUint32(42,offset,true);}
   v.setUint16(4+p,20,true);v.setUint16(6+p,2048,true);v.setUint16(12+p,33,true);
   v.setUint32(14+p,crc,true);v.setUint32(18+p,data.length,true);v.setUint32(22+p,data.length,true);
   v.setUint16(26+p,name.length,true);buf.set(name,isDir?46:30);
  }
  chunks.push(local,data);central.push(dir);centralSize+=dir.length;offset+=local.length+data.length;
 }
 if(central.length>65535||offset+centralSize>0xffffffff)throw Error('ZIP 크기 제한을 넘었어요');
 const end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);
 end.setUint16(8,central.length,true);end.setUint16(10,central.length,true);
 end.setUint32(12,centralSize,true);end.setUint32(16,offset,true);
 return new Blob([...chunks,...central,end],{type:'application/zip'});
}
function action(local,disk,base){
 if(!local)return disk?(base?'archive':'new'):'none';
 if(!disk)return base?'restore':'send';
 if(!base)return local.hash===disk.hash?'adopt':'conflict';
 const l=local.hash!==base.localHash,r=disk.hash!==base.hash;
 return l&&r?'conflict':l?'send':r?'pull':'none';
}
async function fileAt(root,path,create=false){
 const parts=path.split('/');
 if(parts.some(p=>!p||p==='.'||p==='..'||p.includes('\\')))throw Error('파일 경로 오류');
 const name=parts.pop();let dir=root;
 for(const p of parts)dir=await dir.getDirectoryHandle(p,{create});
 return dir.getFileHandle(name,{create});
}
async function existing(root,path){
 try{return await (await fileAt(root,path)).getFile();}catch(e){if(e.name==='NotFoundError')return null;throw e;}
}
async function write(root,path,data){
 const stream=await (await fileAt(root,path,true)).createWritable();
 try{await stream.write(data);await stream.close();}catch(e){await stream.abort().catch(()=>{});throw e;}
}
async function unused(root,path){
 const dot=path.lastIndexOf('.');let next=path;
 for(let n=2;await existing(root,next);n++)next=path.slice(0,dot)+' ('+n+')'+path.slice(dot);
 return next;
}
async function removeFile(root,path){
 const parts=path.split('/'),name=parts.pop();let dir=root;
 for(const p of parts)dir=await dir.getDirectoryHandle(p);
 await dir.removeEntry(name);
}
async function remembered(value){
 const db=await new Promise((ok,no)=>{
  const req=indexedDB.open('mi4-obsidian',1);req.onupgradeneeded=()=>req.result.createObjectStore('folders');
  req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error);
 });
 try{return await new Promise((ok,no)=>{
  const tx=db.transaction('folders',value?'readwrite':'readonly'),s=tx.objectStore('folders');
  const req=value?s.put(value,owner()):s.get(owner());tx.oncomplete=()=>ok(req.result);tx.onabort=()=>no(tx.error);
 });}finally{db.close();}
}
async function scan(root){
 const pages=[];
 async function walk(dir,prefix){
  for await(const [name,h] of dir.entries()){
   if(name.startsWith('.'))continue;
   const path=prefix+name;
   if(!prefix&&['보관','공유','첨부','.mi-sync.json','할일.md'].includes(name))continue;
   if(h.kind==='directory'){await walk(h,path+'/');continue;}
   if(!/\.md$/i.test(name))continue;
   const file=await h.getFile(),text=await file.text(),{meta,body}=f.splitHeader(text.replace(/\r\n?/g,'\n'));
   pages.push({path,text,hash:f.hash(body),id:meta.mi_id||'',page:meta.mi_page,src:meta.mi_src,file});
  }
 }
 await walk(root,'');return pages;
}
function bind(ctx){
 const {host,modal,toast,pref}=ctx;
 let directory,folderOwner,plan,report=[],timer,busy=false,ledgerText,saveTimer,waiting=false,reconnect=false,localCount=0;
 const labels={platform:'플랫폼 원본 쓰기',header:'원본 표시 갱신',send:'보내기',restore:'볼트에 다시 쓰기',pull:'플랫폼으로 가져오기',archive:'보관으로 이동',new:'새 노트로 가져오기',adopt:'기준 기록',conflict:'양쪽 변경'};
 const device=k=>'mi-obsidian.'+owner()+'.'+k;
 const configured=()=>supported()&&localStorage.getItem(device('folder'))==='1';
 const archives=()=>JSON.parse(localStorage.getItem(device('archives'))||'[]');
 function chips(){
  if(!configured())return '';
  return (reconnect?button('reconnect','Obsidian 폴더 다시 연결'):'')+
   (localCount?button('local','볼트에 바뀐 것 '+localCount+'개 · 가져오기'):'')+
   (archives().length?button('archives','볼트에서 고친 파일 '+archives().length+'개를 보관했어요 · 가져오기'):'');
 }
 function update(){const slot=host.querySelector('[data-obs-status]');if(slot)slot.innerHTML=chips();}
 function button(key,label){return '<button class="btn sm" data-obs="'+key+'">'+label+'</button>';}
 function tasks(){return f.markdown(ctx.todos().filter(t=>!t.done).map(t=>({t:t.t+' → '+t.id,m:'todo'})));}
 function open(){
  modal('Obsidian 연동','<div class="m-b"><label>내보낼 범위<select class="in" data-ob-scope><option value="today">오늘</option><option value="month">이번 달</option><option value="all">전체 일지</option>'+
   ctx.tree().filter(n=>n.id!==journalSection&&!dateOf(n.id)).map(n=>'<option value="'+esc(n.id)+'">'+esc(n.title)+' 이하</option>').join('')+'</select></label>'+button('zip','ZIP 내려받기')+
   (supported()?'<label>볼트 이름<input class="in" data-ob-vault value="'+esc(pref.get('obs.vault',''))+'"></label>'+button('vault','이름 저장')+button('folder','MI 폴더 선택')+button('sync','동기화')+
   '<label><input type="checkbox" data-ob-auto '+(timer?'checked':'')+'> 열려 있는 동안 10분마다 로컬 원본 가져오기</label>':'<p>이 브라우저에서는 ZIP 내보내기와 파일 가져오기를 사용할 수 있어요.</p>')+
   '<details><summary>최근 동기화 결과</summary>'+report.map(x=>'<p>'+esc(x)+'</p>').join('')+'</details></div>');
 }
 async function download(){
  const scope=host.querySelector('[data-ob-scope]').value,docs=catalog(ctx);
  const date=dateOf(ctx.day),branch=docs.find(d=>d.key===scope);
  const selected=docs.filter(d=>branch?(d===branch||d.path.startsWith(branch.path.slice(0,-3)+'/')):d.id.startsWith('jr/')&&(scope==='all'||d.id.slice(3).startsWith(scope==='today'?date:date.slice(0,7))));
  const files=new Map(selected.map(d=>[d.path,d.text]));
  for(const img of new Set(selected.flatMap(d=>[...d.images])))files.set('첨부/'+img.name,await assetBytes(img));
  files.set('할일.md',tasks());
  const a=document.createElement('a');a.href=URL.createObjectURL(zip(files));a.download='MI-vault-'+today()+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 async function send(key){
  const doc=catalog(ctx).find(d=>d.key===key);if(!doc)throw Error('보낼 노트를 찾지 못했어요');
  const vault=pref.get('obs.vault',''),uri='obsidian://new?'+new URLSearchParams({vault,file:'MI/'+doc.path.slice(0,-3),content:doc.text}).toString().replace(/\+/g,'%20');
  if(uri.length>6000){await navigator.clipboard.writeText(doc.text);toast('Markdown을 복사했어요. 볼트의 새 노트에 붙여넣으세요');}
  else{const link=document.createElement('a');link.href=uri;link.click();}
 }
 async function folder(choose=false,automatic=false){
  if(folderOwner!==owner()){directory=null;folderOwner=owner();}
  if(choose){let h=await window.showDirectoryPicker({mode:'readwrite'});
   if(h.name!=='MI')h=await h.getDirectoryHandle('MI',{create:true});
   await remembered(h);directory=h;plan=null;localStorage.setItem(device('folder'),'1');
  }else if(!directory)directory=await remembered();
  if(!directory){reconnect=configured();update();throw Error('먼저 MI 폴더를 선택해 주세요');}
  const opt={mode:'readwrite'};
  if(await directory.queryPermission(opt)!=='granted'&&(automatic||await directory.requestPermission(opt)!=='granted')){reconnect=true;update();throw Error('폴더 읽기·쓰기 허락이 필요해요');}
  reconnect=false;update();return directory;
 }
 async function compare(mode="manual",change=null){
  const automatic=["auto","timer","local"].includes(mode);
  const root=await folder(false,automatic),raw=await existing(root,'.mi-sync.json');
  ledgerText=raw?await raw.text():null;
  const ledger=raw?JSON.parse(ledgerText):{owner:owner(),entries:{}};
  if(ledger.owner!==owner()||!ledger.entries||typeof ledger.entries!=='object'||Array.isArray(ledger.entries))throw Error('다른 사용자·페이지의 장부이거나 장부 형식이 달라요');
  for(const [id,entry] of Object.entries(ledger.entries)){
   if(!/^(?:note|jr)\/.+/.test(id)||typeof entry?.path!=='string'||!entry.path.endsWith('.md')||
    /^(?:보관\/|첨부\/|할일\.md$)/.test(entry.path)||entry.path.split('/').some(p=>!p||p.startsWith('.')||p.includes('\\')))throw Error('장부 파일 경로 오류');
  }
  const docs=catalog(ctx),files=await scan(root),byId=new Map(),items=[];
  const knownPaths=new Map(Object.entries(ledger.entries).map(([id,e])=>[e.path,id]));
  for(const disk of files){
   if(ledger.copies?.includes(disk.path))continue;
   const known=knownPaths.get(disk.path);
   if(!known&&disk.page&&String(disk.page)!==String(MI_STORE.s.pid))continue;
   const id=known||disk.id;
   if(!id){items.push({disk,kind:'new'});continue;}
   if(byId.has(id))throw Error('중복 노트 ID · '+disk.path);
   byId.set(id,disk);
  }
  const locals=new Map(docs.map(d=>[d.id,d]));
  for(const id of new Set([...locals.keys(),...byId.keys(),...Object.keys(ledger.entries)])){
   const local=locals.get(id),disk=byId.get(id),base=Object.hasOwn(ledger.entries,id)?ledger.entries[id]:null;
   let kind=action(local,disk,base);
   if(local&&disk&&base&&kind==='none'){
    if(base.localPath&&local.path!==base.localPath)kind='send';
    else if(base.path!==disk.path)kind='adopt';
   }
   if(local&&disk&&base?.fileHash&&base.fileHash!==f.hash(disk.text)){
    if(kind==='none')kind='pull';else if(kind==='send')kind='conflict';
   }
   if(mode==='manual'&&local&&disk){
    if(local.src==='conf'&&['pull','conflict'].includes(kind))kind='platform';
    if(local.src==='local'&&['send','pull'].includes(kind))kind='pull';
   }
   if(local&&disk&&['none','adopt'].includes(kind)&&disk.src!==local.src)kind='header';
   if(change&&local&&local.group!==change.group)continue;
   if(change&&local&&disk&&['send','pull'].includes(kind))kind='conflict';
   if(kind!=='none')items.push({id,local,disk,base,kind});
  }
  const folders=docs.filter(d=>d.src==='local'&&d.id.startsWith('note/')).sort((a,b)=>b.path.length-a.path.length);
  for(const item of items){
   if(item.kind!=='new')continue;
   const parent=folders.find(d=>item.disk.path.startsWith(d.path.slice(0,-3)+'/'));
   if(parent)item.parent=parent;
   const date=/^일지\/(\d{4})\/\1-(\d{2})-(\d{2})\.md$/.exec(item.disk.path);
   if(date&&source(ctx.tree(),journalSection)==='local'){
    item.day=f.dayKey(date.slice(1).join('-'),ctx.journal());
   }
  }
  let selected=change?items.filter(x=>(x.local?.group||x.parent?.group||(x.day&&journalSection))===change.group):items;
  if(automatic){
   const changes=items.filter(x=>x.parent||x.day||x.local?.src==='local'&&x.disk&&['pull','send','conflict'].includes(x.kind));
   localCount=changes.length;update();
   if(mode==='auto'){
    selected=items.filter(x=>x.local&&x.kind!=='restore'&&(x.local.src==='conf'||x.kind==='header'));
   }else{
    selected=changes;
    if(changes.some(x=>x.kind==='conflict')){
     if(mode==='timer')return;
     mode='resolve';
    }
   }
  }
  plan={root,ledger,items:selected,user:owner(),automatic:automatic&&mode!=='resolve',change,mode};
  if(change&&!selected.length){plan=null;return finishChange(change);}
  if(plan.automatic){
   if(selected.length)await apply(selected.map(x=>x.kind==='header'?'header':mode==='auto'?(x.kind==='adopt'?'adopt':'platform'):x.kind==='new'?'new':'pull'));
   else plan=null;
   return;
  }
  const options=(values)=>values.map(v=>'<option value="'+v+'">'+(labels[v]||{skip:'건너뛰기',both:'둘 다',platform:'플랫폼 것',vault:'볼트 것'}[v])+'</option>').join('');
  modal('폴더 동기화','<div class="m-b">'+(selected.map(({local,disk,kind})=>'<section><b>'+esc(disk?.path||local.path)+'</b> · '+labels[kind]+(kind==='conflict'?'<div class="ob-diff"><pre>'+esc(f.splitHeader(local.text).body)+'</pre><pre>'+esc(f.splitHeader(disk.text).body)+'</pre></div>':'')+'<select data-ob-choice>'+options(kind==='conflict'?['skip','platform','vault','both']:[kind,'skip'])+'</select></section>').join('')||'노트 변경 없음')+'</div><div class="m-f">'+button('apply','선택 반영')+'</div>');
}
 async function apply(choices){
  if(navigator.locks)return navigator.locks.request('mi4-obsidian-sync',()=>applyPlan(choices));
  return applyPlan(choices);
 }
 async function applyPlan(choices){
  const current=plan;
  if(!current||current.user!==owner())throw Error('동기화 비교를 다시 열어 주세요');
  plan=null;
  const {root,ledger,items}=current,entries=ledger.entries;
  let sent=0,pulled=0,conflicts=0;
  report=[];
  async function checkLedger(){
   const file=await existing(root,'.mi-sync.json');
   if((file?await file.text():null)!==ledgerText)throw Error('다른 동기화가 장부를 변경했어요. 다시 비교해 주세요');
  }
  async function checkpoint(){
   await checkLedger();const next=JSON.stringify(ledger);
   await write(root,'.mi-sync.json',next);ledgerText=next;
  }
  async function backup(path,file){
   const target=await unused(root,'보관/'+today()+'/'+path);await write(root,target,file);return target;
  }
  async function replaceCopy(path,data){
   const old=await existing(root,path);
   if(old){
    const bytes=new Uint8Array(await old.arrayBuffer());
    if(bytes.length===data.length&&bytes.every((b,i)=>b===data[i]))return;
    await backup(path,old);
   }
   await write(root,path,data);
  }
  await checkLedger();
  for(const [i,item] of items.entries()){
   const {local,disk,kind,base}=item,choice=choices[i];if(choice==='skip')continue;
   let id=item.id,path=disk?.path||base?.path||local.path;
   const verifyLocal=()=>{
    if(local&&(JSON.stringify(ctx.journal()[local.key]||[])!==local.snapshot||
     (local.id.startsWith('note/')&&!ctx.tree().some(n=>n.id===local.key))))throw Error('비교 뒤 플랫폼 내용이 바뀌었어요 · '+path);
    if(!local&&id&&ctx.tree().some(n=>'note/'+n.id===id))throw Error('같은 노트가 생겼어요 · '+path);
   };
   verifyLocal();
   const old=await existing(root,path);
   if(disk?(!old||await old.text()!==disk.text):old)throw Error('비교 뒤 파일이 바뀌었거나 경로가 겹쳐요 · '+path);
   if(kind==='conflict')conflicts++;
   if(choice==='header'){
    const parts=f.splitHeader(disk.text.replace(/\r\n?/g,'\n'));
    await write(root,path,f.header({...parts.meta,mi_id:id,mi_page:MI_STORE.s.pid,mi_src:local.src})+parts.body);
    entries[id]={...base,path,localPath:local.path,hash:disk.hash,localHash:local.hash};
   }else if(choice==='archive'){
    await backup(path,old);
    await removeFile(root,path);delete entries[id];
   }else if(['new','pull','vault'].includes(choice)){
    const page=f.parseMarkdown(disk.text);
    for(const r of page.rows)if(r.attachment){
     if(!/^MI\/첨부\/[^/\\]+$/.test(r.attachment))throw Error('MI 첨부 경로를 확인하세요 · '+r.attachment);
     r.file=await (await fileAt(root,r.attachment.slice(3))).getFile();
    }
    const rows=await f.readyRows(page.rows,new Map());
    verifyLocal();
    const key=local?.key||item.day||(/^note\/(note-[\w-]+)$/.exec(disk.id)||[])[1]||'note-'+crypto.randomUUID();
    if(!local&&Object.hasOwn(ctx.journal(),key))throw Error('같은 노트 ID가 이미 있어요 · '+path);
    const importedId=local?.id||(item.day?'jr/'+dateOf(key):'note/'+key);
    if((!local&&disk.id!==importedId)||(local&&disk.src!==local.src)){
     await backup(path,old);
     await write(root,path,f.header({...page.meta,mi_id:importedId,mi_src:local?.src||(item.parent||item.day?'local':'conf'),mi_page:MI_STORE.s.pid,mi_hash:disk.hash})+f.splitHeader(disk.text.replace(/\r\n?/g,'\n')).body);
    }
    if(!local&&!item.day)ctx.tree().push({id:key,parent:item.parent?.key||'',title:path.split('/').pop().slice(0,-3),month:today().slice(0,7)});
    ctx.journal()[key]=rows;
    await ctx.save();
    id=importedId;
    const imported=catalog(ctx).find(d=>d.id===id);
    if(!imported||f.markdown(ctx.journal()[key])!==f.markdown(rows))throw Error('저장 중 플랫폼 내용이 바뀌었어요. 다시 비교해 주세요');
    entries[id]={path,localPath:imported.path,hash:disk.hash,localHash:imported.hash,version:MI_STORE.journalVersion()||0};
    pulled++;
   }else{
    if(choice!=='adopt'){
     for(const img of local.images)await replaceCopy('첨부/'+img.name,await assetBytes(img));
     if(old){
      const edited=base?.fileHash?f.hash(disk.text)!==base.fileHash:disk.hash!==(base?.hash||local.hash);
      if(!current.automatic||edited){
       const saved=await backup(path,old);
       if(edited&&local.src==='conf'&&['manual','auto'].includes(current.mode)){
        localStorage.setItem(device('archives'),JSON.stringify([...archives(),saved]));update();
       }
      }
      if(choice==='both'){
       const copy=await unused(root,path.slice(0,-3)+' (충돌 '+today().slice(5)+').md');
       await write(root,copy,f.splitHeader(disk.text).body);
       (ledger.copies||(ledger.copies=[])).push(copy);
      }
     }
     const target=base?.localPath&&base.localPath!==local.path?local.path:path;
     if(target!==path&&await existing(root,target))throw Error('옮길 위치에 파일이 있어요 · '+target);
     await write(root,target,local.text);
     if(target!==path&&old)await removeFile(root,path);
     path=target;sent++;
    }
    entries[id]={path,localPath:local.path,hash:choice==='adopt'?disk.hash:local.hash,localHash:local.hash,version:MI_STORE.journalVersion()||0};
   }
   if(entries[id]){
    const written=await existing(root,entries[id].path);
    if(written)entries[id].fileHash=f.hash(await written.text());
   }
   await checkpoint();report.push(path+' · '+labels[kind]);
  }
  if(!current.automatic)await replaceCopy('할일.md',encoder.encode(tasks()));
  if(!ledgerText)await checkpoint();
  if(!current.automatic)pref.set('obs.sync',{at:new Date().toISOString(),count:Object.keys(entries).length,sent,pulled,conflicts});
  if(current.change&&!choices.includes('skip'))return compare('switch',current.change);
  if(current.mode==='local'||current.mode==='timer'){localCount=0;update();}
  if(!current.automatic||pulled)ctx.refresh();
  if(!current.automatic){toast('보냄 '+sent+' · 가져옴 '+pulled+' · 충돌 '+conflicts);open();}
 }
 async function finishChange({group,src}){
  let node=ctx.tree().find(n=>n.id===group);
  if(!node&&group===journalSection){node={id:group,parent:'',title:'일지'};ctx.tree().push(node);}
  if(!node)throw Error('섹션을 다시 선택해 주세요');
  node.src=src;await ctx.save();ctx.close();ctx.refresh();schedule();
 }
 function sourceMenu(key){
  const group=section(ctx.tree(),key),src=source(ctx.tree(),key);
  modal('섹션 원본','<div class="m-b" data-ob-group="'+esc(group)+'">현재 원본 · '+(src==='conf'?'Confluence':'로컬')+
   button('conf','원본: Confluence')+button('setLocal','원본: 로컬')+(ctx.shareMenu?.(key)||'')+'</div>');
 }
 function schedule(){
  if(!configured())return;
  localStorage.setItem(device('pending'),'1');
  clearTimeout(saveTimer);saveTimer=setTimeout(drain,250);
 }
 function drain(){
  if(!configured()||!ctx.ready()||reconnect)return;
  if(busy||plan&&host.querySelector('.modal.on [data-obs="apply"]')){waiting=true;return;}
  run(async()=>{
   await compare('auto');localStorage.removeItem(device('pending'));
  });
 }
 async function importArchives(){
  const root=await folder();
  for(const path of archives()){
   const file=await existing(root,path);
   if(!file)throw Error('보관 파일이 없어요 · '+path);
   const page=f.parseMarkdown(await file.text());
   for(const row of page.rows)if(row.attachment){
    if(!/^MI\/첨부\/[^/\\]+$/.test(row.attachment))throw Error('첨부 경로 오류');
    row.file=await (await fileAt(root,row.attachment.slice(3))).getFile();
   }
   const rows=await f.readyRows(page.rows,new Map()),key='note-'+crypto.randomUUID();
   ctx.tree().push({id:key,parent:'',title:path.split('/').pop().slice(0,-3)+' (보관본)'});
   ctx.journal()[key]=rows;await ctx.save();
   localStorage.setItem(device('archives'),JSON.stringify(archives().filter(p=>p!==path)));update();
  }
  ctx.refresh();
 }
 let tail=Promise.resolve();
 function run(task){
  tail=tail.then(()=>execute(task));return tail;
 }
 async function execute(task){
  busy=true;
  try{await task();}catch(e){if(e.name!=='AbortError')toast('Obsidian 연동 실패 · '+e.message);}finally{busy=false;if(waiting){waiting=false;schedule();}}
 }
 host.addEventListener('click',e=>{
  const b=e.target.closest('[data-obs]');
  if(!b){
   if(waiting&&!host.querySelector('.modal.on [data-obs="apply"]')){waiting=false;schedule();}
   return;
  }
  run(async()=>{
   if(['zip','send','sync','apply','reconnect','archives','local'].includes(b.dataset.obs)&&!ctx.ready())throw Error('개인 일지를 불러온 뒤 다시 시도해 주세요');
   if(b.dataset.obs==='source'){sourceMenu(b.dataset.key);return;}
   switch(b.dataset.obs){
    case 'conf':case 'setLocal':{
     if(!ctx.ready())throw Error('개인 일지를 불러온 뒤 다시 시도해 주세요');
     const group=b.closest('[data-ob-group]').dataset.obGroup,src=b.dataset.obs==='conf'?'conf':'local';
     if(source(ctx.tree(),group)===src){ctx.close();break;}
     if(!configured())await folder(true);
     await compare('switch',{group,src});break;
    }
    case 'reconnect':await folder(!directory);await compare('auto');localStorage.removeItem(device('pending'));break;
    case 'local':await compare('local');break;
    case 'archives':await importArchives();break;
    case 'open':open();break;
    case 'vault':pref.set('obs.vault',host.querySelector('[data-ob-vault]').value.trim());toast('볼트 이름을 저장했어요');break;
    case 'zip':await download();break;
    case 'send':await send(b.closest('.nmain').querySelector('.jr').dataset.day);break;
    case 'folder':await folder(true);schedule();toast('MI 폴더를 연결했어요');break;
    case 'sync':await compare();break;
    case 'apply':await apply(Array.from(host.querySelectorAll('[data-ob-choice]'),s=>s.value));break;
   }
  });
 });
 host.addEventListener('change',e=>{
  if(!e.target.matches('[data-ob-auto]'))return;
  clearInterval(timer);timer=null;
  if(e.target.checked)run(async()=>{
   try{await folder();timer=setInterval(()=>{if(ctx.ready()&&!document.hidden&&!host.querySelector('.modal.on')&&!ctx.editing())run(()=>compare('timer'));},600000);}
   catch(err){e.target.checked=false;throw err;}
  });
 });
 async function start(){
  if(!supported()||!ctx.ready())return;
  if(!configured()&&window.indexedDB?.databases){
   const who=owner(),dbs=await indexedDB.databases();
   if(who!==owner()||!dbs.some(db=>db.name==='mi4-obsidian'))return;
   const handle=await remembered();
   if(!handle||who!==owner())return;
   directory=handle;folderOwner=who;localStorage.setItem(device('folder'),'1');
  }
  if(configured())schedule();
 }
 async function sharedFile(src,lines,previous,automatic){
  if(!supported())throw Error('폴더 쓰기를 지원하는 브라우저에서 열어 주세요');
  const root=await folder(!automatic&&!configured(),automatic);
  const sharedName=value=>segment(f.filename(value).replace(/^[. ]+/,'').slice(0,100));
  const dir='공유/'+sharedName(src.author)+'/';
  const stem=sharedName(src.title),base=dir+stem+'.md';
  let path=previous;
  if(path&&(!path.startsWith(dir)||!/^([^/\\]+)\.md$/i.test(path.slice(dir.length))))throw Error('공유 파일 경로 오류');
  if(!path){
   path=base;let suffix=2;
   while(await existing(root,path))path=dir+stem+' ('+(suffix++)+').md';
  }
  const body=f.markdown(lines),old=await existing(root,path);
  if(!old||await old.text()!==body){
   if(old)await write(root,await unused(root,'보관/'+today()+'/'+path),old);
   await write(root,path,body);
  }
  return path;
 }
 return {schedule,chips,sharedFile,start:()=>start().catch(e=>console.warn('볼트 연결 확인 실패',e.message))};
}
return {supported,section,source,journalSection,bind,action,zip};
})();

