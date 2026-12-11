/* 목록은 작은 색인을, 편집기는 선택한 항목의 본문만 읽는다. */
function miContentLibrary(c){
 const {esc,A}=c,types=MI_ENTITY.contentTypes,stages=MI_DATA.STAGES;
 const button=(cmd,label)=>'<button type="button" class="btn sm" data-lib="'+esc(cmd)+'">'+esc(label)+'</button>';
 const input=(name,label,value='',area=false)=>'<label class="stack">'+label+
  (area?'<textarea class="in" rows="3" name="'+name+'">'+esc(value)+'</textarea>':'<input class="in" name="'+name+'" value="'+esc(value)+'">')+'</label>';
 function dialog(title,html,onClick){
  c.openModal('<div class="m-h"><h2>'+esc(title)+'</h2><span class="sp"></span><button class="btn sm"'+A('closemodal')+'>닫기</button></div>'+
   '<div class="m-b stack" data-library>'+html+'<div role="status" class="t3" data-lib-status></div></div>',modal=>{
   const panel=modal.querySelector('[data-library]');
   panel.addEventListener('click',async event=>{
    const b=event.target.closest('[data-lib]');if(!b||panel.inert)return;
    panel.inert=true;
    try{await onClick(b.dataset.lib,panel);}
    catch(error){panel.querySelector('[data-lib-status]').textContent=error.message;}
    finally{panel.inert=false;}
   });
  });
  return c.modal.querySelector('[data-library]');
 }
 const active=panel=>panel.isConnected&&c.modal.classList.contains('on');
 async function request(title){
  const repo=MI_CONTENT.open('term'),key=MI_CONTENT.key(title);
  const id=(await repo.list()).find(r=>MI_CONTENT.key(r.title)===key)?.id||key,before=await repo.get(id);
  if(before?.body)return false;
  const row=before||MI_CONTENT.draft(id,title,{body:''});
  await repo.save([{before,after:{...row,requested:(Number(row.requested)||0)+1}}]);
  return true;
 }
 async function library(type='term',refresh=false){
  const repo=MI_CONTENT.open(type);
  let rows=[];
  const panel=dialog('공유 콘텐츠', '<div class="row-f">'+Object.entries(types).map(([k,l])=>button('tab/'+k,l)).join('')+'</div>'+
   '<div class="h2">'+types[type]+'<span class="sp"></span>'+button('add','새 항목')+button('reload','새로고침')+'</div>'+
   (type==='term'?'<div class="row-f">'+button('pack','기본 용어 50개 가져오기')+button('paste','엑셀 붙여넣기')+'</div>':'')+
   '<input class="in" aria-label="콘텐츠 찾기" placeholder="이름으로 찾기"><div data-lib-list>불러오는 중…</div>',async(cmd,p)=>{
    if(cmd.startsWith('tab/'))return library(cmd.slice(4));
    if(cmd==='reload')return library(type,true);
    if(cmd==='add')return editor(type,null);
    if(cmd==='paste')return paste();
    if(cmd==='request'){await request(p.querySelector('input').value.trim());return library(type);}
    if(cmd==='pack'){
     const latest=await repo.list(true),byName=new Map(latest.map(r=>[MI_CONTENT.key(r.title),r]));
     const changes=[];
     for(const row of miTermPack()){
      const match=byName.get(row.id);
      if(!match){changes.push({before:null,after:row});continue;}
      if(match.requested){const before=await repo.get(match.id);if(before&&!before.body)changes.push({before,after:{...before,...row,id:before.id}});}
     }
     await repo.save(changes);c.toast('기본 용어 '+changes.length+'개를 추가했습니다.');
     if(active(p))return library(type,false);return;
    }
    if(cmd.startsWith('edit/')){
     const before=await repo.get(cmd.slice(5));if(active(p)&&before)return editor(type,before);
    }
   });
  function draw(){
   const query=panel.querySelector('input').value.trim(),found=rows.filter(r=>MI_CONTENT.key(r.title).includes(MI_CONTENT.key(query)));
   panel.querySelector('[data-lib-list]').innerHTML=found.map(r=>'<div class="row-f">'+button('edit/'+r.id,r.title)+'<span class="t3">'+esc(MI_CONTENT.status(r))+(r.requested?' · 뜻 요청 '+Number(r.requested):'')+'</span></div>').join('')||
    '<div class="t3">일치하는 항목이 없습니다.</div>'+(query&&type==='term'?button('request','뜻 요청'):'');
  }
  try{rows=await repo.list(refresh);if(active(panel)){draw();panel.querySelector('input').addEventListener('input',draw);}}
  catch(error){if(active(panel))panel.querySelector('[data-lib-list]').textContent=error.message;}
 }
 function editor(type,before,seed={},back=()=>library(type,false)){
  const row=before||seed,repo=MI_CONTENT.open(type),exit=type==='exit';
  const titleLabel=exit?'검사 방식':type==='faq'?'질문':'이름',bodyLabel=type==='term'?'뜻':type==='faq'?'답변':'내용';
  const fields=exit?stages.map((stage,i)=>input('stage'+i,stage,(row.stages?.[i]||[]).join('\n'),true)).join(''):
   input('body',bodyLabel,row.body||'',true)+(type==='term'?input('example','우리 예',row.example||''):'');
  dialog(types[type]+' 편집',input('title',titleLabel,row.title||'')+fields+
   '<label>상태 <select class="in" name="status">'+MI_CONTENT.statuses.map(s=>'<option'+(s===(row.status||'초안')?' selected':'')+'>'+s+'</option>').join('')+'</select></label>'+
   '<div class="row-f">'+button('save','저장')+button('back','목록')+'</div>',async(cmd,p)=>{
   if(cmd==='back')return back();
   const val=name=>p.querySelector('[name="'+name+'"]').value.trim(),title=val('title');
   if(!title)throw Error('이름을 입력해 주세요.');
   const id=row.id||(exit?'method/':'')+MI_CONTENT.key(title);
   const after={...MI_CONTENT.draft(id,title),...row,...seed,title,status:val('status'),updated:new Date().toISOString()};
   if(exit){
    after.stages=stages.map((_,i)=>val('stage'+i).split(/\r?\n/).map(x=>x.trim()).filter(Boolean));
    if(!after.stages.some(a=>a.length)||after.stages.some(a=>a.length&&(a.length<3||a.length>5)))throw Error('작성할 단계마다 끝 조건을 3~5줄 입력해 주세요.');
    // 방식 키는 스텝들이 참조하므로 수정할 수 없다.
    if(id.startsWith('method/')&&id!=='method/'+MI_CONTENT.key(title))throw Error('방식 이름을 바꾸려면 새 항목으로 등록해 주세요.');
   }else{
    after.body=val('body');if(!after.body)throw Error(bodyLabel+'을 입력해 주세요.');
    if(type==='term')after.example=val('example');
   }
   const collision=(await repo.list()).some(r=>r.id!==before?.id&&MI_CONTENT.key(r.title)===MI_CONTENT.key(title));
   if(collision&&type!=='exit')throw Error('같은 이름의 항목이 있습니다.');
   await repo.save([{before,after}]);c.toast('저장했습니다.');if(active(p))return back();
  });
 }
 function paste(){
  const repo=MI_CONTENT.open('term');
  const panel=dialog('용어 엑셀 붙여넣기',input('tsv','용어 · 뜻 · 우리 예 (선택)','',true)+'<div data-paste-preview></div>'+
   '<div class="row-f">'+button('save','초안으로 가져오기')+button('back','목록')+'</div>',async(cmd,p)=>{
    if(cmd==='back')return library();
    const imported=parse(p),latest=await repo.list(true),byTitle=new Map(latest.map(r=>[MI_CONTENT.key(r.title),r]));
    const changes=[];
    for(const row of imported){
     const found=byTitle.get(row.id),before=found?await repo.get(found.id):null;
     if(before?.body)throw Error('이미 풀이가 있는 용어입니다 · '+row.title);
     changes.push({before,after:{...before,...row,id:before?.id||row.id}});
    }
    await repo.save(changes);c.toast(changes.length+'개를 초안으로 저장했습니다.');if(active(p))return library('term',false);
   });
  function parse(p){
   const rows=MI_IMPORT.parse(p.querySelector('textarea').value).rows;
   if(!rows.length)throw Error('엑셀에서 복사한 범위를 붙여넣으세요.');
   const names=[['용어','이름','term'],['뜻','풀이','정의','내용','설명','definition'],['우리예','우리예시','예','예시','example']];
   const header=rows[0].map(x=>MI_CONTENT.key(x).replace(/\s/g,''));
   let [t,b,e]=names.map(aliases=>header.findIndex(v=>aliases.includes(v)));
   if(t>=0&&b>=0)rows.shift();else [t,b,e]=[0,1,2];
   const ids=new Set();
   if(!rows.length)throw Error('가져올 행이 없습니다.');
   return rows.map((r,i)=>{
    const title=r[t],body=r[b],id=MI_CONTENT.key(title||'');
    if(r.length>3||!title||!body||ids.has(id))throw Error((i+1)+'번째 행의 열 수, 용어, 뜻 또는 중복을 확인하세요.');
    ids.add(id);return MI_CONTENT.draft(id,title,{body,example:r[e]||''});
   });
  }
  panel.querySelector('textarea').addEventListener('input',()=>{
   const preview=panel.querySelector('[data-paste-preview]');
   try{const rows=parse(panel);preview.textContent=rows.length+'개 · '+rows[0].title+' — '+rows[0].body;}
   catch(error){preview.textContent=error.message;}
  });
 }
 return {library,editor,request};
}
