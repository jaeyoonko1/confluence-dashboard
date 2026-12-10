/* 화면 등록 표와 UI 설정 v3 검사. 사용자 JSON은 데이터로만 다룬다. */
const MI_UI_SCHEMA=(()=>{
 const menus={
  today:['오늘','today','내 큐와 일지'],overview:['개요','overview','제품 준비 현황'],
  products:['제품','product','제품과 스텝'],notes:['노트','notes','일지와 기록'],req:['요청','requests','요청 접수와 진행'],
  iss:['이슈','issues','과제와 이슈'],ven:['설비사','vendor','설비사 응답'],evl:['평가','evals','평가 현황'],
  know:['지식','know','지식 카드'],learn:['공부','learn','학습 경로'],struct:['구조','structure','업무 구조'],
  cases:['결함 사례','cases','결함 이미지와 원인'],td:['내 제품 준비','td','요청자 제품 현황']
 };
 const unavailable=['schedule','overnight','digest','daily','cases','vendorwait'];
 const words={lots:['로트','도착'],myprod:['셋업률'],journal:['기록'],queue:['할 일']};
 const own=(obj,key)=>Object.hasOwn(obj,key);
 const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 function widget(id,w){
  return {name:w.name||w.t,desc:w.desc||w.d,col:w.col,phase:w.phase||1,
   options:w.options||(id==='lots'?{rows:{type:'integer',min:3,max:20,default:6}}:{}),
   plain:w.plain!==false&&!unavailable.includes(id),words:w.words||words[id]||[w.t]};
 }
 function uiSchema(table,mods,lenses,plainLens,plain,base){
  const widgets={},menu={};
  for(const [id,w] of Object.entries(table))if(!id.startsWith('mod-'))widgets[id]=widget(id,w);
  for(const [id,[name,route,desc]] of Object.entries(menus)){
   if(!plain||plainLens[base].menu.includes(id))menu[id]={name,desc,route};
  }
  for(const [id,def] of mods){
   if(def.lenses&&!def.lenses.includes(base))continue;
   menu[id]={name:def.label,desc:def.description||def.label,route:id,lenses:def.lenses||Object.keys(lenses)};
   const w=def.widget;
   if(w&&(!plain||w.plain!==false))widgets[id]=widget(id,{...w,t:w.label,d:w.description||w.label,col:w.col||'side'});
  }
  return {widgets,menu,lenses:Object.fromEntries(Object.entries(lenses).map(([id,l])=>[id,plain?plainLens[id].description:l.d])),
   theme:['light','dark'],density:['compact','normal','cozy'],accent:['blue','violet','teal','amber']};
 }
 function distance(a,b){
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(const c of a){const next=[prev[0]+1];for(let j=0;j<b.length;j++)next.push(Math.min(prev[j+1]+1,next[j]+1,prev[j]+Number(c!==b[j])));prev=next;}
  return prev[b.length];
 }
 function extract(text){
  const start=text.indexOf('{');let quoted=false,escape=false,depth=0;
  for(let i=start;i>=0&&i<text.length;i++){
   const c=text[i];
   if(quoted){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quoted=false;}
   else if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&!--depth)return text.slice(start,i+1);
  }
  return text;
 }
 function legacy(obj,schema,notes){
  const routes={home:'today',inbox:'req',setup:'products',eval:'evl',trend:'overview',know:'know',report:'notes'};
  const ids={todo:'queue',ai:'digest',load:'myprod'};
  const out={...obj,v:3};
  for(const key of ['tabs','home','kpi','desc','setup','inbox'])delete out[key];
  if(Array.isArray(obj.tabs))out.sidebar=[...new Set(obj.tabs.map(k=>own(routes,k)?routes[k]:k).filter(k=>!Object.values(routes).includes(k)||own(schema.menu,k)))];
  else if(own(obj,'tabs'))throw Error('tabs는 화면 목록이어야 해요');
  if(obj.start)out.start=own(routes,obj.start)?routes[obj.start]:obj.start;
  if(obj.home){out.today=[];for(const col of ['main','side'])for(const k of obj.home[col]||[])out.today.push([own(ids,k)?ids[k]:k,col]);}
  if(out.theme==='auto')delete out.theme;
  notes.push('옛 형식을 바꿨어요 · 지원하지 않는 옛 화면과 KPI는 생략해요');return out;
 }
 function validate(raw,env){
  const errors=[],notes=[];let value;
  try{
   if(new TextEncoder().encode(raw).length>4096)throw Error('4KB를 넘었어요. 내용을 줄여 주세요');
   let block=raw.trim(),obj;
   try{obj=JSON.parse(block);}catch{
    block=extract(block);
    try{obj=JSON.parse(block);}catch(e){throw Error('JSON 형식이 깨졌어요. 이 문구를 LLM에 붙여넣고 고쳐 달라고 하세요 · '+e.message);}
   }
   if(!record(obj))throw Error('JSON 객체 하나를 넣어 주세요');
   if(block!==raw.trim())notes.push('앞뒤 설명은 무시했어요');
   const current=env.current(),base=obj.base??current.base;
   if(typeof base!=='string'||!own(env.lenses,base))throw Error('base는 등록된 렌즈에서 골라 주세요');
   const schema=env.schema(base);
   if((obj.v==null||obj.v===2||obj.v===2.3)&&['tabs','home','kpi'].some(k=>own(obj,k)))obj=legacy(obj,schema,notes);
   for(const k of Object.keys(obj))if(!['v','name','base','theme','density','accent','start','sidebar','today'].includes(k))errors.push('알 수 없는 항목 '+k+' — 지워 주세요');
   value={...current,...(own(obj,'base')?env.defaults(base):{}),...obj,base};
   if(value.v!==3)errors.push('v는 3이어야 해요');
   if(typeof value.name!=='string'||!value.name.trim()||value.name.length>80)errors.push('name은 1~80자 이름으로 적어 주세요');
   for(const k of ['theme','density','accent'])if(!schema[k].includes(value[k]))errors.push(k+'는 '+schema[k].join(' · ')+' 중 하나예요');
   if(!Array.isArray(value.sidebar)||!value.sidebar.length)errors.push('sidebar에는 메뉴를 하나 이상 넣어 주세요');
   else{
    const seen=new Set();for(const k of value.sidebar){if(typeof k!=='string'||!own(schema.menu,k))errors.push('등록된 메뉴를 골라 주세요 · '+JSON.stringify(k));if(seen.has(k))errors.push(k+'가 두 번 있어요');seen.add(k);}
    if(!seen.has(value.start))errors.push('start는 sidebar 안에 있어야 해요');
   }
   if(!Array.isArray(value.today))errors.push('today에는 위젯 목록을 넣어 주세요');
   else{
    const seen=new Set(),rows=[];
    if(value.today.length>10)errors.push('위젯은 10개까지예요');
    value.today.forEach((row,i)=>{
     if(!Array.isArray(row)||row.length<2||row.length>3||typeof row[0]!=='string'){errors.push('today['+i+']에 위젯과 칸을 적어 주세요');return;}
     const [id,col,opts]=row;
     if(seen.has(id))errors.push(id+'가 두 번 있어요');seen.add(id);
     if(!['full','main','side'].includes(col))errors.push('today['+i+'] 칸은 full · main · side 중 하나예요');
     if(!own(schema.widgets,id)){
      if(env.plain&&(unavailable.includes(id)||env.previewOnly(id,base))){notes.push(id+' 위젯은 사내판에 아직 없어요 — 건너뛰고 적용해요');return;}
      const near=Object.keys(schema.widgets).sort((a,b)=>distance(id,a)-distance(id,b))[0];
      errors.push(id+' 위젯은 없어요. '+near+'('+schema.widgets[near].name+')인가요?');return;
     }
     if(row.length===3){
      if(!record(opts))errors.push(id+' 옵션은 객체로 적어 주세요');
      else for(const [k,v] of Object.entries(opts)){
       const rules=schema.widgets[id].options,r=own(rules,k)&&rules[k];
       if(!r)errors.push(id+'.'+k+' 옵션은 없어요');
       else if(r.type==='integer'&&!Number.isInteger(v)||r.type==='number'&&typeof v!=='number'||['string','boolean'].includes(r.type)&&typeof v!==r.type||v<r.min||v>r.max||(r.values&&!r.values.includes(v)))
        errors.push(id+'.'+k+'는 '+(r.min!=null?r.min+'~'+r.max+' 사이 숫자':(r.values||[r.type]).join(' · '))+'로 적어 주세요');
      }
     }
     rows.push(row);
    });value.today=rows;
   }
  }catch(e){errors.push(e.message);}
  return {errors,notes,value:errors.length?null:value};
 }
 return {widget,uiSchema,validate,unavailable};
})();
