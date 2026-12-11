function miScreenPrompts(schema,apply,app){
 const builtin=`사용자의 요청을 MI 플랫폼 UI 설정 JSON 객체 하나로 작성하세요. 코드나 임의 주소를 넣지 마세요.
{{규칙}}

현재 환경의 위젯
{{위젯표}}

현재 환경의 메뉴
{{메뉴표}}

기본 렌즈
{{렌즈표}}

현재 내 설정
{{내설정}}

설정 예시
{{예시}}

오늘 {{오늘}}
사용자 요청
{{요청}}`;
 const PROMPTS={ui:{page:['90 시스템','프롬프트','화면 만들기'],schema,apply}};
 const fallback={text:builtin,label:'기본 틀',version:0};
 async function loadTeam(){
  const st=MI_STORE;if(st.s.mode!=='online')return fallback;
  try{
   const names=PROMPTS.ui.page;
   const query='?type=page&spaceKey='+encodeURIComponent(st.s.space)+'&expand=ancestors,version,body.storage&title=';
   for(const title of [names.at(-1),names.join('/')]){
    const data=await st.http('GET','/rest/api/content'+query+encodeURIComponent(title));
    const p=data.results.find(x=>{
     const a=x.ancestors||[],i=a.findIndex(y=>String(y.id)===String(st.s.pid));
     return i>=0&&(title===names.join('/')?i===a.length-1:a.slice(i+1).map(y=>y.title).join('/')===names.slice(0,-1).join('/'));
    });
    if(!p)continue;
    const xml=new DOMParser().parseFromString('<root xmlns:ac="urn:ac" xmlns:ri="urn:ri">'+p.body.storage.value+'</root>','application/xml');
    const macro=Array.from(xml.getElementsByTagName('ac:structured-macro')).find(m=>m.getAttribute('ac:name')==='code');
    const body=macro?.getElementsByTagName('ac:plain-text-body')[0]?.textContent;
    if(body?.trim())return {text:body,label:'팀 틀 v'+p.version.number,version:p.version.number,id:p.id,edit:st.s.base+'/pages/editpage.action?pageId='+encodeURIComponent(p.id)};
   }
  }catch(e){console.warn('화면 프롬프트 기본 틀 사용',e.message);}
  return fallback;
 }
 async function load(){
  const st=MI_STORE,online=st.s.mode==='online',user=st.s.user;
  const local=!online&&app.root.dataset.host!=='confluence';
  if(!local&&(!online||!user))return {team:await loadTeam()};
  // Keep usernames distinct and property keys safe in both REST paths and chunk suffixes.
  const owner=(user||'preview').replace(/[^a-zA-Z0-9-]/gu,c=>'_'+c.codePointAt(0).toString(16)+'_');
  const key='mi.prompt.'+owner,localKey=location.pathname+':'+(app.plain?'plain:':'demo:')+key;
  const readLocal=()=>JSON.parse(localStorage.getItem(localKey))||{n:0,v:null};
  const [team,head]=await Promise.all([loadTeam(),local?readLocal():st.propGet(key)]);
  const personal=local?head.v:await st.unpackProperty(key,head.v);
  if(personal&&Object.keys(personal).length){
   const valid=r=>typeof r?.text==='string'&&Number.isSafeInteger(r.base)&&r.base>=0;
   if(!valid(personal)||!Array.isArray(personal.hist)||!personal.hist.length||
      !personal.hist.every(r=>valid(r)&&Number.isSafeInteger(r.n)&&r.n>0))throw Error('내 틀의 판 기록을 확인해 주세요');
  }
  let version=head.n,manifest=head.v?.parts?head.v:null;
  const state={team,personal,save:async value=>{
   if(local){
    if(readLocal().n!==version)throw Error('다른 창에서 저장했어요. 다시 열어 주세요');
    localStorage.setItem(localKey,JSON.stringify({n:version+1,v:value}));version++;
   }else{
    if(st.s.mode!=='online'||st.s.user!==user)throw Error('사용자를 다시 확인해 주세요');
    const result=await st.commitPacked(key,value,version,manifest,32768);
    version=result.n;manifest=result.manifest;
   }
   state.personal=value;
  }};
  return state;
 }
 function editor(node,state,select){
  const {team}=state,esc=app.esc;
  const btn=(action,label)=>'<button type="button" class="btn sm" data-tpl="'+action+'">'+label+'</button>';
  let opened=false,busy=false;
  function draw(){
   const mine=state.personal,active=mine?.text?mine:team,hist=mine?.hist||[];
   select(active,mine?.text?'내 틀 (팀 v'+mine.base+' 기반, '+hist.at(-1).n+'판)':team.label);
   node.innerHTML=(state.save?btn('edit',opened?'편집 닫기':'내 틀로 고치기'):'')+
    (team.edit?' <a href="'+esc(team.edit)+'" target="_blank" rel="noopener">팀 틀 편집</a>':'');
   if(mine?.text&&team.version>mine.base){
    const url=MI_STORE.s.base+'/pages/diffpagesbyversion.action?pageId='+encodeURIComponent(team.id)+'&selectedPageVersions='+mine.base+'&selectedPageVersions='+team.version;
    node.insertAdjacentHTML('beforeend','<div>팀 틀이 v'+mine.base+' → v'+team.version+'로 바뀌었어요 · '+
     (mine.base?'<a target="_blank" rel="noopener" href="'+esc(url)+'">바뀐 곳 보기</a>':btn('compare-team','바뀐 곳 보기'))+'</div>');
   }
   if(opened){
    node.insertAdjacentHTML('beforeend','<label>내 틀<textarea class="ta" rows="6"></textarea></label><div class="row-f">'+btn('save','내 틀 저장')+
     (mine?.text?btn('reset','팀 틀로 돌아가기')+(team.id?btn('propose','팀 틀로 제안'):''):'')+'</div>'+
     (hist.length?'<div class="row-f"><label>판 목록 <select>'+hist.map((r,i)=>'<option value="'+i+'">'+r.n+'판</option>').reverse().join('')+'</select></label>'+btn('compare','이전 판과 비교')+btn('restore','그 판으로 되돌리기')+'</div>':''));
    node.querySelector('textarea').value=active.text;
   }
   node.insertAdjacentHTML('beforeend','<pre hidden style="white-space:pre-wrap;overflow-wrap:anywhere"></pre>');
  }
  function compare(before,after){
   const a=before.split('\n'),b=after.split('\n');let i=0,j=a.length,k=b.length;
   while(i<j&&i<k&&a[i]===b[i])i++;
   while(j>i&&k>i&&a[j-1]===b[k-1]){j--;k--;}
   const out=node.querySelector('pre');out.hidden=false;
   out.textContent=[...a.slice(i,j).map(s=>'− '+s),...b.slice(i,k).map(s=>'+ '+s)].join('\n')||'바뀐 곳이 없어요';
  }
  node.onclick=async e=>{
   const op=e.target.closest('[data-tpl]')?.dataset.tpl;if(!op||busy)return;
   const mine=state.personal,hist=mine?.hist||[],i=Number(node.querySelector('select')?.value);
   if(op==='edit'){opened=!opened;draw();return;}
   if(op==='compare-team'){compare(builtin,team.text);return;}
   if(op==='compare'){
    if(!i){app.toast('목록에 이전 판이 없어요');return;}
    compare(hist[i-1].text,hist[i].text);return;
   }
   busy=true;node.inert=true;
   try{
    if(op==='propose'){
     await MI_STORE.http('POST','/rest/api/content',{type:'comment',container:{type:'page',id:team.id},body:{storage:{representation:'storage',value:'<p>팀 틀로 제안</p><pre>'+esc(mine.text)+'</pre>'}}});
     app.toast('팀 틀 페이지에 댓글로 제안했어요');return;
    }
    if(op==='reset'){await state.save({text:'',base:team.version,hist});opened=false;}
    else{
     const text=op==='restore'?hist[i].text:node.querySelector('textarea').value;
     if(!text.trim())throw Error('틀 내용을 입력해 주세요');
     const base=op==='restore'?hist[i].base:(mine?.text?mine.base:team.version);
     const revision={n:(hist.at(-1)?.n||0)+1,text,base};
     await state.save({text,base,hist:[...hist,revision].slice(-10)});
    }
    if(node.isConnected)draw();
   }catch(err){app.toast('내 틀 처리 실패 · '+err.message);}
   finally{busy=false;node.inert=false;}
  };
  draw();
 }
 function make(t,c,request,note){
  const s=PROMPTS.ui.schema(c.base),table=obj=>Object.entries(obj).map(([k,v])=>k+' | '+(typeof v==='string'?v:JSON.stringify(v))).join('\n');
  const slots={'규칙':'v=3. 허용 키 v, name, base, theme, density, accent, start, sidebar, today. theme '+s.theme.join('/')+' · density '+s.density.join('/')+' · accent '+s.accent.join('/')+'. start는 sidebar 안의 메뉴. today는 [위젯, full/main/side, 선택 옵션] 목록. 중복 없이 최대 10개, JSON은 4KB 이내. 빠진 값은 base, 다음은 현재 설정.',
   '위젯표':table(s.widgets),'메뉴표':table(s.menu),'렌즈표':table(s.lenses),'내설정':JSON.stringify(c),
   '예시':JSON.stringify({v:3,theme:'dark',today:[['lots','main',{rows:8}],['journal','side']]}),
   '요청':[note.slice(0,200),request].filter(Boolean).join('\n'),'오늘':new Date().toLocaleDateString('ko-KR')};
  const unknown=new Set(),text=t.text.replace(/\{\{([^{}]+)\}\}/g,(m,k)=>{if(Object.hasOwn(slots,k))return slots[k];unknown.add(m);return m;});
  return {text,warning:unknown.size?'알 수 없는 자리 표시 · '+[...unknown].join(', '):''};
 }
 return {fallback,load,make,editor};
}
