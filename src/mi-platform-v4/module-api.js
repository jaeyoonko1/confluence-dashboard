/* 등록 시점에는 DOM이나 앱 상태에 접근하지 않는다. */
var MI_MODULES=(function(){
 'use strict';
 const definitions=new Map();
 function register(def){
  if(!def||!/^[a-z][a-z0-9-]*$/.test(def.id)||typeof def.id!=='string'||definitions.has(def.id)||
     !def.label||typeof def.render!=='function')throw new Error('모듈 ID, 이름, render 또는 중복 등록을 확인해 주세요');
  definitions.set(def.id,def);
 }
 function mount(views,app){
  MI_HISTORY.init(app);
  const entries=new Map();
  for(const def of definitions.values()){
   const route='mod-'+def.id;
   let context;
   const ctx=()=>context||(context=Object.assign({},app,miModuleStore(def.id,app,MI_STORE),{route:route,
    workSources:()=>active().filter(e=>e.def!==def).map(e=>({
     id:e.def.id,label:e.def.label,project:e.def.workRow,
     load:force=>e.ctx().inspect(force),route:e.route
    })),
    action:value=>'mod:'+def.id+':'+value,sheet:value=>'modsheet:'+def.id+':'+value}));
   entries.set(route,{route,def,ctx});
   views[route]=arg=>def.render(ctx(),arg);
  }
  function visible(entry){return entry&&(!entry.def.lenses||entry.def.lenses.includes(app.lens()));}
  function active(){return Array.from(entries.values()).filter(visible);}
  return {
   registry:()=>Array.from(entries,([route,entry])=>[route,entry.def]),
   has:route=>!!visible(entries.get(route)),
   sidebar:nav=>active().map(({route,def})=>nav(route,def.label,def.icon||'layers')).join(''),
   widgets(table){
    for(const entry of entries.values()){
     const {route,def,ctx}=entry,w=def.widget;
     if(!w)continue;
     if(visible(entry)&&(!app.plain||w.plain!==false))table[route]={...w,t:w.label,name:w.label,desc:w.description||w.label,d:w.description||w.label,phase:w.phase||1,plain:w.plain!==false,words:w.words||[w.label],options:w.options||{},ic:def.icon||'layers',col:w.col||'side',r:opts=>w.render(ctx(),opts)};
     else delete table[route];
    }
   },
   search(){
    return active().flatMap(({route,def,ctx})=>[{g:'이동',t:def.label,s:'',ic:def.icon||'layers',a:'go:'+route}]
     .concat((def.search?def.search(ctx()):[]).map(row=>({g:'모듈',t:row.label,s:row.detail||'',ic:def.icon||'layers',a:row.action}))));
   },
   dispatch(kind,value,node){
    const split=value.indexOf(':'),entry=entries.get('mod-'+value.slice(0,split));
    if(split<0||!visible(entry))return;
    const handler=kind==='modsheet'?entry.def.sheet:entry.def.action;
    if(handler)return handler(entry.ctx(),value.slice(split+1),node);
   }
  };
 }
 return {register,mount,label:id=>definitions.get(id)?.label||id};
})();
