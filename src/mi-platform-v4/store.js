/* MI 플랫폼 v4.1 · 저장소 계층 (store.js)
   화면 코드는 이 파일의 MI_STORE 만 부릅니다. Confluence Server/DC REST(같은 출처, 보는 사람 권한)를 쓰고,
   연결이 안 되면 브라우저 localStorage 로만 동작합니다 (화면 하단에 '로컬 모드'로 표시).
   저장 위치: 앱 페이지의 content property
     mi.pref.<사용자>  테마·렌즈·밀도·위젯 배치·구조 묶기   (작은 값)
     mi.jr.<사용자>    일지·할 일                            (32KB 한도, 넘으면 경고)
   일: 앱 페이지의 하위 페이지(요청 R-xxxx) + 라벨 mi-req/mi-open + 속성 mi.item
   의견: 앱 페이지 댓글 */
var MI_STORE=(function(){
'use strict';
var ST={s:{mode:'local',user:'',name:'',pid:'',space:'',base:'',err:'',saved:'',pending:0},log:[]};
var PREFIX='mi4.',SYNC_KEYS={jr:1,todos:1,tseq:1};
var listeners=[];
function emit(){listeners.forEach(function(f){try{f(ST.s);}catch(e){}});}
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
function safe(u){return String(u||'anon').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'anon';}

function http(method,url,body,opt){
 opt=opt||{};
 var h={Accept:'application/json'};
 if(method!=='GET')h['X-Atlassian-Token']='no-check';
 if(body&&!opt.form)h['Content-Type']='application/json';
 return fetch(ST.s.base+url,{method:method,credentials:'same-origin',cache:'no-store',headers:h,body:body?(opt.form?body:JSON.stringify(body)):undefined,keepalive:!!opt.keepalive}).then(function(r){
  if(r.ok)return r.status===204?{}:r.json();
  return r.text().then(function(t){var m=t;try{m=JSON.parse(t).message||t;}catch(_){}
   var e=new Error('HTTP '+r.status+(m?' · '+String(m).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,140):''));e.status=r.status;throw e;});
 });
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
ST.propGet=propGet;ST.propPut=propPut;

/* ── 연결 확인과 처음 불러오기 ── */
ST.connect=function(){
 var s=ST.s;s.base=detectBase();s.pid=detectPid();s.mode='checking';s.err='';emit();
 return http('GET','/rest/api/user/current').then(function(u){
  s.user=u.username||u.userKey||u.accountId||'';s.name=u.displayName||s.user;
  if(!s.pid)throw new Error('이 화면이 어느 페이지에 붙어 있는지 몰라요 (페이지 번호 없음 · 앱 창이 아니라 Confluence 페이지에서 여세요)');
  return http('GET','/rest/api/content/'+s.pid+'?expand=space,version');
 }).then(function(c){
  s.space=(c.space&&c.space.key)||'';s.title=c.title||'';s.mode='online';emit();return true;
 }).catch(function(e){s.mode='local';s.err=e.message||String(e);emit();return false;});
};

/* ── 개인 저장: localStorage 를 Confluence 속성에 거울처럼 ── */
function snapshot(){
 var pref={},jr={};
 try{Object.keys(localStorage).forEach(function(k){if(k.indexOf(PREFIX)!==0)return;var n=k.slice(PREFIX.length),v=localStorage.getItem(k);
  if(n==='rl'||n==='req'||n==='owner'||n==='data')return;(SYNC_KEYS[n]?jr:pref)[n]=v;});}catch(e){}
 return{pref:pref,jr:jr};
}
function keyOf(kind){return 'mi.'+kind+'.'+safe(ST.s.user);}
ST.pull=function(){
 if(ST.s.mode!=='online')return Promise.resolve(false);
 return Promise.all([propGet(keyOf('pref')),propGet(keyOf('jr'))]).then(function(r){
  var changed=false,owner=ST.s.pid+':'+safe(ST.s.user);
  try{var ow=localStorage.getItem(PREFIX+'owner');
   if(ow&&ow!==owner){Object.keys(localStorage).filter(function(k){return k.indexOf(PREFIX)===0;}).forEach(function(k){localStorage.removeItem(k);});changed=true;}
   localStorage.setItem(PREFIX+'owner',owner);}catch(e){}
  [r[0].v,r[1].v].forEach(function(o){if(!o||!o.d)return;Object.keys(o.d).forEach(function(n){
   try{if(localStorage.getItem(PREFIX+n)!==o.d[n]){localStorage.setItem(PREFIX+n,o.d[n]);changed=true;}}catch(e){}});});
  return changed;
 });
};
var pushT=0;
ST.queue=function(name){
 if(ST.s.mode!=='online')return;
 ST.s.pending++;ST.s.dirty=true;ST.s.saved='기기에 저장됨 · 서버 전송 중…';emit();
 clearTimeout(pushT);pushT=setTimeout(ST.push,1200);
};
/* 입력 직후: 기기에는 이미 저장됨, 서버 전송은 대기 */
ST.dirty=function(){if(ST.s.mode!=='online')return;ST.s.dirty=true;ST.s.saved='기기에 저장됨 · 서버 전송 대기';emit();};
/* 화면을 떠나거나 숨길 때: 대기 중인 것을 바로 전송 (keepalive 로 페이지가 닫혀도 요청이 끝까지 감, 속성 버전은 마지막으로 안 값 사용) */
ST.flush=function(){
 if(ST.s.mode!=='online'||!ST.s.dirty||ST.s.reloading)return;clearTimeout(pushT);
 var sn=snapshot(),t=new Date().toISOString(),jobs=[['pref',{d:sn.pref,t:t}]];
 if(Object.keys(sn.jr).length){var jj={d:sn.jr,t:t};if(JSON.stringify(jj).length<=30000)jobs.push(['jr',jj]);}
 var reqs=jobs.map(function(j){var key=keyOf(j[0]),n=VER[key];
  var req=n?http('PUT','/rest/api/content/'+ST.s.pid+'/property/'+key,{key:key,value:j[1],version:{number:n+1}},{keepalive:true})
           :http('POST','/rest/api/content/'+ST.s.pid+'/property',{key:key,value:j[1]},{keepalive:true});
  return req.then(function(r){VER[key]=(r&&r.version&&r.version.number)||(n||0)+1;});});
 /* 하나라도 실패하면 대기 상태를 유지하고 다시 시도 (화면이 열려 있는 동안) */
 Promise.all(reqs).then(function(){ST.s.dirty=false;}).catch(function(){delete VER[keyOf('pref')];delete VER[keyOf('jr')];clearTimeout(pushT);pushT=setTimeout(ST.push,3000);});
};
ST.push=function(){
 var sn=snapshot(),pj={d:sn.pref,t:new Date().toISOString()},jj={d:sn.jr,t:pj.t};
 var big=JSON.stringify(jj).length;
 var over=0,jobs=[propPut(keyOf('pref'),pj)];
 if(Object.keys(sn.jr).length){
  if(big>30000)over=Math.round(big/1024);
  else jobs.push(propPut(keyOf('jr'),jj));
 }
 return Promise.all(jobs).then(function(){ST.s.pending=0;ST.s.dirty=false;
  if(over){ST.s.saved='⚠ 일지 '+over+'KB가 한도(32KB)를 넘어 일지는 서버에 저장 안 됨 · 옛 줄을 지워 주세요';ST.s.err=ST.s.saved;}
  else ST.s.saved='서버에 저장됨 '+new Date().toTimeString().slice(0,5);
  emit();return !over;})
  .catch(function(e){ST.s.saved='저장 실패 · '+e.message;emit();return false;});
};

/* ── 일지 이미지: 페이지 첨부파일 (일지 속성 32KB 한도 밖) ── */
/* 업로드가 끝나면 서버가 돌려준 실제 파일 이름을 돌려줌. 주소는 연결 확인이 끝나기 전에도 페이지에서 바로 계산 */
ST.attach=function(blob,name){var f=new FormData();f.append('file',blob,name);f.append('minorEdit','true');
 var pid=ST.s.pid||detectPid();
 return http('POST','/rest/api/content/'+pid+'/child/attachment',f,{form:true}).then(function(r){
  var t=r&&r.results&&r.results[0]&&r.results[0].title;if(!t)throw new Error('업로드 응답에 파일 이름이 없어요');return t;});};
ST.attUrl=function(name){var pid=ST.s.pid||detectPid();if(!pid)return '';return (ST.s.pid?ST.s.base:detectBase())+'/download/attachments/'+pid+'/'+encodeURIComponent(name);};

/* ── 댓글 (의견 남기기) ── */
function escH(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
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
 return http('GET','/rest/api/content/'+pageId+'/property/mi.item').then(function(j){
  return http('PUT','/rest/api/content/'+pageId+'/property/mi.item',{key:'mi.item',value:val,version:{number:j.version.number+1}});});
};
ST.listItems=function(label){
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
