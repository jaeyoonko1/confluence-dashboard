/* 명시적으로 확인한 필드만 페이지 속성에 저장한다. */
(function(){
 'use strict';
 const fields={
  '지식':[['symptom','증상'],['cause','원인'],['next','조치'],['result','결과']],
  '요청':[['need','요청 내용'],['due','희망 기한'],['next','다음 행동']]
 };
 let rows=null, loading=null, failed=false, busy=false, undo=null;
 function button(c,text,action,primary=false){
  return '<button class="btn sm'+(primary?' pri':'')+'"'+c.A(c.action(action))+'>'+c.esc(text)+'</button>';
 }
 function field(c,label,key,value,multi=false){
  const attr=' class="'+(multi?'ta':'in')+'" name="'+key+'" aria-label="'+label+'" style="width:100%;box-sizing:border-box;min-height:0"';
  return '<label style="display:grid;gap:2px;margin-bottom:5px">'+label+
   (multi?'<textarea rows="2"'+attr+'>'+c.esc(value)+'</textarea>':'<input'+attr+' value="'+c.esc(value)+'">')+'</label>';
 }
 function modal(c,title,body,footer,bind){
  c.openModal('<div class="m-h"><b>'+title+'</b><span class="sp"></span><button class="btn sm"'+c.A('closemodal')+'>닫기</button></div>'+
   '<div class="m-b">'+body+'</div><div class="m-f">'+footer+'</div>',bind);
 }
 function load(c){
  if(!loading)loading=c.load().then(result=>{rows=result;failed=false;}).catch(()=>{failed=true;}).finally(()=>{
   loading=null;
   if(location.hash.split('/')[1]===c.route)c.render(true);
  });
  return loading;
 }
 function render(c){
  if(!rows&&!failed&&!loading)load(c);
  const tools=button(c,'붙여넣기','capture',true)+button(c,'회신 양식','reply')+button(c,'독촉 양식','nudge');
  const list=(rows||[]).map(r=>'<div class="row-f" style="padding:3px 8px;border-bottom:1px solid var(--line)"><span class="t3">'+c.esc(r.kind)+
   '</span><button class="btn ghost sm"'+c.A(c.action('edit/'+r.id))+'>'+c.esc(r.title)+'</button><span class="sp"></span>'+
   button(c,'회신','reply/'+r.id)+button(c,'독촉','nudge/'+r.id)+button(c,'삭제','delete/'+r.id)+'</div>').join('');
  return '<div class="row-f"><h2>캡처 · 메일 초안</h2><span class="sp"></span>'+tools+'</div>'+
   '<div class="card" style="padding:8px"><div class="row-f"><b>저장한 초안</b><span class="sp"></span>'+
   (undo?button(c,'되돌리기','undo'):'')+button(c,'다시 불러오기','load')+'</div>'+
   (list||'<p class="t3">'+(failed?'불러오지 못했어요. 다시 불러와 주세요.':rows?'저장한 초안이 없습니다.':'불러오는 중…')+'</p>')+'</div>';
 }
 function capture(c){
  modal(c,'메신저·메일 캡처','<label>유형 <select name="kind"><option>지식</option><option>요청</option></select></label>'+
   field(c,'메신저 대화 또는 메일 본문','raw','',true),
   '<button class="btn pri" data-review>항목 확인</button>',box=>{
    box.querySelector('[data-review]').onclick=()=>{
     const raw=box.querySelector('[name=raw]').value.trim();
     if(!raw)return c.toast('확인할 내용을 붙여넣어 주세요');
     const kind=box.querySelector('select').value;
     const lines=raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
     const draft={id:Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),kind};
     for(const [key,label] of [['title','제목'],['source','출처'],...fields[kind]]){
      const line=lines.find(s=>new RegExp('^'+label+'\\s*[:：]').test(s));
      if(line)draft[key]=line.slice(line.search(/[:：]/)+1).trim();
     }
     if(!draft.title)draft.title=lines[0];
     editor(c,draft,raw);
    };
   });
 }
 function editor(c,draft,raw){
  const body=(raw?'<details><summary>붙여넣은 원문 보기</summary><pre style="white-space:pre-wrap">'+c.esc(raw)+'</pre></details>':'')+
   field(c,'제목','title',draft.title)+fields[draft.kind].map(([key,label])=>field(c,label,key,draft[key],key!=='due')).join('')+
   field(c,'출처 (링크 또는 설명)','source',draft.source);
  modal(c,draft.kind+' 초안 확인',body,'<button class="btn pri" data-save>확인한 항목 저장</button>',box=>{
   box.querySelector('[data-save]').onclick=async()=>{
    if(busy)return;
    const record={...draft};
    box.querySelectorAll('[name]').forEach(el=>record[el.name]=el.value.trim());
    if(!record.title)return c.toast('제목을 입력해 주세요');
    if(!rows){await load(c);if(!rows)return;}
    const before=rows.find(r=>r.id===draft.id);
    if(await change(c,before,record)){c.closeModal();c.go(c.route);}
   };
  });
 }
 async function change(c,before,after,reverting=false){
  if(busy)return false;
  busy=true;
  try{
   rows=await c.save(after?[after]:[],after?[]:[before.id]);
   undo=reverting?null:{before,after};
   c.render(true);
   c.toast(reverting?'되돌렸어요':after?'초안을 저장했어요':'초안을 삭제했어요');
   return true;
  }catch(error){
   // 저장소가 오류를 표시한다. 입력은 창에 유지하고 재조회는 사용자가 선택한다.
   return false;
  }finally{busy=false;}
 }
 function mail(c,nudge,subject,body,next){
  const title=nudge?'독촉':'회신';
  const text='제목: ['+title+'] '+(subject||'[건명]')+'\n\n안녕하세요.\n'+(subject||'[건명]')+' 건으로 연락드립니다.\n\n'+
   (nudge?'진행 상황과 회신 가능 일정을 알려 주시면 감사하겠습니다.':'확인한 내용은 다음과 같습니다.\n'+(body||'[확인 결과]'))+
   '\n\n다음 행동: '+(next||'[내용 및 일정]')+'\n감사합니다.';
  modal(c,title+' 메일 양식',field(c,'복사할 메일','mail',text,true)+(nudge?'':MI_WRITING.tpl('reply')),'<button class="btn pri" data-copy>복사</button>',box=>{
   const area=box.querySelector('textarea');
   area.rows=12;
   box.querySelector('[data-copy]').onclick=async()=>{
    try{await navigator.clipboard.writeText(area.value);}
    catch(error){area.focus();area.select();if(!document.execCommand('copy'))return c.toast('선택한 메일을 Ctrl+C로 복사해 주세요');}
    c.toast('메일 초안을 복사했어요');
   };
  });
 }
 MI_MODULES.register({id:'drafts',label:'캡처 · 메일 초안',icon:'doc',render,
  async action(c,value){
   const [cmd,id]=value.split('/');
   const row=(rows||[]).find(r=>r.id===id);
   if(busy||(loading&&['edit','delete','undo'].includes(cmd)))return;
   if(cmd==='capture')capture(c);
   if(cmd==='edit'&&row)editor(c,row);
   if(cmd==='reply'||cmd==='nudge'){
    const subject=row?row.title:(!c.plain&&id?'합성 예시 '+id:id);
    mail(c,cmd==='nudge',subject,row?.result||row?.symptom||row?.need,row?.next);
   }
   if(cmd==='delete'&&row)await change(c,row,null);
   if(cmd==='load'){undo=null;await load(c);}
   if(cmd==='undo'&&undo)await change(c,undo.after,undo.before,true);
  }
 });
})();
