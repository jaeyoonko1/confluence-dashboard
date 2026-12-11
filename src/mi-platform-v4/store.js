/* MI 플랫폼 v4.1 · 저장소 계층 (store.js)
   화면 코드는 이 파일의 MI_STORE 만 부릅니다. Confluence Server/DC REST(같은 출처, 보는 사람 권한)를 쓰고,
   연결이 안 되면 브라우저 localStorage 로만 동작합니다 (화면 하단에 '로컬 모드'로 표시).
   저장 위치: 앱 페이지의 content property
     mi.pref.<사용자>  테마·렌즈·밀도·위젯 배치·구조 묶기   (작은 값)
     mi.jr.<사용자>    일지·할 일                            (큰 값은 세대별 조각에 저장)
   요청: requests-store.js가 기존 직속 페이지와 전환된 요청 목록의 저장 경로를 관리한다.
   의견: 앱 페이지 댓글 */
var MI_STORE=(function(){
'use strict';
var ST={s:{mode:'local',user:'',name:'',pid:'',space:'',base:'',err:'',saved:'',pending:0},log:[]};
var PREFIX='mi4.',SYNC_KEYS={jr:1,todos:1,tseq:1,noteTree:1};
var listeners=[];
function emit(){listeners.forEach(function(f){try{f(ST.s);}catch(e){}});}
ST.notify=emit;
ST.on=function(f){listeners.push(f);};

function detectBase(){
 try{if(window.AJS&&AJS.contextPath)return AJS.contextPath()||'';}catch(e){}
 var m=document.querySelector('meta[name="ajs-context-path"]');if(m)return m.getAttribute('content')||'';
 return '';
}
function detectPid(){
 try{if(window.AJS&&AJS.params&&AJS.params.pageId)return String(AJS.params.pageId);}catch(e){}
 var m=document.querySelector('meta[name="ajs-page-id"]');if(m&&m.getAttribute('content'))return m.getAttribute('content');
 var q=location.search.match(/[?&]pageId=(\d+)/);if(q)return q[1];
 var p=location.pathname.match(/\/pages\/(\d+)(?:\/|$)/);if(p)return p[1];
 return '';
}
ST.pageId=detectPid;
function safe(u){return String(u||'anon').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'anon';}

function http(method,url,body,opt){
 opt=opt||{};
 var h={Accept:'application/json'};
 if(method!=='GET')h['X-Atlassian-Token']='no-check';
 if(body&&!opt.form)h['Content-Type']='application/json';
 return fetch(ST.s.base+url,{method:method,credentials:'same-origin',cache:'no-store',headers:h,body:body?(opt.form?body:JSON.stringify(body)):undefined,keepalive:!!opt.keepalive}).then(function(r){
  // 서버 속도 제한(429)은 Retry-After 또는 0.3·0.6·1.2·2.4초 뒤 최대 4번 다시 보낸다.
  var tries=opt.tries||0;
  if(r.status===429&&tries<4){
   var after=Number(r.headers.get('Retry-After'));
   var delay=after>0&&after<=30?after*1000:300*Math.pow(2,tries);
   return new Promise(function(done){setTimeout(done,delay);}).then(function(){return http(method,url,body,Object.assign({},opt,{tries:tries+1}));});
  }
  var write=method==='POST'||method==='PUT';
  var kind=write&&(/^\/rest\/api\/content\/[^/]+\/property(?:\/|$)/.test(url)?'prop':
   url==='/rest/api/content'&&body?.type==='page'?'page':'');
  if(kind&&(r.status===403||r.ok))recordWritePermission(kind,r.status===403);
  if(r.ok)return r.status===204?{}:r.json();
  if(MI_CACHE.denied(r.status)){
   const key=body?.key||url.split('/property/')[1];
   if(key==='mi.data.idx'||key?.startsWith('mi.data.p.')){MI_CACHE.invalidate('products');MI_CACHE.invalidate('entity:products');}
   if(key===keyOf('jr')||key?.startsWith(keyOf('jr')+'.'))MI_CACHE.invalidate('journal');
   if(key?.startsWith('mi.module.'))MI_CACHE.invalidate(key.split('.').slice(0,3).join('.'));
  }
  return r.text().then(function(t){var m=t;try{m=JSON.parse(t).message||t;}catch(_){}
   var e=new Error('HTTP '+r.status+(m?' · '+String(m).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,140):''));e.status=r.status;throw e;});
 });
}
function recordWritePermission(kind,denied){
 var flags=ST.s.writeDenied||(ST.s.writeDenied={});
 if(!!flags[kind]!==denied){flags[kind]=denied;emit();}
}
ST.http=http;

/* ── 속성(content property) ── */
var VER={};
function propGet(key){return http('GET','/rest/api/content/'+ST.s.pid+'/property/'+key).then(function(j){VER[key]=j.version.number;return{v:j.value,n:j.version.number};}).catch(function(e){if(e.status===404)return{v:null,n:0};throw e;});}
function propPut(key,val){
 var go=function(){return propGet(key).then(function(c){
  return(c.n?http('PUT','/rest/api/content/'+ST.s.pid+'/property/'+key,{key:key,value:val,version:{number:c.n+1}})
            :http('POST','/rest/api/content/'+ST.s.pid+'/property',{key:key,value:val})).then(function(r){VER[key]=(r&&r.version&&r.version.number)||c.n+1;return r;});});};
 return go().catch(function(e){if(e.status===409||e.status===400)return go();throw e;});
}
ST.propCommit=function(key,value,version){
 var path='/rest/api/content/'+ST.s.pid+'/property';
 return version?http('PUT',path+'/'+key,{key:key,value:value,version:{number:version+1}}):http('POST',path,{key:key,value:value});
};
ST.propDelete=function(key){return ST.propDeleteOn(ST.s.pid,key);};
ST.propGet=propGet;ST.propPut=propPut;
/* 다른 페이지(제품 페이지 등)의 속성. page 가 비면 앱 페이지. */
ST.propGetOn=function(page,key){
 if(!page||String(page)===String(ST.s.pid))return propGet(key);
 return http('GET','/rest/api/content/'+page+'/property/'+key).then(function(j){return{v:j.value,n:j.version.number};}).catch(function(e){if(e.status===404)return{v:null,n:0};throw e;});
};
ST.propCommitOn=function(page,key,value,version){
 if(!page||String(page)===String(ST.s.pid))return ST.propCommit(key,value,version);
 var path='/rest/api/content/'+page+'/property';
 return version?http('PUT',path+'/'+key,{key:key,value:value,version:{number:version+1}}):http('POST',path,{key:key,value:value});
};
ST.propDeleteOn=function(page,key){
 const url='/rest/api/content/'+(page||ST.s.pid)+'/property/'+key;
 return http('DELETE',url).catch(async err=>{
  if(err.status===403){
   try{await http('GET',url);}catch(check){if(check.status===404)throw check;}
  }
  throw err;
 });
};
var initialProperties=new Map();
ST.firstProperty=async function(key,copy){
 const meta=initialProperties.get(key);initialProperties.delete(key);
 if(meta?.version?.number){
  if(copy&&meta.version.number===copy.n)return copy;
  if(Object.hasOwn(meta,'value'))return {n:meta.version.number,v:meta.value};
 }
 return propGet(key);
};

/* ── 연결 확인과 처음 불러오기 ── */
ST.connect=function(){
 var initial=MI_CACHE.ticket();
 var s=ST.s;s.base=detectBase();s.pid=detectPid();s.mode='checking';s.err='';s.expandFallback='';emit();
 var expand=['space','version','metadata.properties.mi.versionAudience','metadata.properties.mi.userGroups','operations','metadata.properties.mi.module.requests'];
 var hostAccount=MI_CACHE.hostUser();
 var firstKeys=['mi.data.idx'];
 if(hostAccount)firstKeys.push('mi.pref.'+safe(hostAccount),'mi.jr.'+safe(hostAccount));
 initialProperties.clear();
 for(const key of firstKeys)if(!key.includes('-'))expand.push('metadata.properties.'+key+'.version');
 for(const id of Object.keys(MI_ENTITY.types))if(!id.includes('-'))expand.push('metadata.properties.mi.module.'+id);
 // 일부 사내 서버는 속성 메타데이터 펼치기(expand)에 500 등을 돌려준다. 그때는 기본 정보만 다시 읽고, 속성은 나중에 하나씩 읽는다.
 var basic='space,version,operations';
 // 펼치기가 실패한 서버는 7일 동안 기억하고 처음부터 짧은 요청을 보낸다(실패 왕복 1회 절약).
 var skipKey='mi-expand-fallback',skipped=null;
 try{skipped=JSON.parse(localStorage.getItem(skipKey)||'null');}catch(e){}
 if(!(skipped&&skipped.page===s.base+'/'+s.pid&&Date.now()-skipped.at<7*86400000))skipped=null;
 function fallback(message){
  return http('GET','/rest/api/content/'+s.pid+'?expand='+basic).then(function(c){s.expandFallback=message;return c;});
 }
 var page=!s.pid?null:skipped?fallback(skipped.message):http('GET','/rest/api/content/'+s.pid+'?expand='+expand.join(',')).catch(function(e){
  if(!e.status||MI_CACHE.denied(e.status)||e.status===401)throw e;
  console.warn('[MI] 페이지 속성 펼치기 실패, 기본 정보로 다시 읽어요',e.message);
  try{localStorage.setItem(skipKey,JSON.stringify({page:s.base+'/'+s.pid,at:Date.now(),message:e.message}));}catch(_){}
  return fallback(e.message);
 });
 if(!page)page=Promise.reject(new Error('이 화면이 어느 페이지에 붙어 있는지 몰라요 (페이지 번호 없음 · 앱 창이 아니라 Confluence 페이지에서 여세요)'));
 var user=http('GET','/rest/api/user/current').then(function(u){
  s.user=u.username||u.userKey||u.accountId||'';s.name=u.displayName||s.user;
 });
 return Promise.all([user,page]).then(async function(result){var c=result[1];
  MI_CACHE.connected();s.cacheDenied=false;
  var properties=c.metadata?.properties||c.metadata?._expandable?.properties;
  const listed=key=>properties?._expandable?.[key]!==undefined||properties?._expandable?.[key.replace(/\./g,'_')]!==undefined;
  if(s.user===hostAccount)for(const key of firstKeys)initialProperties.set(key,properties?.[key]);
  s.canUpdate=Array.isArray(c.operations)?c.operations.some(o=>o.operation==='update'&&o.targetType==='page'):undefined;
  s.productWritable=s.canUpdate;
  const routeKey='mi.module.requests';
  s.requestRoute=properties?.[routeKey];
  if(!s.requestRoute&&listed(routeKey)){
   try{s.requestRoute=await http('GET','/rest/api/content/'+s.pid+'/property/'+routeKey);}
   catch(e){console.warn('[MI] 요청 저장 경로 읽기 실패',e.message);}
  }
  s.legacyModules=c.metadata?.properties?Object.keys(MI_ENTITY.types).filter(id=>{
   const key='mi.module.'+id,head=properties[key]?.value;
   return head?(head.entity?.needsReport||head.entity?.tx||head.count&&!head.autoDisabled&&!head.retained):properties[key]||listed(key);
  }):null;
  // 9.2 는 점 있는 키를 펼치지 않고 _expandable 에 밑줄 이름(mi_userGroups)만 준다. 그때(null)는 속성을 따로 읽는다.
  s.userGroups=properties?.['mi.userGroups']??properties?._expandable?.['mi.userGroups']??(properties&&!s.expandFallback&&properties._expandable?.mi_userGroups===undefined?{value:{},version:{number:0}}:null);
  s.versionAudience=properties?.['mi.versionAudience']??(listed('mi.versionAudience')||s.expandFallback?true:undefined);
  s.spaceName=c.space?.name||'';s.space=(c.space&&c.space.key)||'';s.title=c.title||'';s.mode='online';emit();return true;
 }).catch(function(e){
  if(MI_CACHE.denied(e.status)){
   const scope=initial.owner||MI_CACHE.owner();
   MI_CACHE.denyScope(scope);s.cacheDenied=true;dropJournal(scope);
  }
  s.mode='local';s.err=e.message||String(e);emit();return false;
 });
};

/* ── 개인 저장: localStorage 를 Confluence 속성에 거울처럼 ── */
function snapshot(){
 var pref={},jr={};
 Object.keys(localStorage).forEach(function(k){if(k.indexOf(PREFIX)!==0)return;var n=k.slice(PREFIX.length),v=localStorage.getItem(k);
  if(n==='copyOwner'||n==='copyFormat'||n==='jrPending'||n==='jrBase'||n==='jrAncestor'||n==='rl'||n==='req'||n==='owner'||n==='data'||n.indexOf('productDraft.')===0||n.indexOf('journalCopy.')===0)return;(SYNC_KEYS[n]?jr:pref)[n]=v;});
 return{pref:pref,jr:jr};
}
function keyOf(kind){return 'mi.'+kind+'.'+safe(ST.s.user);}
var journalVersion, previousManifest, journalAncestor={};
function dropJournal(scope){
 if(!scope||scope!==localStorage.getItem(PREFIX+'copyOwner')||localStorage.getItem(PREFIX+'jrPending')||ST.noteEditing?.())return;
 for(const k of Object.keys(SYNC_KEYS))localStorage.removeItem(PREFIX+k);
 ST.applyNotes?.({jr:'{}',todos:'[]',tseq:'511',noteTree:'[]'},true);
}
ST.journalVersion=()=>journalVersion;
async function readJournal(detached,cached){
 var head=cached===undefined?await propGet(keyOf('jr')):await ST.firstProperty(keyOf('jr'),cached&&{n:cached.n,v:cached.manifest||cached.value}),value=head.v;
 if(value&&cached&&head.n===cached.n)value=cached.value;
 else value=await ST.unpackProperty(keyOf('jr'),value);
 if(!detached){journalVersion=head.n;previousManifest=head.v&&head.v.parts?head.v:null;}
 return value;
}
ST.unpackProperty=async function(key,value){
 if(value&&value.parts){
  if(!Number.isSafeInteger(value.parts)||value.parts<1||!/^[a-z0-9-]+$/.test(value.generation))throw new Error('저장 조각 목록 오류');
  var pieces=[];
  for(var i=0;i<value.parts;i++){
   var part=await propGet(key+'.'+value.generation+'.'+i);
   if(typeof part.v!=='string')throw new Error('저장 조각을 읽지 못했어요 · '+(i+1));
   pieces.push(part.v);
  }
  value=JSON.parse(pieces.join(''));
 }
 return value;
};
ST.commitPacked=async function(key,value,version,older,limit){
 var raw=JSON.stringify(value),head=value;
 if(new Blob([raw]).size>limit){
  var generation=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(36)).join('-');
  var offset=0,count=0;
  try{while(offset<raw.length){
   var piece=raw.slice(offset,offset+12000);
   while(new Blob([JSON.stringify(piece)]).size>28500)piece=piece.slice(0,Math.ceil(piece.length/2));
   if(/[\uD800-\uDBFF]$/.test(piece))piece=piece.slice(0,-1);
   await ST.propCommit(key+'.'+generation+'.'+count,piece,0);
   offset+=piece.length;count++;
  }
  }catch(e){for(var c=0;c<count;c++)await ST.propDelete(key+'.'+generation+'.'+c).catch(err=>console.warn('미완료 일지 조각 정리 실패',err.status));throw e;}
  head={generation:generation,parts:count};
 }
 var written;
 try{written=await ST.propCommit(key,head,version);}
 catch(e){if(head!==value&&(e.status===409||e.status===400))for(var j=0;j<head.parts;j++)await ST.propDelete(key+'.'+head.generation+'.'+j).catch(err=>console.warn('미사용 일지 조각 정리 실패',err.status));throw e;}

 if(older)for(var i=0;i<older.parts;i++)ST.propDelete(key+'.'+older.generation+'.'+i).catch(e=>console.warn('이전 일지 조각 정리 실패',e.status));
 return {n:written.version.number,manifest:head.parts?head:null};
};
async function writeJournal(value){
 if(journalVersion===undefined)throw new Error('일지를 먼저 다시 불러오세요');
 const result=await ST.commitPacked(keyOf('jr'),value,journalVersion,previousManifest,28500);
 journalVersion=result.n;previousManifest=result.manifest;
}
ST.pull=function(){
 if(ST.s.mode!=='online')return Promise.resolve(false);
 var t=MI_CACHE.ticket();
 var journal=async()=>{
  try{
   const cached=await MI_CACHE.read('journal',t),value=await readJournal(false,cached||null);
   if(value&&journalVersion!==cached?.n)MI_CACHE.write('journal',{n:journalVersion,value,manifest:previousManifest},t);
   else if(!value&&cached){MI_CACHE.invalidate('journal');dropJournal(t.owner);}
   return value;
  }catch(e){if(MI_CACHE.denied(e.status)){MI_CACHE.invalidate('journal');dropJournal(t.owner);}throw e;}
 };
 async function preferences(){
  const key=keyOf('pref'),cached=await MI_CACHE.read('preferences',t);
  try{
   const fresh=await ST.firstProperty(key,cached);
   if(fresh.n&&fresh.n!==cached?.n)MI_CACHE.write('preferences',fresh,t);
   if(!fresh.n&&cached)MI_CACHE.invalidate('preferences');
   return fresh;
  }catch(e){if(MI_CACHE.denied(e.status))MI_CACHE.invalidate('preferences');throw e;}
 }
 return Promise.all([preferences(),journal()]).then(function(r){
  var changed=false,owner=ST.s.pid+':'+safe(ST.s.user);
  try{var ow=localStorage.getItem(PREFIX+'owner');
   var exact=localStorage.getItem(PREFIX+'copyOwner'),scope=MI_CACHE.owner();
   if(ow&&(ow!==owner||(exact&&exact!==scope))){
    if(localStorage.getItem(PREFIX+'jrPending')===ow){
     const draft={};
     for(const k of [...Object.keys(SYNC_KEYS),'jrPending','jrBase','jrAncestor'])draft[k]=localStorage.getItem(PREFIX+k);
     localStorage.setItem('mi-journal-draft:'+(exact||ow),JSON.stringify(draft));
    }
    Object.keys(localStorage).filter(function(k){return k.indexOf(PREFIX)===0&&k.indexOf(PREFIX+'productDraft.')!==0;}).forEach(function(k){localStorage.removeItem(k);});changed=true;}
   localStorage.setItem(PREFIX+'owner',owner);
   localStorage.setItem(PREFIX+'copyOwner',scope);
   localStorage.setItem(PREFIX+'copyFormat',MI_CACHE.format);
   const parked='mi-journal-draft:'+scope,restore=JSON.parse(localStorage.getItem(parked));
   if(restore){for(const [k,v] of Object.entries(restore))if(v!==null)localStorage.setItem(PREFIX+k,v);localStorage.removeItem(parked);changed=true;}
  }catch(e){throw Error('기기 편집 보관 실패 · '+e.message);}
  const {edits,preferences}=MI_CACHE.restorePreferences(r[0].v?.d||{});
  [{d:preferences},localStorage.getItem(PREFIX+'jrPending')===owner?null:r[1]].forEach(function(o){if(!o||!o.d)return;Object.keys(o.d).forEach(function(n){
   try{if(localStorage.getItem(PREFIX+n)!==o.d[n]){localStorage.setItem(PREFIX+n,o.d[n]);changed=true;}}catch(e){throw new Error('기기에 일지를 복원하지 못했어요 · '+e.message);}});});
  journalAncestor=(r[1]&&r[1].d)||{};
  copyOwner=owner;if(localStorage.getItem(PREFIX+'jrPending')===owner||Object.keys(edits).length)ST.queue('jr');queueJournalCopy();
  return changed;
 });
};
var pushT=0;
ST.queue=function(name){
 if(!SYNC_KEYS[name]&&name!=='req')MI_CACHE.rememberPreference(name);
 if(ST.s.mode!=='online'||ST.s.canUpdate===false)return;
 ST.s.pending++;ST.s.dirty=true;ST.s.saved='기기에 저장됨 · 서버 전송 중…';emit();
 clearTimeout(pushT);pushT=setTimeout(ST.push,1200);
};
/* 입력 직후: 기기에는 이미 저장됨, 서버 전송은 대기 */
ST.dirty=function(){if(localStorage.getItem(PREFIX+'jrBase')===null&&journalVersion!==undefined){localStorage.setItem(PREFIX+'jrAncestor',JSON.stringify(journalAncestor));localStorage.setItem(PREFIX+'jrBase',journalVersion);}if(ST.s.mode!=='online'||ST.s.canUpdate===false)return;ST.s.dirty=true;ST.s.saved='기기에 저장됨 · 서버 전송 대기';emit();};
/* 화면이 숨겨지면 전송을 시작한다. 중단된 전송은 기기 초안으로 복구한다. */
ST.flush=function(){
 if(ST.s.mode==='online'&&ST.s.dirty&&!ST.s.reloading){clearTimeout(pushT);ST.push();}
};
var pushing=Promise.resolve();
ST.push=function(){
 if(ST.s.canUpdate===false)return Promise.resolve(true);
 pushing=pushing.then(async function(){
  try{
   if(ST.s.draftError)throw new Error(ST.s.draftError);
   var sn=snapshot(),time=new Date().toISOString();
   await MI_CACHE.writePreferences(ST,keyOf('pref'),sn.pref,time);
   if(Object.keys(sn.jr).length){
    for(var attempt=0;;attempt++){
     var remote=await readJournal(),d=remote&&remote.d||{};
     var base=localStorage.getItem(PREFIX+'jrBase');
     if(base===null?JSON.stringify(journalAncestor)!==JSON.stringify(d):Number(base)!==journalVersion){
      if(ST.noteEditing&&ST.noteEditing()){ST.queue('jr');return false;}
      var current=snapshot().jr,ancestor=JSON.parse(localStorage.getItem(PREFIX+'jrAncestor')||'null')||(base===null?journalAncestor:{});
      var merged=MI_NOTE.merge(ancestor,current,d,function(day,l,r){
       function describe(x){
        if(!x)return '(삭제)';
        var details=[x.rich&&'서식 '+x.rich,x.h&&'제목 '+x.h,x.d&&'들여쓰기 '+x.d,x.m&&'표시 '+x.m,x.b&&'글머리',x.number&&'번호',x.col&&'열 너비 '+x.col,x.fold&&'접힘'].filter(Boolean);
        var body=x.img?'사진 '+(x.img.caption||x.img.n||x.img.k||'')+(x.img.width?' ('+x.img.width+'px)':''):x.tb?JSON.stringify(x.tb):x.t;
        return [body,...details].filter(Boolean).join(' · ')||'(빈 줄)';
       }
       var choice=prompt(day+' · 같은 줄을 양쪽에서 편집했어요\n기기: '+describe(l)+'\n서버: '+describe(r)+'\n1 기기 / 2 서버 / 3 둘 다 보관','3');
       if(choice==='1')return l?[l]:[];
       if(choice==='2')return r?[r]:[];
       if(choice==='3')return [l,r&&Object.assign({},r,{uid:MI_NOTE.id()})].filter(Boolean);
       throw new Error('줄 선택 대기 · 기기 초안을 보관했어요');
      });
      for(var n of Object.keys(merged))localStorage.setItem(PREFIX+n,merged[n]);
      journalAncestor=d;localStorage.setItem(PREFIX+'jrAncestor',JSON.stringify(d));localStorage.setItem(PREFIX+'jrBase',journalVersion);
      if(ST.applyNotes)ST.applyNotes(merged);
      sn.jr=merged;
     }
     try{await writeJournal({d:sn.jr,t:time});break;}
     catch(e){if(e.status!==409&&e.status!==400)throw e;if(attempt>=2){if(e.status===409)ST.queue('jr');throw e;}}
    }
    journalAncestor=sn.jr;
   }
   if(JSON.stringify(snapshot().jr)===JSON.stringify(sn.jr)){
    localStorage.removeItem(PREFIX+'jrPending');localStorage.removeItem(PREFIX+'jrBase');localStorage.removeItem(PREFIX+'jrAncestor');ST.s.pending=0;ST.s.dirty=false;
   }else {localStorage.setItem(PREFIX+'jrAncestor',JSON.stringify(journalAncestor));localStorage.setItem(PREFIX+'jrBase',journalVersion);ST.queue('jr');}
   ST.s.saved='서버에 저장됨 '+new Date().toTimeString().slice(0,5);emit();queueJournalCopy();if(ST.notesSaved)ST.notesSaved();return true;
  }catch(e){ST.s.saved='저장 실패 · '+e.message;ST.s.dirty=true;emit();return false;}
 });
 return pushing;
};

/* ── 일지 읽기용 사본 (원본 속성과 독립) ── */
var copyTimer=0,copyRunning=false,copyAgain=false,copyOwner='';
var copyNotice='<p>앱이 자동으로 만드는 사본이라 여기서 고치면 덮어써집니다</p>';
function copyEnabled(){
 var root=document.getElementById('mi');
 return ST.s.mode==='online'&&ST.s.canUpdate!==false&&ST.s.user&&copyOwner===ST.s.pid+':'+safe(ST.s.user)&&root&&root.getAttribute('data-plain')==='1';
}
function queueJournalCopy(){
 if(!copyEnabled())return;
 clearTimeout(copyTimer);
 copyTimer=setTimeout(runJournalCopy,30000);
}
async function runJournalCopy(){
 if(!copyEnabled()||ST.s.reloading)return;
 if(copyRunning){copyAgain=true;return;}
 copyRunning=true;
 try{await syncJournalCopy();ST.s.copyError='';}
 catch(e){ST.s.copyError='일지 사본 갱신 실패 · '+e.message;}
 finally{copyRunning=false;emit();if(copyAgain){copyAgain=false;queueJournalCopy();}}
}
function xmlText(s){return String(s==null?'':s).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,'');}
function xhtml(s){return escH(xmlText(s));}
function titlePart(s){return xmlText(s).replace(/[\\/:*?"<>|#&+%~{}\[\]^@\r\n\t]+/g,' ').replace(/\s+/g,' ').trim();}
function journalLine(l,number){
 var depth=Math.min(4,Math.max(0,l.d|0));
 var mark={todo:'☐',done:'☑',star:'★',urg:'!'}[l.m]||(l.b?['•','○','▪'][depth%3]:'');
 if(l.number)mark=number+'.';
 var prefix='\x26#160;\x26#160;'.repeat(depth)+(mark?mark+' ':'');
 var content=l.rich?MI_RICH.clean(xmlText(l.rich)):xhtml(l.t);
 if(l.img){
  content=l.img.n?'<ac:image'+(l.img.width?' ac:width="'+Math.min(1600,Math.max(48,Number(l.img.width)||320))+'"':'')+'><ri:attachment ri:filename="'+xhtml(l.img.n)+'"><ri:page ri:space-key="'+xhtml(ST.s.space)+'" ri:content-title="'+xhtml(ST.s.title)+'"/></ri:attachment></ac:image>':'[기기에만 있는 이미지]';if(l.img.caption)content+=' '+xhtml(l.img.caption);
 }else if(l.tb){
  content=MI_TABLE.render(l,xhtml,false);
 }
 if(!mark&&!content.trim())return '';
 if(l.tb)return (prefix?'<p>'+prefix+'</p>':'')+content;
 var tag=l.h?'h'+Math.min(6,2+Number(l.h)):'p';return '<'+tag+'>'+prefix+content+'</'+tag+'>';
}
function monthBodies(journal,year,tree){
 var days={};
 Object.keys(journal).forEach(function(key){
  var m=/^(?:(\d{4})[-/])?(\d{1,2})[-/](\d{1,2})$/.exec(key);
  var named=!m&&tree.find(n=>n.id===key&&/^\d{4}-\d{2}$/.test(n.month));
  if(!m&&!named)return;
  var month=named?named.month:(m[1]||year)+'-'+m[2].padStart(2,'0'),day=named?key:m[3].padStart(2,'0');
  var counts=[];
  var rendered=journal[key].map(function(line){
   var depth=Math.min(4,Math.max(0,line.d|0));counts.length=depth+1;
   counts[depth]=line.number?(counts[depth]||0)+1:0;return journalLine(line,counts[depth]);
  });
  var cols=MI_NOTE.groups(journal[key]),total=cols.reduce((s,c)=>s+c.width,0);
  var lines=cols.length>1?'<table><tbody><tr>'+cols.map(c=>'<td style="width:'+Math.round(c.width/total*100)+'%">'+c.items.map(i=>rendered[i]).join('')+'</td>').join('')+'</tr></tbody></table>':rendered.join('');
  if(lines)(days[month]||(days[month]={}))[day]='<h2>'+(named?xhtml(named.title):month+'-'+day)+'</h2>'+lines;
 });
 var bodies={};
 Object.keys(days).forEach(function(month){
  bodies[month]=copyNotice+Object.keys(days[month]).sort().reverse().map(function(d){return days[month][d];}).join('');
 });
 return bodies;
}
var contentApi='/rest/api/content';
/* Confluence가 저장 XHTML을 정규화해도 같은 원문을 다시 쓰지 않도록 페이지 버전과 함께 기억한다. */
async function copyDigest(html){
 if(!window.crypto||!window.crypto.subtle)return '';
 var bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(html));
 return Array.from(new Uint8Array(bytes),function(b){return b.toString(16).padStart(2,'0');}).join('');
}
function labeled(page){
 var labels=page.metadata&&page.metadata.labels;
 return labels&&labels.results.some(function(l){return l.name==='mi-journal';});
}
function addCopyLabel(id){return http('POST',contentApi+'/'+id+'/label',[{prefix:'global',name:'mi-journal'}]);}
async function copyPage(title,parent,html,page){
 var payload={type:'page',title:title,body:{storage:{representation:'storage',value:html}}};
 var needsLabel=!page||!labeled(page);
 if(page){
  if(page.body.storage.value!==html){
   payload.version={number:page.version.number+1,minorEdit:true};
   page=await http('PUT',contentApi+'/'+page.id,payload);
  }
 }else{
  payload.space={key:ST.s.space};payload.ancestors=[{id:parent}];
  page=await http('POST',contentApi,payload);
 }
 if(needsLabel)await addCopyLabel(page.id);
 return page;
}
async function syncJournalCopy(){
 var committed=await readJournal(true),data=committed&&committed.d;
 if(!data||!data.jr)return;
 var s=ST.s,year=new Date().getFullYear(),bodies=monthBodies(JSON.parse(data.jr),year,JSON.parse(data.noteTree||'[]'));
 var parentTitle='MI 일지 · '+titlePart(s.pid),user=safe(s.user);
 var suffix=' ('+user+') · '+titlePart(s.pid);
 async function sync(){
  var query='?type=page&spaceKey='+encodeURIComponent(s.space)+'&title='+encodeURIComponent(parentTitle);
  var found=await http('GET',contentApi+query+'&expand=ancestors,metadata.labels');
  var parent=found.results[0];
  if(parent){
   var ancestors=parent.ancestors||[];
   if(!ancestors.length||String(ancestors[ancestors.length-1].id)!==s.pid)throw new Error('같은 제목의 부모 페이지가 다른 위치에 있어요');
   if(!labeled(parent))await addCopyLabel(parent.id);
  }else{
   if(!Object.keys(bodies).length)return;
   parent=await copyPage(parentTitle,s.pid,'<p>사용자별 월간 일지</p>',null);
  }
  var existing={},start=0;
  do{
   var list=await http('GET',contentApi+'/'+parent.id+'/child/page?expand=version,metadata.labels&limit=100&start='+start);
   list.results.forEach(function(p){
    var m=/^일지 (\d{4}-\d{2}) · /.exec(p.title);
    if(m&&p.title.endsWith(suffix))existing[m[1]]=p;
   });
   start+=list.results.length;
  }while(list.results.length&&list._links&&list._links.next);
  var months=new Set(Object.keys(bodies));
  Object.keys(existing).forEach(function(m){if(+m.slice(0,4)===year)months.add(m);});
  for(var month of months){
   var p=existing[month],html=bodies[month]||copyNotice,digest=await copyDigest(html);
   var cacheKey=PREFIX+'journalCopy.'+s.pid+'.'+user+'.'+month;
   if(p&&p.version&&digest&&labeled(p)&&localStorage.getItem(cacheKey)===p.id+':'+p.version.number+':'+digest)continue;
   var detail=p&&await http('GET',contentApi+'/'+p.id+'?expand=version,body.storage,metadata.labels');
   var stem='일지 '+month+' · ',name=titlePart(s.name)||user;
   var title=stem+Array.from(name).slice(0,Math.max(1,250-stem.length-suffix.length)).join('')+suffix;
   var saved=await copyPage(p?p.title:title,parent.id,html,detail);
   if(digest&&saved.version){
    try{localStorage.setItem(cacheKey,saved.id+':'+saved.version.number+':'+digest);}catch(e){/* 공간 부족 시 서버 본문으로 비교 */ }
   }
  }
 }
 try{await sync();}catch(e){if(e.status!==409&&e.status!==400)throw e;await sync();}
}

/* ── 일지 이미지: 페이지 첨부파일 (일지 속성 32KB 한도 밖) ── */
/* 업로드가 끝나면 서버가 돌려준 실제 파일 이름을 돌려줌. 주소는 연결 확인이 끝나기 전에도 페이지에서 바로 계산 */
ST.attach=function(blob,name){var f=new FormData();f.append('file',blob,name);f.append('minorEdit','true');
 var pid=ST.s.pid||detectPid();
 return http('POST','/rest/api/content/'+pid+'/child/attachment',f,{form:true}).then(function(r){
  var t=r&&r.results&&r.results[0]&&r.results[0].title;if(!t)throw new Error('업로드 응답에 파일 이름이 없어요');return t;});};
ST.attUrl=function(name){var pid=ST.s.pid||detectPid();if(!pid)return '';return (ST.s.pid?ST.s.base:detectBase())+'/download/attachments/'+pid+'/'+encodeURIComponent(name);};

/* ── 댓글 (의견 남기기) ── */
function escH(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'\x26amp;','<':'\x26lt;','>':'\x26gt;','"':'\x26quot;'}[c];});}
ST.esc=escH;
ST.comment=function(html){
 return http('POST','/rest/api/content',{type:'comment',container:{id:ST.s.pid,type:'page'},body:{storage:{value:html,representation:'storage'}}});
};
ST.comments=function(tag){
 return http('GET','/rest/api/content/'+ST.s.pid+'/child/comment?expand=body.view,history&limit=100&depth=all').then(function(j){
  return(j.results||[]).filter(function(c){var t=(c.body&&c.body.view&&c.body.view.value)||'';return t.indexOf(tag)>=0;});
 });
};

/* ── 하위 페이지 (일 1건 = 페이지 1개) ── */
ST.createItem=function(o){
 /* o: {prefix:'R', title, labels:[], prop:{}, html} → {id, title, pageId} */
 if(o.prefix==='R'&&o.labels.includes('mi-req')&&ST.requests)return ST.requests.create(o.prop('')).then(r=>({id:r.id,title:r.id+' '+o.title,pageId:r.page}));
 var s=ST.s;
 return http('GET','/rest/api/content/'+s.pid+'/child/page?limit=200').then(function(j){
  var mx=0,re=new RegExp('^'+o.prefix+'-(\\d{4})');
  (j.results||[]).forEach(function(c){var m=re.exec(c.title);if(m)mx=Math.max(mx,+m[1]);});
  var n=Math.max(mx+1,2500),tries=0;
  function attempt(){
   var id=o.prefix+'-'+('0000'+n).slice(-4),title=id+' '+o.title;
   return http('POST','/rest/api/content',{type:'page',title:title,space:{key:s.space},ancestors:[{id:s.pid}],
    body:{storage:{value:o.html,representation:'storage'}},
    metadata:{labels:o.labels.map(function(l){return{prefix:'global',name:l};})}}).then(function(p){
     if(!o.prop)return{id:id,title:title,pageId:p.id};
     var val=o.prop(id),put=function(){return http('POST','/rest/api/content/'+p.id+'/property',{key:'mi.item',value:val});};
     return put().catch(function(){return put();}).then(function(){return{id:id,title:title,pageId:p.id};},function(e){
      var er=new Error('페이지 '+title+' 는 만들어졌지만 속성 저장에 실패했어요 ('+e.message+') · 그 페이지를 지우고 다시 보내 주세요');er.status=e.status;throw er;});
    },function(e){if(tries++<4&&(e.status===400||e.status===409)){n++;return attempt();}throw e;});
  }
  return attempt();
 });
};
ST.itemSave=function(pageId,val){
 if(ST.requests&&/^R-\d+$/.test(val?.id))return ST.requests.replace(pageId,val);
 return http('GET','/rest/api/content/'+pageId+'/property/mi.item').then(function(j){
  return http('PUT','/rest/api/content/'+pageId+'/property/mi.item',{key:'mi.item',value:val,version:{number:j.version.number+1}}).then(function(result){MI_HISTORY.request(j.value,val);return result;});});
};
ST.listItems=function(label){
 if(label==='mi-req'&&ST.requests)return ST.requests.load().then(rows=>rows.map(({page,...item})=>({page:{id:page,title:item.id+' '+item.t},item})));
 var s=ST.s;
 return http('GET','/rest/api/content/'+s.pid+'/child/page?limit=200&expand=metadata.labels,history').then(function(j){
  var out=[];
  return Promise.all((j.results||[]).filter(function(c){
   var ls=((c.metadata&&c.metadata.labels&&c.metadata.labels.results)||[]).map(function(l){return l.name;});return ls.indexOf(label)>=0;
  }).map(function(c){
   return http('GET','/rest/api/content/'+c.id+'/property/mi.item').then(function(p){out.push({page:c,item:p.value});}).catch(function(){});
  })).then(function(){return out;});
 });
};

/* ── 연결 진단 (사내에서 처음 확인할 때) ── */
ST.diagnose=function(step,report){
 /* step: 'basic' | 'prop' | 'comment' | 'page' ; report(label, ok, detail) */
 var s=ST.s,t=Date.now(),tag='mi-diag-'+t;
 function R(l,ok,d){report(l,ok,d||'');return ok;}
 if(step==='basic'){
  return ST.connect().then(function(ok){
   R('REST 사용자 확인',!!s.user,s.user?s.name+' ('+s.user+')':s.err);
   R('이 페이지 번호',!!s.pid,s.pid||'못 찾음');
   R('페이지·공간 읽기',ok,ok?'공간 '+s.space:s.err);
   R('Confluence 위치',true,(s.base||'(루트)')+' · '+location.protocol);
   return ok;
  });
 }
 if(step==='prop'){
  var key='mi.diag';
  return propPut(key,{t:t}).then(function(){return propGet(key);}).then(function(r){
   R('속성 쓰기·읽기',r.v&&r.v.t===t,'버전 '+r.n);return http('PUT','/rest/api/content/'+s.pid+'/property/'+key,{key:key,value:{t:t,again:1},version:{number:r.n+1}});
  }).then(function(){R('속성 버전 올려 저장',true);return true;}).catch(function(e){R('속성 저장',false,e.message);return false;});
 }
 if(step==='comment'){
  return ST.comment('<p>[MI 플랫폼 연결 테스트] 이 댓글은 지워도 돼요 · '+new Date().toLocaleString()+'</p>').then(function(c){R('댓글 쓰기',true,'댓글 '+c.id);return true;}).catch(function(e){R('댓글 쓰기',false,e.message);return false;});
 }
 if(step==='page'){
  return ST.createItem({prefix:'Z',title:'연결 테스트 (지워도 됨)',labels:['mi-diag'],prop:function(id){return{id:id,diag:true};},html:'<p>MI 플랫폼 연결 테스트 페이지입니다. 지워도 돼요.</p>'}).then(function(r){
   R('하위 페이지 만들기',true,r.title);R('라벨·속성 붙이기',true);return true;
  }).catch(function(e){R('하위 페이지 만들기',false,e.message);return false;});
 }
 return Promise.resolve(false);
};

return ST;
})();
