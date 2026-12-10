function miScreenPrompts(schema,apply){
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
 const fallback={text:builtin,label:'기본 틀'};
 async function load(){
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
    if(body?.trim())return {text:body,label:'프롬프트 틀 v'+p.version.number+' (페이지)',edit:st.s.base+'/pages/editpage.action?pageId='+encodeURIComponent(p.id)};
   }
  }catch(e){console.warn('화면 프롬프트 기본 틀 사용',e.message);}
  return fallback;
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
 return {fallback,load,make};
}

const miScreenTeam=(()=>{
 const list=async key=>(await MI_STORE.propGet(key)).v||[];
 async function append(key,row){
  for(let n=0;n<4;n++){
   const {v,n:version}=await MI_STORE.propGet(key),rows=v||[];
   if(rows.some(x=>x.id===row.id))return;
   try{await MI_STORE.propCommit(key,[...rows,row],version);return;}
   catch(e){if(e.status!==409||n===3)throw e;}
  }
 }
 async function canEdit(){
  const s=MI_STORE.s,p=await MI_STORE.http('GET','/rest/api/content/'+s.pid+'?expand=operations');
  return (p.operations||[]).some(o=>o.operation==='update'&&o.targetType==='page');
 }
 return {list,canEdit,propose:config=>append('mi.lenses.prop',{id:crypto.randomUUID(),config}),
  async register(row){if(!await canEdit())throw Error('앱 페이지 편집 권한을 확인해 주세요');await append('mi.lenses',row);}
 };
})();
