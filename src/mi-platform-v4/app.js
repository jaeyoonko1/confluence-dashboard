/* MI 플랫폼 v4.1 · 화면과 상호작용 (합성 데이터 · 설정·일지·요청·의견은 store.js 로 Confluence 에 저장, 연결 안 되면 브라우저 localStorage) */
(function(){
'use strict';
var root=document.getElementById('mi'); if(!root||root.getAttribute('data-ready')) return; root.setAttribute('data-ready','1');
var D=MI_DATA;
/* 사내판(plain): Confluence 빌드는 합성 데이터 없이 빈 채로 시작 (미리보기 빌드는 합성 데모 유지, ?plain=1 로 사내판 확인) */
var PLAIN=root.getAttribute('data-plain')==='1'||new URLSearchParams(location.search).get('plain')==='1';
var TD='12/10';
var PLAIN_ALLOWED=['today','overview','notes','product','requests'];
if(PLAIN){
 D.real=true;
 ['products','issues','closed','vendors','tools','evals','know','cases','notes','requests'].forEach(function(k){D[k].length=0;});
 Object.keys(D.P).forEach(function(k){delete D.P[k];});D.journal={};D.people={};D.MODS.length=0;D.uid={p:{},s:{}};D.byUid={};
 var n0=new Date(),p2=function(x){return x<10?'0'+x:''+x;};
 D.NOW={date:(n0.getMonth()+1)+'월 '+n0.getDate()+'일 '+'일월화수목금토'.charAt(n0.getDay())+'요일',h:n0.getHours()+n0.getMinutes()/60,label:p2(n0.getHours())+':'+p2(n0.getMinutes())};
 TD=(n0.getMonth()+1)+'/'+n0.getDate();
}
const hostedCache=root.dataset.host==='confluence';
const initialCopy=MI_CACHE.ticket();
const productCopy=hostedCache&&MI_IMPORT.warm(initialCopy);
const connecting=hostedCache&&MI_STORE.connect();
const personalKeys=new Set(['jr','todos','noteTree','tseq','req']);
function personalVisible(){
 try{return !hostedCache||!!MI_CACHE.owner()&&localStorage.getItem('mi4.copyOwner')===MI_CACHE.owner()&&
  (localStorage.getItem('mi4.copyFormat')===MI_CACHE.format||!!localStorage.getItem('mi4.jrPending'));}catch(e){return false;}
}
const hadPersonal=personalVisible();
let waitingPreferences=hostedCache&&!hadPersonal;
var LS={get:function(k,d){try{if((waitingPreferences&&localStorage.getItem('mi4.owner'))||(personalKeys.has(k)&&!personalVisible()))return d;var v=localStorage.getItem('mi4.'+k);return v==null?d:JSON.parse(v);}catch(e){return d;}},set:function(k,v){var old;if(k==='req')try{old=localStorage.getItem('mi4.req');}catch(e){MI_HISTORY.fail(e);}try{localStorage.setItem('mi4.'+k,JSON.stringify(v));if(old!==undefined)MI_HISTORY.localRequests(old,v);}catch(e){}if(typeof MI_STORE!=='undefined')MI_STORE.queue(k);}};
var qs=new URLSearchParams(location.search);
var prefersDark=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches;
var S={view:'today',arg:null,lens:qs.get('lens')||LS.get('lens','work'),theme:qs.get('theme')||LS.get('theme',prefersDark?'dark':'light'),
  done:{},snooze:{},resolved:{},stageAdj:{},prodF:'all',stepTab:'his',prpTo:3,prpOnly:false,issP:'전체',issC:'전체',issS:'열림',
  evF:'전체',knTy:'전체',ovScope:'그룹 전체',openPath:'optics',stallOpen:false,extraKnow:[],extraReq:[],digest:{},lessonDone:{},chk:{0:1,1:1},vWait:{},issSt:{},issPh:{},issSn:{},evRes:{},asked:false,sheet:null,
  density:qs.get('density')||LS.get('density','compact'),wEdit:false,layout:{},jr:{},todos:[],tseq:511,jFocus:null,jHL:null,
  stG:LS.get('stG',['p','kind']),stFold:{},stOv:{},stMine:false,stDone:false,sFocus:null,cs:{p:'전체',d:'전체',a:'전체',c:'전체',v:'gal',q:''},lb:null};
if(['compact','normal','cozy'].indexOf(S.density)<0)S.density='compact';

if(!Array.isArray(S.stG)||!S.stG.length)S.stG=['p','kind'];
Object.keys(D.journal).forEach(function(d){S.jr[d]=D.journal[d].map(function(l){return {d:l[0],b:l[1],m:l[2],t:l[3]};});});
/* 목업: 일지·할일은 이 브라우저에만 저장 (설계: 월별 일지 페이지 + 주별 속성) */
(function(){var j=LS.get('jr',null);if(j&&typeof j==='object'&&Object.keys(j).every(function(d){return Array.isArray(j[d]);}))S.jr=Object.fromEntries(Object.entries(j).map(([key,lines])=>[key,lines.map(MI_NOTE.legacy)]));S.todos=LS.get('todos',[])||[];S.tseq=LS.get('tseq',511)||511;})();
/* 일지 저장: 기기(localStorage)에는 입력 즉시, 서버 전송만 뒤로 미룸 (새로고침·창 닫기 직전에도 줄이 남도록) */
var noteTree=LS.get('noteTree',[]),jSaveT=0,journalTouched=false;
function jLocal(){
 if(MI_STORE.s.reloading)return;
 try{
  var state={jr:S.jr,noteTree:noteTree,todos:S.todos,tseq:S.tseq},changed=false;
  Object.keys(state).forEach(function(k){var value=JSON.stringify(state[k]);
   if(localStorage.getItem('mi4.'+k)!==value){localStorage.setItem('mi4.'+k,value);changed=true;}
  });
  if(changed){if(sharedNotes)sharedNotes.changed();if(obsidian&&MI_STORE.s.mode!=='online')obsidian.schedule();var owner=localStorage.getItem('mi4.owner');if(owner){localStorage.setItem('mi4.jrPending',owner);MI_STORE.dirty();}}
  MI_STORE.s.draftError='';
 }catch(e){MI_STORE.s.draftError='기기 저장 실패 · '+e.message;toast(MI_STORE.s.draftError);}
}
function jSave(){journalTouched=true;if(noteTools&&!composingNote)noteTools.record();jLocal();setTimeout(jLocal,0);clearTimeout(jSaveT);jSaveT=setTimeout(function(){jLocal();MI_STORE.queue('jr');},250);}
function flushEdits(){if(journalTouched)jLocal();MI_STORE.flush();}
addEventListener('pagehide',flushEdits);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')flushEdits();});
var DN={compact:'촘촘',normal:'보통',cozy:'여유'};

/* ── 아이콘 ── */
var IC={
 today:'<circle cx="12" cy="12" r="4"/><path d="M12 2.8v1.9M12 19.3v1.9M2.8 12h1.9M19.3 12h1.9M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M5.5 18.5l1.3-1.3M17.2 6.8l1.3-1.3"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.8v1.9M12 19.3v1.9M2.8 12h1.9M19.3 12h1.9M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M5.5 18.5l1.3-1.3M17.2 6.8l1.3-1.3"/>',
 moon:'<path d="M20 14.6A8.2 8.2 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z"/>',
 overview:'<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
 layers:'<path d="M12 3.8l8.5 4.4-8.5 4.4-8.5-4.4z"/><path d="M3.5 12.2l8.5 4.4 8.5-4.4"/><path d="M3.5 16.2l8.5 4.4 8.5-4.4"/>',
 req:'<path d="M20.5 11.6a8.1 8.1 0 0 1-11.8 7.2L3.8 20l1.2-4.5a8.1 8.1 0 1 1 15.5-3.9z"/>',
 set:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
 iss:'<path d="M10.3 4.3 2.9 17.3A2 2 0 0 0 4.6 20.3h14.8a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 16.8h.01"/>',
 ven:'<path d="M14.7 6.3a3.9 3.9 0 0 0-5.1 5.1l-5.8 5.8a1.5 1.5 0 0 0 0 2.1l.9.9a1.5 1.5 0 0 0 2.1 0l5.8-5.8a3.9 3.9 0 0 0 5.1-5.1l-2.5 2.5-2.3-.6-.6-2.3z"/>',
 evl:'<path d="M9.5 3.5h5M10.5 3.5v5.3L5 18.1A1.8 1.8 0 0 0 6.6 20.7h10.8a1.8 1.8 0 0 0 1.6-2.6l-5.5-9.3V3.5"/><path d="M7.3 14.6h9.4"/>',
 know:'<path d="M4.5 5.6a2.1 2.1 0 0 1 2.1-2.1h12.9v14H6.6a2.1 2.1 0 0 0-2.1 2.1z"/><path d="M4.5 19.6a2.1 2.1 0 0 0 2.1 1.9h12.9v-4"/>',
 learn:'<path d="M2.5 9 12 4.6 21.5 9 12 13.4z"/><path d="M6.5 11v4.6c0 1.4 2.5 2.9 5.5 2.9s5.5-1.5 5.5-2.9V11"/><path d="M21.5 9v5"/>',
 tool:'<rect x="3.5" y="4.5" width="17" height="11.5" rx="2"/><path d="M8.5 20h7M12 16v4"/>',
 chg:'<path d="M4 7.5h13.5l-3.2-3.2M20 16.5H6.5l3.2 3.2"/>',
 data:'<path d="M4 4.5v15h16"/><path d="m7.5 14 3.6-3.8 3 2.8 4.9-5.5"/>',
 spark:'<path d="M11 3.8l1.8 4.6 4.6 1.8-4.6 1.8L11 16.6l-1.8-4.6L4.6 10.2l4.6-1.8z"/><path d="M18.4 14.8l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
 search:'<circle cx="11" cy="11" r="6.4"/><path d="m20 20-4.3-4.3"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 x:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
 chev:'<path d="m9.5 6 6 6-6 6"/>',
 down:'<path d="m6 9.5 6 6 6-6"/>',
 check:'<path d="m5 12.6 4.4 4.4L19 7.4"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.6V12l3 1.9"/>',
 link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
 win:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.6"/><path d="M3.5 8.6h17"/>',
 side:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.6"/><path d="M9.5 4.5v15"/>',
 copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.6a2 2 0 0 0-2-2.1h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
 arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 up:'<path d="M12 19V5.5M6.5 11 12 5.5l5.5 5.5"/>',
 dn:'<path d="M12 5v13.5M6.5 13l5.5 5.5 5.5-5.5"/>',
 diff:'<circle cx="6.5" cy="6.5" r="2.4"/><circle cx="17.5" cy="17.5" r="2.4"/><path d="M6.5 8.9V13a5 5 0 0 0 5 5h3.6M17.5 15.1V11a5 5 0 0 0-5-5H8.9"/>',
 mail:'<rect x="3.5" y="5.5" width="17" height="13" rx="2.2"/><path d="m4.2 7.2 7.8 5.8 7.8-5.8"/>',
 msg:'<path d="M4.5 6.6a2.1 2.1 0 0 1 2.1-2.1h10.8a2.1 2.1 0 0 1 2.1 2.1v7.3a2.1 2.1 0 0 1-2.1 2.1H9.3l-4.8 3.6z"/>',
 send:'<path d="M20.5 3.5 10.2 13.8M20.5 3.5l-6.3 17-4-6.7-6.7-4z"/>',
 bulb:'<path d="M9.2 18h5.6M10.2 21h3.6"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
 feedback:'<path d="M4.5 6.6a2.1 2.1 0 0 1 2.1-2.1h10.8a2.1 2.1 0 0 1 2.1 2.1v7.3a2.1 2.1 0 0 1-2.1 2.1H9.3l-4.8 3.6z"/><path d="M9 10h.01M12 10h.01M15 10h.01"/>',
 user:'<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>',
 lens:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.4"/>',
 doc:'<path d="M14 3.5H7.1a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9.8a2 2 0 0 0 2-2V8.4z"/><path d="M14 3.5v4.9h4.9M9 13h6M9 16.6h4"/>',
 file:'<path d="M14 3.5H7.1a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9.8a2 2 0 0 0 2-2V8.4z"/><path d="M14 3.5v4.9h4.9"/>',
 kbd:'<rect x="2.8" y="6" width="18.4" height="12" rx="2.4"/><path d="M6.5 10h.01M10 10h.01M13.8 10h.01M17.5 10h.01M8 14h8"/>',
 rows:'<path d="M4 6.5h16M4 10.5h16M4 14.5h16M4 18.5h16"/>',
 widget:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><path d="M17 13.5v7M13.5 17h7"/>',
 note:'<path d="M7 3.5h7.5l4 4V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M14.5 3.5v4h4M8.5 12h7M8.5 15.5h5"/>',
 tree:'<rect x="3.5" y="3.5" width="7" height="5" rx="1.4"/><rect x="12.5" y="10" width="8" height="4.5" rx="1.4"/><rect x="12.5" y="16.5" width="8" height="4.5" rx="1.4"/><path d="M7 8.5v10.3h5.5M7 12.3h5.5"/>',
 target:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.6"/><path d="M12 2.5v3.2M12 18.3v3.2M2.5 12h3.2M18.3 12h3.2"/>',
 image:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.4"/><circle cx="9" cy="10" r="1.7"/><path d="m20.5 15.8-4.6-4.6-8.7 8.3"/>',
 grip:'<path d="M9 6.5h.01M15 6.5h.01M9 12h.01M15 12h.01M9 17.5h.01M15 17.5h.01" stroke-width="3"/>',
 eyeoff:'<path d="M3.5 12S6.5 6 12 6c1.5 0 2.8.4 4 1M20.5 12s-3 6-8.5 6c-1.5 0-2.8-.4-4-1"/><path d="M4.5 19.5l15-15"/>',
 swap:'<path d="M7 4.5 3.5 8 7 11.5M3.5 8h13M17 12.5l3.5 3.5-3.5 3.5M20.5 16h-13"/>',
 left:'<path d="m14.5 6-6 6 6 6"/>',
 cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.4"/><path d="M3.5 9.6h17M8 3v4M16 3v4"/>',
 box:'<rect x="4.5" y="4.5" width="15" height="15" rx="3"/>',
 circ:'<circle cx="12" cy="12" r="7.5"/><path d="M12 12h.01" stroke-width="3"/>',
 folder:'<path d="M3.5 7.2a2 2 0 0 1 2-2h3.8l2.1 2.2h7.1a2 2 0 0 1 2 2v8.4a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
 upload:'<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9"/><path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
 reset:'<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/>'
};
/* 받침에 따라 조사 고르기: josa('유형','은','는') → 유형은 · 숫자·영문 끝도 읽는 소리로 판단 */
function josa(w,a,b){w=String(w);var ch=w.charAt(w.length-1),c=w.charCodeAt(w.length-1),bat=0,rl=0;
 if(c>=0xAC00&&c<=0xD7A3){bat=(c-0xAC00)%28;rl=bat===8;}else if(/[0-9]/.test(ch)){bat='013678'.indexOf(ch)>=0;rl='178'.indexOf(ch)>=0;}else if(/[lmnrLMNR]/.test(ch)){bat=1;rl=/[lrLR]/.test(ch);}
 if(a==='으로'&&rl)bat=0;return w+(bat?a:b);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'\x26amp;','<':'\x26lt;','>':'\x26gt;','"':'\x26quot;',"'":'\x26#39;'}[c];});}
function I(n){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(IC[n]||'')+'</svg>';}
function A(a){return ' data-a="'+esc(a)+'"';}
function av(n,lg){var p=D.people[n]||{c:'#8e8e93'};return '<span class="av'+(lg?' lg':'')+'" style="background:'+p.c+'" title="'+esc(n)+'">'+esc(String(n).charAt(0))+'</span>';}
var KT={req:['t-req','req'],set:['t-set','set'],iss:['t-iss','iss'],ven:['t-ven','ven'],evl:['t-evl','evl'],know:['t-know','know'],chg:['t-chg','chg'],data:['t-data','data'],learn:['t-learn','learn'],ai:['t-evl','spark'],tool:['t-ven','tool'],todo:['t-todo','check'],case:['t-case','target'],note:['t-chg','note']};
function tile(k,sm){var t=KT[k]||KT.req;return '<span class="tile '+t[0]+(sm?' sm':'')+'">'+I(t[1])+'</span>';}
function chip(t,c,dot){return '<span class="chip '+(c||'')+'">'+(dot?'<i></i>':'')+esc(t)+'</span>';}
var STN={red:['위험','c-red'],orange:['주의','c-orange'],green:['정상','c-green']};
function stChip(st){var s=STN[st]||STN.green;return chip(s[0],s[1],true);}
function term(k,label){return MI_NEWHIRE.term(k,label||k);}
function bar(pct,cls,plan){return '<div class="bar '+(cls||'')+'"><i data-w="'+pct+'"></i>'+(plan!=null?'<b style="left:'+plan+'%" title="계획 '+plan+'%"></b>':'')+'</div>';}
function stg(n,cls,x){var h='<span class="stg '+(cls||'')+'"'+(x?MI_NEWHIRE.scope(x.m,x.uid||x.key,x.ver,x.name):'')+'>';for(var i=0;i<6;i++)h+='<i class="'+(i<=n?'on':'')+'"'+(x?MI_NEWHIRE.stage(i):'')+'></i>';return h+'</span>';}

/* ── 지도 계산 ── */
function ptObj(pid,r){var key=pid+'/'+r[0];var stage=Math.min(5,r[4]+(S.stageAdj[key]||0));var st=r[8]||'';if(key==='HBM4-A/2160'&&S.resolved['C-0057'])st='';
  if(st==='orange'&&key==='HBM4-A/3150'&&stage>=4)st='';return {pid:pid,uid:r.uid,owners:r.owners,easy:r.easy,aliases:r.aliases,ppid:r.ppid,lot:r.lot,code:r[0],name:r[1],m:r[2],mod:r[3],stage:stage,who:r[5],dd:r[6],ver:r[7],st:st,note:r[9]||'',key:key};}
/* 한 일이 여러 스텝에 걸칠 수 있다(also): 각 스텝에서 같은 일이 보인다 (복제 없이) */
function issSteps(i){return [[i.p,i.s]].concat(i.also||[]);}
function issAt(pid,code){return D.issues.filter(function(i){return issSteps(i).some(function(x){return x[0]===pid&&x[1]===code;});});}
var PHN=['봉쇄','원인 확인','영구 조치','효과 확인'];
function issPh(i){if(S.issPh[i.id]!=null)return S.issPh[i.id];var st=S.issSt[i.id]||i.st;return st==='종결'?3:st==='모니터링'?2:st==='조치 중'?1:0;}
var pointCache=new Map(),rateCache=new Map(),statusCache=new Map();
function pts(pid){
 if(PLAIN&&pointCache.has(pid))return pointCache.get(pid);
 var points=(D.P[pid]||[]).map(function(r){return ptObj(pid,r);});
 if(PLAIN)pointCache.set(pid,points);
 return points;
}
function pt(pid,code){var r=D.P[pid]&&D.P[pid].filter(function(x){return x[0]===code;})[0];return r?ptObj(pid,r):null;}
function prod(pid){return D.products.filter(function(p){return p.id===pid;})[0];}
function rate(pid){
 if(PLAIN&&rateCache.has(pid))return rateCache.get(pid);
 var a=pts(pid),n=a.filter(p=>p.stage>=4).length,result={n:n,t:a.length,pct:a.length?Math.round(n*100/a.length):0};
 if(PLAIN)rateCache.set(pid,result);return result;
}
function pstat(pid){
 if(PLAIN&&statusCache.has(pid))return statusCache.get(pid);
 var a=pts(pid),p=prod(pid)||{plan:0},gap=p.plan-rate(pid).pct,status='green';
 if(gap>=20||a.some(x=>x.st==='red'))status='red';
 else if(gap>=10||a.some(x=>x.st==='orange'))status='orange';
 if(PLAIN)statusCache.set(pid,status);return status;
}
function heat(pid){var o={};D.MODS.forEach(function(m){o[m]={n:0,st:'none'};});pts(pid).forEach(function(x){var c=o[x.mod];c.n++;var s=x.st||'green';if(c.st==='none'||c.st==='green')c.st=s;else if(c.st==='orange'&&s==='red')c.st='red';});return o;}
function ddTxt(d){return d==null?'Lot 지남':(d===0?'오늘 도착':'D-'+d);}

/* ── 렌즈 ── */
var LENS={
 work:{n:'실무',d:'오늘 할 일부터 시작',start:'today',c:'var(--blue)'},
 setup:{n:'셋업',d:'내 MI 포인트와 Lot 도착 순서',start:'product/HBM4-A',c:'var(--indigo)'},
 eval:{n:'평가',d:'진행 중인 평가와 설비사 건',start:'evals',c:'var(--purple)'},
 pl:{n:'제품 현황',d:'내 제품의 준비율과 위험 스텝',start:'product/HBM4-A',c:'var(--teal)'},
 lead:{n:'리더',d:'위험·주의, 잘 되는 것, 부하',start:'overview',c:'var(--orange)'},
 learn:{n:'공부',d:'경로·용어·질문하기',start:'learn',c:'var(--green)'},
 req:{n:'요청자 (TD·공정)',d:'MI가 아닌 분께 보이는 화면',start:'td',c:'var(--gray)'}
};

if(!Object.prototype.hasOwnProperty.call(LENS,S.lens))S.lens='work';
var plainLens={
 work:{description:'내 큐와 오늘 일지',menu:['today','overview','notes','products','req'],widgets:['queue','lots','journal','myprod']},
 setup:{description:'제품 스텝과 Lot 도착 예정',menu:['products','today','overview','req','notes'],widgets:['lots','queue','myprod','journal']},
 eval:{description:'내 큐와 제품 준비율',menu:['today','req','products','notes','overview'],widgets:['queue','myprod','lots','journal']},
 pl:{description:'제품별 준비 현황',menu:['overview','products','today','req','notes'],widgets:['myprod','lots','journal','queue']},
 lead:{description:'전체 준비 현황과 요청',menu:['overview','req','products','today','notes'],widgets:['myprod','queue','lots','journal']},
 learn:{description:'일지에서 기록 확인',menu:['notes','today','products','overview','req'],widgets:['journal','queue','myprod','lots']},
 req:{description:'요청 접수와 진행 확인',menu:['req','today','products','overview','notes'],widgets:['queue','journal','myprod','lots']}
};
function lensStart(){
 var custom=screenUI&&screenUI.start();if(custom)return custom;
 if(!PLAIN)return LENS[S.lens].start;
 var first=plainLens[S.lens].menu[0];
 return first==='products'?(D.products.length?'product/'+D.products[0].id:'today'):first==='req'?'requests':first;
}
function productLabel(pid){
 var p=PLAIN&&prod(pid);return p?p.name+' · '+p.source:pid;
}
function productBadge(p){return PLAIN?'<small class="t3">'+esc(p.source)+'</small>':'';}

/* ── 오늘 큐 ── */
D.requests.push({id:'R-2401',p:'3DI-C',s:'2110',t:'3DI-C 초기 셋업 샘플 요청 회신',type:'기타',from:'한TD',who:'김MI',due:'12/06',stage:2,eta:'회신 대기'});
var Q=[
 {k:'iss',id:'I-0409',t:'3150 오경보 급증 · PRP v4 검증',m:['HBM4-A','3150 광학 DF','공정 변경 뒤'],due:['오늘','c-orange'],act:['검증 시작','step:HBM4-A/3150/prp'],open:'step:HBM4-A/3150/his'},
 {k:'req',id:'R-2431',t:'W05 엣지 결함 증가 원인 회신',m:['HBM4-A','3150','최TD'],due:['12:00까지','c-red'],act:['회신 초안','reply:R-2431',0],open:'item:R-2431'},
 {k:'chg',id:'C-0057',t:'공정 변경 확인 · 2160 CMP 슬러리 변경',m:['HBM4-A','2160 광학 BF','정공정'],due:['26시간 지남','c-orange'],act:['영향 확인','chg:C-0057'],open:'chg:C-0057'},
 {k:'ven',id:'V-0116',t:'초점 맵 재생성 문의 · 응답 없음',m:['설비사 A','DF-02','레시피 지원'],due:['6일 대기','c-orange'],act:['독촉 메일','nudge:V-0116',0],open:'item:V-0116'},
 {k:'set',id:'S-0218',t:'3150 광학 DF 셋업 · 작성 → 검증',m:['HBM4-A','Lot 도착 12/13'],due:['D-3','c-orange'],act:['단계 올리기','bump:HBM4-A/3150'],open:'step:HBM4-A/3150/his'},
 {k:'evl',id:'E-0031',t:'신규 IR 검사기 데모 · 데이터 분석',m:['설비사 D','측정 2차 완료'],due:['금 마감','c-gray'],act:['열기','item:E-0031'],open:'item:E-0031'},
 {k:'know',id:'K-REVIEW',t:'지식 초안 검토 2건',m:['메신저 1','메일 1','AI 정리'],due:['AI','c-purple'],act:['검토','knowreview'],open:'knowreview'}
];
var STALL=[
 {k:'req',id:'R-2401',t:'3DI-C 초기 셋업 샘플 요청 회신',m:['3DI-C','2110','한TD'],due:['4일 멈춤','c-gray'],act:['열기','item:R-2401'],open:'item:R-2401'},
 {k:'know',id:'K-0141',t:'IR 보이드 SOP 재확인',m:['K-0141','연결된 PRP가 바뀜'],due:['5일 멈춤','c-gray'],act:['열기','kc:K-0141'],open:'kc:K-0141'}
];
if(PLAIN){Q.length=0;STALL.length=0;D.requests.length=0;}
function todoQ(t){return {k:'todo',id:t.id,t:t.t,m:[t.who,'일지 '+t.day],due:[t.due?(/^\d/.test(t.due)?t.due:t.due):'날짜 없음',t.urg?'c-red':t.due==='오늘'?'c-orange':'c-gray'],act:['완료','tdone:'+t.id],open:'todo:'+t.id};}
/* 가져온 데이터가 있으면, 합성 데모 제품(HBM4-A 등)을 가리키는 항목은 숨김 */
function demoGone(txt){var m=/(HBM4-A|HB-TEST|HBM3E-B|IP-25|3DI-C)/.exec(txt||'');return !!(D.real&&m&&!D.P[m[1]]);}
function qLive(){var assigned=PLAIN?S.extraReq.filter(r=>r.stage<4&&!S.done[r.id]&&!S.snooze[r.id]&&(r.ownerKey?r.ownerKey===MI_STORE.s.user:r.who===meOf()[0])).map(r=>({k:'req',id:r.id,t:r.t,m:[r.p,r.s,r.who],due:[r.due||'미정','c-gray'],act:['열기','item:'+r.id],open:'item:'+r.id})):[];return Q.filter(function(q){return !demoGone((q.m||[])[0])&&!demoGone(q.t)&&!S.done[q.id]&&!S.snooze[q.id];}).concat(S.todos.filter(function(t){return !t.done&&!S.snooze[t.id]&&!S.done[t.id]&&(t.who===meOf()[0]||(PLAIN&&t.who==='나'));}).map(todoQ),assigned);}

/* ── 리더 예외 ── */
function exceptions(){var x=[
 {id:'x1',lv:'red',t:'HB-TEST 1310 오버레이 · Lot D-2인데 레시피 작성 중',s:'설비사 B 패치(V-0118) 응답 8일 없음 · 담당 최계측',acts:[['에스컬레이션 초안','esc:V-0118','ai'],['스텝 보기','step:HB-TEST/1310/his']]},
 {id:'x2',lv:'red',t:'HB-TEST 1320 SAT · 설비 다운 3일째',s:'부품 12/11 입고 예정 · 대안: IR 보이드로 임시 판정 (K-0130 기준)',acts:[[S.resolved.alt?'대안 요청함':'대안 적용 요청','alt',S.resolved.alt?'done':''],['설비사 건','item:V-0121']]},
 {id:'x3',lv:'orange',t:'HBM4-A 3150 광학 DF · Lot D-3, 검증 전',s:'공정 변경 뒤 오경보 급증(I-0409) · PRP v4 초안 · 담당 김MI',acts:[['스텝 보기','step:HBM4-A/3150/his']]},
 {id:'x4',lv:'orange',t:'비파괴 파트 부하 128%',s:'윤본딩 열린 일 11건 (셋업 4 · 이슈 2 · 설비사 2 · 평가 1 · 요청 2)',acts:[['일 넘기기','handoff']]},
 {id:'x5',lv:'orange',t:'E-0024 평가 56일 멈춤 · 결론 없음',s:'범프 3D 반복성 비교 · 샘플 부족으로 측정 2/3에서 멈춤',acts:[['종료 요청','evclose:E-0024'],['평가 보기','item:E-0024']]},
 {id:'x6',lv:'orange',t:'공정 변경 C-0057 · MI 확인 26시간 지남',s:'HBM4-A 2160 CMP 슬러리 변경 · 담당 김MI',acts:[[S.resolved.ping?'알림 보냄':'담당에게 알림','ping',S.resolved.ping?'done':'']]}
];
 return x.filter(function(e){if(e.id==='x6'&&S.resolved['C-0057'])return false;if(e.id==='x4'&&S.resolved.handoff)return false;if(e.id==='x5'&&S.resolved['E-0024'])return false;if(demoGone(e.t))return false;if(e.id==='x3'&&(pt('HBM4-A','3150').stage>=4))return false;return true;});}

/* ── 셸 ── */
var host=document.createElement('div');host.className='host';host.style.cssText='height:100%;position:relative;overflow:hidden';
host.innerHTML='<div class="app"><aside class="side" aria-label="탐색"></aside><main class="main"><div class="tb"></div><div class="content"></div></main></div>'+
 '<div class="scrim"></div><section class="sheet" role="dialog" aria-modal="true"></section><div class="mscrim"></div><div class="modal" role="dialog" aria-modal="true"></div>'+
 '<div class="pal" role="dialog"></div><div class="toast" role="status"></div><div class="tip"></div><div class="pop"></div><div class="lbox" role="dialog" aria-modal="true" aria-label="이미지 크게 보기"></div>';
root.appendChild(host);
var $=function(s){return host.querySelector(s);};
var el={side:$('.side'),tb:$('.tb'),content:$('.content'),scrim:$('.scrim'),sheet:$('.sheet'),mscrim:$('.mscrim'),modal:$('.modal'),pal:$('.pal'),toast:$('.toast'),tip:$('.tip'),pop:$('.pop'),lb:$('.lbox')};
var moduleConnected, moduleConnection=new Promise(function(resolve){moduleConnected=resolve;});
MI_NEWHIRE.bind({host,tip:el.tip,modal:el.modal,prefs:LS,esc,A,toast,openModal,closeModal,render,
 plain:PLAIN,hosted:root.dataset.host==='confluence',connection:moduleConnection,products:()=>D.products});

function navItem(view,label,icon,cnt,hot){if(view==='learn')view='mod-learn';var cur=(S.view===view&&(!S.arg||view==='notes'))||(view.indexOf('/')>0&&S.view+'/'+S.arg===view);
  return '<button class="ni"'+A('go:'+view)+(cur?' aria-current="page"':'')+' title="'+esc(label)+'"><span class="ic">'+I(icon)+'</span><span class="lb ell">'+esc(label)+'</span>'+(cnt!==''&&cnt!=null?'<span class="cn'+(hot?' hot':'')+'">'+esc(cnt)+'</span>':'')+'</button>';}
function meOf(){if(PLAIN)return [MI_STORE.s.name||MI_STORE.s.user||'나',LENS[S.lens].n+' 렌즈'];return {learn:['박계측','계측 파트 · 3주차'],req:['최TD','HBM4-A TD'],lead:['이파트장','광학검사 파트장'],pl:['홍길동','HBM4-A MI PL']}[S.lens]||['김MI','광학검사 파트'];}
var audienceKey='mi.versionAudience',audience=null,audienceOwner='',audienceRead;
function viewer(){return MI_STORE.s.mode==='online'?JSON.stringify([MI_STORE.s.pid,MI_STORE.s.user]):'';}
function shortName(name){return String(name||'').split('/')[0].replace(/\s+/g,'');}
function versionLabel(){
 var name=shortName(MI_STORE.s.name);
 return name&&viewer()&&viewer()===audienceOwner&&audience?.v?.some(n=>shortName(n)===name)?root.dataset.version:'';
}
function loadAudience(){
 var who=viewer();if(!who)return Promise.resolve();
 if(who===audienceOwner&&(audience||audienceRead))return audienceRead||Promise.resolve();
 audienceOwner=who;audience=null;
 audienceRead=MI_STORE.propGet(audienceKey).then(r=>{
  if(viewer()!==who||audienceOwner!==who)return;
  audience={n:r.n,v:Array.isArray(r.v)?r.v.filter(v=>typeof v==='string'):[]};
  var mode=host.querySelector('.mode');if(mode)mode.innerHTML=modeHTML();
 }).finally(()=>{if(audienceOwner===who)audienceRead=null;});
 return audienceRead;
}
function audienceForm(){
 const enabled=viewer()&&viewer()===audienceOwner&&audience;
 return '<label>버전 표시 대상(이름, 쉼표 구분)<input class="in" id="mi-audience" '+(enabled?'':'disabled ')+'value="'+esc(enabled?audience.v.join(', '):'')+'"></label><button class="btn sm" '+(enabled?'':'disabled ')+A('audiencesave')+'>대상 저장</button>';
}
async function saveAudience(){
 const input=host.querySelector('#mi-audience'),who=viewer();
 if(!who||audienceOwner!==who||!audience||input.disabled)return;
 const names=[...new Set(input.value.split(',').map(n=>n.trim()).filter(n=>shortName(n)))];
 input.disabled=true;
 try{const r=await MI_STORE.propCommit(audienceKey,names,audience.n);
  if(viewer()===who){audience={n:r.version.number,v:names};render(true);toast('버전 표시 대상을 저장했어요');}
 }catch(e){audience=null;toast('대상 저장 실패 · 연결 확인을 다시 열어 주세요 · '+e.message);}
 finally{input.disabled=false;}
}
const groupIds=['MI','TD','TL'],groupsKey='mi.userGroups';
let groups=null,groupsOwner='',groupsRead=null,groupsSaving=false;
let leftStart=!!location.hash,manualLens=false;
function groupNames(values){
 const seen=new Set();
 return (Array.isArray(values)?values:[]).filter(v=>typeof v==='string').map(v=>v.trim()).filter(v=>{
  const name=shortName(v);if(!name||seen.has(name))return false;seen.add(name);return true;
 });
}
function setGroups(value,n){
 groups={n,v:Object.fromEntries(groupIds.map(id=>[id,groupNames(value?.[id])]))};
 for(const id of ['MI','TD']){
  let list=host.querySelector('#mi-names-'+id);
  if(!list){list=document.createElement('datalist');list.id='mi-names-'+id;host.append(list);}
  list.replaceChildren(...groups.v[id].map(name=>new Option(name,name)));
 }
}
function loadGroups(expanded){
 const who=viewer();if(!who)return Promise.resolve();
 if(groupsOwner===who&&(groups||groupsRead))return groupsRead||Promise.resolve();
 groupsOwner=who;groups=null;
 const read=expanded?.version&&Object.hasOwn(expanded,'value')?Promise.resolve({v:expanded.value,n:expanded.version.number}):MI_STORE.propGet(groupsKey);
 groupsRead=read.then(r=>{if(viewer()===who&&groupsOwner===who)setGroups(r.v,r.n);})
  .finally(()=>{if(groupsOwner===who)groupsRead=null;});
 return groupsRead;
}
function applyGroupLens(){
 if(!groups||groupsOwner!==viewer()||manualLens||qs.has('lens')||leftStart||location.hash||screenUI.start()||
    S.view!==lensStart()||S.wEdit||gridEdit||composingNote||host.querySelector('.modal.on,.sheet.on,.pal.on,.pop.on')||
    document.activeElement?.closest('input,textarea,select,[contenteditable="true"]'))return;
 try{if(localStorage.getItem('mi4.lens')!==null)return;}catch(e){return;}
 const name=shortName(MI_STORE.s.name),id=['TL','TD','MI'].find(k=>groups.v[k].some(v=>shortName(v)===name));
 const lens={MI:'work',TD:'req',TL:'lead'}[id];
 if(lens&&S.lens!==lens){S.lens=lens;route();}
}
function groupsForm(){
 const enabled=viewer()&&viewer()===groupsOwner&&groups&&!groupsSaving;
 return '<fieldset id="mi-groups"'+(enabled?'':' disabled')+'><legend>사용자 그룹</legend><small>이름을 쉼표나 줄바꿈으로 구분하세요.</small><div class="row-f">'+groupIds.map(id=>
  '<label style="flex:1;min-width:0">'+id+'<textarea rows="2" class="in" data-group-names="'+id+'">'+esc(enabled?groups.v[id].join(', '):'')+'</textarea></label>').join('')+
  '</div><button class="btn sm"'+A('groupssave')+'>그룹 저장</button></fieldset>';
}
function refreshGroupForm(){
 const form=el.modal.querySelector('#mi-groups:disabled');
 if(form&&groups&&!groupsSaving)form.outerHTML=groupsForm();
}
async function saveGroups(){
 const form=el.modal.querySelector('#mi-groups'),who=viewer();
 if(!form||form.disabled||!groups||groupsOwner!==who||groupsSaving)return;
 const names=Object.fromEntries(groupIds.map(id=>[id,groupNames(form.querySelector('[data-group-names="'+id+'"]').value.split(/[,\n]/))]));
 form.disabled=true;groupsSaving=true;
 try{
  const r=await MI_STORE.propCommit(groupsKey,names,groups.n);
  if(viewer()===who){setGroups(names,r.version.number);toast('사용자 그룹을 저장했어요');}
 }catch(e){
  if(viewer()===who){
   const conflict=e.status===409||(e.status===400&&groups.n===0);
   if(conflict)groups=null;
   toast('그룹 저장 실패 · '+(conflict?'최신 명단을 확인하려면 연결 확인을 다시 열어 주세요':e.message));}
 }finally{groupsSaving=false;if(viewer()===who&&groups){if(form.isConnected)form.disabled=false;refreshGroupForm();}}
}
function modeHTML(){var m=MI_STORE.s,c=m.mode==='online'?'':m.mode==='checking'?' warn':' off',t;
 if(m.mode==='online'&&m.canUpdate===false){c=' warn';t='읽기 권한 · 내 일지는 이 기기에만 저장';}
 else if(m.mode==='online'&&(m.writeDenied?.prop||m.writeDenied?.page)){c=' warn';t=MI_LANDING.status(m,true);}
 else if(m.mode==='online')t=esc(m.name||m.user)+' · Confluence 저장'+(m.saved?' · '+esc(m.saved):'')+(m.productMigration?' · '+esc(m.productMigration):'')+(m.copyError?' · '+esc(m.copyError):'');
 else if(m.mode==='checking')t='연결 확인 중…';
 else t=MI_LANDING.status(m,root.dataset.host==='confluence');
 if(versionLabel())t+=' · '+esc(versionLabel());
 if(m.draftError)t+=' · '+esc(m.draftError);
 if(m.migrationStatus)t+=' · '+esc(m.migrationStatus);
 if(productError)t+=' · '+esc(productError);
 return '<i class="'+c.trim()+'"></i><span>'+t+'</span>';}
function sideHTML(){
 var L=LENS[S.lens],h='';
 h+='<div class="brand"><span class="logo">'+I('layers')+'</span><div><b>MI 플랫폼</b><small>'+(PLAIN?'사내판':D.real?'제품·스텝 가져옴':'합성 데이터')+'</small></div></div>';
 h+='<button class="lens"'+A('lensmenu')+' title="렌즈 바꾸기"><span class="lz" style="background:'+L.c+'"></span><span>렌즈</span><b class="ell">'+esc(screenUI.name())+'</b><span class="sp"></span>'+I('down').replace('<svg','<svg style="width:13px;height:13px;color:var(--text-3)"')+'</button>';
 h+='<nav class="nav">';
 var drafts=D.know.concat(S.extraKnow).filter(function(k){return k.st==='초안';}).length;
 var it={today:['today','오늘','today',qLive().length],overview:['overview','개요','overview',''],req:['requests',S.lens==='req'?'요청자 화면':'요청','req',D.requests.concat(S.extraReq).filter(function(r){return r.stage<4;}).length],
  iss:['issues','이슈','iss',D.issues.filter(function(i){return (S.issSt[i.id]||i.st)!=='종결';}).length,true],ven:['vendor','설비사 · 합성 예시','ven',D.vendors.length,true],evl:['evals','평가','evl',PLAIN?D.evals.length:3],
  know:['know','지식','know',drafts?'검토 '+drafts:''],learn:['learn','공부','learn',''],struct:['structure','구조','tree',''],cases:['cases','결함 사례','target',D.cases.length],notes:['notes','노트','note','']};
 function sec(hd,keys){var s=hd?'<div class="nh">'+hd+'</div>':'';keys.forEach(function(k){var x=it[k];s+=navItem(x[0],x[1],x[2],x[3],x[4]);if(k==='notes'&&S.view==='notes')s+=noteSidebar();});return s;}
 function productsMenu(){var group='';
  group+='<div class="nh">제품<span class="sp"></span><button class="ib"'+A('imp')+' title="엑셀에서 붙여넣어 가져오기" style="width:20px;height:20px;margin:-3px -2px -3px 0">'+I('upload').replace('<svg','<svg style="width:13px;height:13px"')+'</button></div>';
  D.products.forEach(function(p){var st=pstat(p.id),r=rate(p.id),cur=S.view==='product'&&S.arg===p.id;
   group+='<button class="ni"'+A('go:product/'+p.id)+(cur?' aria-current="page"':'')+' title="'+esc(productLabel(p.id)+' · 셋업률 '+r.pct+'%')+'"><span class="pd d-'+st+'"></span><span class="lb ell">'+esc(p.name||p.id)+'</span>'+productBadge(p)+'<span class="cn num">'+r.pct+'%</span></button>';});
  return group;
 }
 var custom=screenUI.menu();
 if(Array.isArray(custom)){
  custom.forEach(k=>{if(k==='products')h+=productsMenu();else if(Object.hasOwn(it,k))h+=sec('',[k]);else if(k==='td'&&!PLAIN)h+=navItem('td','내 제품 준비','layers');else if(modules.has(k)){var def=modules.registry().find(x=>x[0]===k)[1];h+=navItem(k,def.label,def.icon||'layers');}});
 }else if(PLAIN){
  plainLens[S.lens].menu.forEach(function(k){h+=k==='products'?productsMenu():sec('',[k]);});
 } else if(S.lens==='req'){
  h+=sec('',[]) + navItem('td','내 제품 준비','layers','')+navItem('know','자주 묻는 것','know','')+navItem('learn','공부','learn','');
 } else {
  var top=S.lens==='lead'?['overview','today','notes']:S.lens==='learn'?['learn','today','notes']:['today','overview','notes'];
  var work=S.lens==='eval'?['evl','ven','iss','req']:S.lens==='setup'?['iss','ven','req','evl']:['req','iss','ven','evl'];
  var mem=S.lens==='learn'?['know','cases']:['know','cases','learn'];
  h+=sec('',top);
  h+=productsMenu();
  h+=sec('일',work)+(mem.length?sec('기억',mem):'');
 }
 if(!custom)h+=modules.sidebar(function(view,label,icon){return view==='mod-data-admin'||view==='mod-requester'||(!PLAIN&&view==='mod-learn')?'':navItem(view,label,icon);});
 var ME=meOf();
 h+='</nav><div class="side-ft"><div class="me">'+av(ME[0],1)+'<div><b>'+ME[0]+'</b><small>'+ME[1]+'</small></div><span class="sp"></span><button class="ib"'+A('feedback')+' title="의견 남기기">'+I('feedback')+'</button></div>'+
  '<span data-obs-status>'+(obsidian?obsidian.chips():'')+'</span><button class="btn ghost"'+A('go:mod-data-admin')+'>저장 데이터</button><button class="mode"'+A('conn')+' title="저장소 연결 확인">'+modeHTML()+'</button></div>';
 return h;
}
function crumbHTML(){
 var c='';
 if(S.view==='product')c='<button'+A('go:overview')+'>제품</button>'+I('chev').replace('<svg','<svg style="width:12px;height:12px"')+'<b>'+esc(productLabel(S.arg))+'</b>';
 if(S.view==='notes'&&S.arg){var nn=D.notes.filter(function(n){return n.id===S.arg;})[0];c='<button'+A('go:notes')+'>노트</button>'+I('chev').replace('<svg','<svg style="width:12px;height:12px"')+'<b>'+esc((noteTree.find(n=>n.id===S.arg)||{}).title||(nn?nn.t:S.arg.replace('-','/')+' 일지'))+'</b>';}
 return c;
}
function tbHTML(c){
 return '<button class="ib"'+A('collapse')+' aria-expanded="'+!root.classList.contains('collapsed')+'" title="사이드바 접기 또는 펼치기 (Ctrl+Alt+S)">'+I('side')+'</button><div class="crumb">'+c+'</div><span class="sp"></span>'+
  '<button class="search"'+A('palette')+' title="검색 또는 명령 (Ctrl+K)">'+I('search')+'<span>검색 또는 명령</span><span class="sp"></span><span class="kbd">Ctrl K</span></button>'+
  '<button class="ib"'+A('newmenu')+' title="새로 만들기 (N)">'+I('plus')+'</button>'+
  '<button class="ib"'+A('ui:open')+' title="화면 설정 · 내 화면 만들기">'+I('widget')+'</button>'+
  '<button class="ib"'+A('density')+' title="밀도: '+DN[S.density]+' → 바꾸기 (Ctrl+Shift+.)">'+I('rows')+'</button>'+
  '<button class="ib"'+A('theme')+' title="라이트 · 다크">'+I(S.theme==='dark'?'sun':'moon')+'</button>'+
  '<button class="ib"'+A('appwin')+' title="앱 창으로 열기">'+I('win')+'</button>';
}
var lastView='',lastSidebar='',lastToolbar='',lastCrumb='',widgetLens='',productViews=new Map();
function updateToolbar(){
 var toolbar=[S.theme,S.density,root.classList.contains('collapsed')].join('|'),crumb=crumbHTML();
 if(toolbar!==lastToolbar){el.tb.innerHTML=tbHTML(crumb);lastToolbar=toolbar;}
 else if(crumb!==lastCrumb)el.tb.querySelector('.crumb').innerHTML=crumb;
 lastCrumb=crumb;
}
/* jSkip: 화면을 다시 그리는 동안 사라지는 일지 줄의 focusout 이 옛 번호로 상태를 덮어쓰지 않게 막음 */
var jSkip=0;
function render(keep){if(gridEdit&&S.view==='product'&&S.arg===gridEdit.pid)return;
 if(S.view==='mod-structure'&&el.content.querySelector('mi-structure [data-composing]'))return;
 if(gridEdit&&!finishGrid(true))return;
 jSkip++;try{
 root.setAttribute('data-theme',S.theme);root.setAttribute('data-density',S.density);
 var restoreFocus=inConf&&root.contains(document.activeElement);
 var sc=el.content.scrollTop,same=keep||(lastView===S.view+'|'+S.arg);
 if(widgetLens!==S.lens){modules.widgets(WG);widgetLens=S.lens;}
 screenUI.paint();
 root.classList.toggle('collapsed',LS.get('sideClosed',false));
 var sidebar=sideHTML(),markup=sidebar.replace(/ aria-current="page"/g,'');
 if(lastSidebar!==markup||S.view==='notes'){el.side.innerHTML=sidebar;lastSidebar=markup;}
 else {
  var path='go:'+S.view+(S.view==='product'?'/'+S.arg:'');
  el.side.querySelectorAll('.nav .ni').forEach(function(b){
   if(b.dataset.a===path&&(S.view==='notes'||!S.arg||S.view==='product'))b.setAttribute('aria-current','page');
   else b.removeAttribute('aria-current');
  });
 }
 updateToolbar();
 var isProduct=PLAIN&&S.view==='product',cached=isProduct&&productViews.get(S.arg);
 var signature=isProduct&&JSON.stringify([S.prodF,meOf()[0],productError]);
 var view=cached&&cached.signature===signature&&cached.node;
 var positions=new Map();
 if(!view&&isProduct&&!cached&&lastView==='product|'+S.arg)el.content.querySelectorAll('[data-window]').forEach(box=>positions.set(box.dataset.window,[box.scrollTop,box.scrollLeft]));
 if(!view){
  var vh;try{vh=(VIEWS[S.view]||VIEWS.today)(S.arg);}catch(e){vh='<div class="card" style="padding:16px"><b>이 화면은 가져온 데이터로 아직 그릴 수 없어요</b><div class="t3" style="font-size:12px;margin-top:6px">'+esc(e.message)+'</div><div style="margin-top:10px"><button class="btn"'+A('go:overview')+'>개요로</button></div></div>';if(window.console)console.error(e);}
  view=document.createElement('div');view.className='view'+(same||PLAIN?' still':'');view.innerHTML=vh;
  if(isProduct){productViews.set(S.arg,{node:view,signature:signature});initVirtualGrids(view);}
 }
 if(el.content.firstElementChild!==view){
  gridObserver.disconnect();el.content.replaceChildren(view);
  if(isProduct)view.querySelectorAll('[data-window]').forEach(box=>{if(box.model.start<0)gridObserver.observe(box);});
 }
 if(positions.size)view.querySelectorAll('[data-window]').forEach(function(box){
  var pos=positions.get(box.dataset.window);if(pos){box.scrollTop=pos[0];box.scrollLeft=pos[1];scrollWindow(box);}
 });
 // 맨 위에서 같은 위치를 쓰면 방금 붙인 제품 표 전체의 레이아웃이 동기 계산된다.
 if(sc)el.content.scrollTop=same?sc:0;
 lastView=S.view+'|'+S.arg;
 fillBars(el.content,same);
 requestListIfVisible();
 if(restoreFocus&&document.activeElement===document.body)root.focus({preventScroll:true});
}finally{jSkip--;}}
function fillBars(scope,now){var bs=scope.querySelectorAll('.bar>i[data-w]');var f=function(){for(var i=0;i<bs.length;i++)bs[i].style.width=bs[i].getAttribute('data-w')+'%';};
 if(now){for(var i=0;i<bs.length;i++){bs[i].style.transition='none';}f();requestAnimationFrame(function(){for(var i=0;i<bs.length;i++)bs[i].style.transition='';});}else requestAnimationFrame(function(){requestAnimationFrame(f);});
 var rs=scope.querySelectorAll('.ring .fg[data-o]');requestAnimationFrame(function(){requestAnimationFrame(function(){for(var j=0;j<rs.length;j++)rs[j].style.strokeDashoffset=rs[j].getAttribute('data-o');});});}
el.content.addEventListener('scroll',function(){el.tb.classList.toggle('scrolled',el.content.scrollTop>4);});

/* ── 라우팅 ── */
function go(path){var h='#/'+path;if(location.hash===new URL(h,location.href).hash)route();else location.hash=h;}
function route(){
 if(location.hash)leftStart=true;
 var h=decodeURIComponent((location.hash||'').replace(/^#\/?/,'')).split('/');var v=h[0];
 if(PLAIN&&v==='issues')v='mod-issues';
 if(PLAIN&&v==='vendor')v='mod-vendor';
 if(v==='learn')v='mod-learn';
 if(PLAIN&&v==='td'&&S.lens==='req')v='requests';
 if(v==='structure'&&modules.has('mod-structure'))v='mod-structure';
 if(modules.has(v)){S.view=v;S.arg=h.slice(1).join('/')||null;}
 else if(PLAIN&&(v==='case'||((v==='k'||v==='item')&&!/^R-/.test(h[1])))){S.view='today';S.arg=null;}
 else if(v==='product'&&h[1]&&prod(h[1])){S.view='product';S.arg=h[1];}
 else if(v==='step'&&h[1]&&prod(h[1])){S.view='product';S.arg=h[1];render();openStep(h[1],h[2],h[3]);return;}
 else if(v==='notes'){S.view='notes';S.arg=h[1]||null;}
 else if(v==='case'&&h[1]){S.view='cases';S.arg=null;closeSheet(true);render();openCase(h[1]);return;}
 else if((v==='item'||v==='k')&&h[1]){var ik=/^K-/.test(h[1])?'know':/^R-/.test(h[1])?'requests':/^I-/.test(h[1])?'issues':/^V-/.test(h[1])?'vendor':/^E-/.test(h[1])?'evals':/^DC-/.test(h[1])?'cases':null;
  if(ik){S.view=ik;S.arg=null;render();if(ik==='know'){if(D.know.concat(S.extraKnow).some(function(k){return k.id===h[1];}))openKnow(h[1]);}else if(ik==='cases')openCase(h[1]);else if(findItem(h[1]))openItem(h[1]);return;}
  var st0=lensStart().split('/');S.view=st0[0];S.arg=st0[1]||null;}
 else if(Object.hasOwn(VIEWS,v)&&v!=='product'&&!v.startsWith('mod-')){S.view=v;S.arg=null;}
 else {var st=lensStart().split('/');S.view=st[0]==='learn'?'mod-learn':st[0];S.arg=st[1]||null;}
 if(PLAIN&&PLAIN_ALLOWED.indexOf(S.view)<0&&!modules.has(S.view)){S.view='today';S.arg=null;}
 closeSheet(true);render();
}
window.addEventListener('hashchange',route);

/* ══════════════ 화면 ══════════════ */
var VIEWS={};
function hd(t,p,acts){return '<div class="hd"><div><h1>'+t+'</h1>'+(p?'<p>'+p+'</p>':'')+'</div>'+(acts?'<div class="acts">'+acts+'</div>':'')+'</div>';}
function rowQ(q){var hv='<div class="hv"><button class="ib"'+A('snooze:'+q.id)+' title="내일로 미루기">'+I('clock')+'</button><button class="ib"'+A('pass:'+q.id)+' title="다른 사람에게 넘기기">'+I('arrow')+'</button><button class="ib"'+A('copylink:'+q.id)+' title="링크 복사">'+I('link')+'</button></div>';
 return '<div class="rw" tabindex="0"'+A(q.open)+'>'+tile(q.k)+'<div class="mn"><div class="tt"><span class="ell">'+esc(q.t)+'</span></div><div class="mt"><span class="mono">'+esc(q.id)+'</span>'+q.m.map(function(x){return '<span class="sep"></span><span>'+esc(x)+'</span>';}).join('')+'</div></div>'+
  hv+chip(q.due[0],q.due[1])+'<button class="btn sm'+(q.act[2]?' ai':'')+'"'+A(q.act[1])+'>'+(q.act[2]?I('spark'):'')+esc(q.act[0])+'</button></div>';}

/* ── 위젯: 오늘 화면은 위젯 목록으로 그린다 (렌즈별 기본 배치 · 사람마다 저장) ── */
function wSchedule(){
 var ev=[[8.5,9.25,'파트 회의','개요 화면으로 진행','gray','go:overview'],[9.5,11.5,'DF-03 셋업 슬롯','3150 PRP v4 검증','indigo','step:HBM4-A/3150/prp'],[13,14,'설비사 A 방문','V-0115 패치 v7.2.1','teal','item:V-0115'],[14.5,15.5,'E-0031 정리','IR 데모 데이터','purple','item:E-0031'],[16,17.5,'HBM4-A 주간 점검','TD 공동 · 셋업률 68%','gray','go:product/HBM4-A']];
 var x=function(t){return ((t-8)/10*100).toFixed(2)+'%';};
 var tl='<div class="tl">';for(var t=8;t<=18;t+=2)tl+='<div class="gl" style="left:'+x(t)+'"></div>';
 tl+='<div class="ax">';for(t=8;t<=18;t+=2)tl+='<span style="left:'+x(t)+'">'+(t<10?'0':'')+t+':00</span>';tl+='</div>';
 ev.forEach(function(e){var c=e[4]==='gray'?'var(--text-3)':'var(--'+e[4]+')',ct=e[4]==='gray'?'var(--text-2)':'var(--'+e[4]+'-t)';
  tl+='<div class="ev'+(e[1]<=D.NOW.h?' past':'')+'"'+(e[5]?A(e[5]):'')+' title="'+esc(e[2]+' · '+e[3])+'" style="left:calc('+x(e[0])+' + 2px);width:calc('+((e[1]-e[0])/10*100).toFixed(2)+'% - 4px);background:color-mix(in srgb,'+c+' 13%,var(--surface));color:'+ct+';box-shadow:inset 3px 0 0 '+c+'"><b>'+esc(e[2])+'</b><span>'+esc(e[3])+'</span></div>';});
 tl+='<div class="mk" style="left:'+x(12)+';background:var(--orange)"><span style="color:var(--orange-t)">12:00 R-2431 회신</span></div>';
 tl+='<div class="mk now" style="left:'+x(D.NOW.h)+'"><span>'+D.NOW.label+'</span></div></div>';
 return '<div class="card wsch"><div class="h2" style="padding-bottom:0">오늘 일정<span class="t3">· 셋업 슬롯·방문·기한이 한 줄에</span><div class="acts"><button class="btn ghost sm"'+A('toast:개인 일정은 메일 캘린더와 연동됩니다 (3단계)')+'>캘린더 연결</button></div></div>'+tl+'</div>';}
function wQueue(){var live=qLive();
 var qh='<div class="card flush wq"><div class="h2 fh">내 큐<span class="t3">· 급한 순: 기한 지남 → 오늘 기한 → 위험 스텝 → 상대가 기다림</span></div>';
 qh+=live.length?live.map(rowQ).join(''):'<div style="padding:24px;text-align:center" class="t3">'+(PLAIN?'할 일이 없어요.<span class="landing-guide"> 오늘 일지에서 한 줄을 Ctrl+Shift+Enter로 할일로 올리면 여기에 보여요</span>':'오늘 큐를 다 비웠어요. 내일 할 일을 미리 볼까요?')+'</div>';
 if(!PLAIN)qh+='<button class="rw" style="width:100%"'+A('stall')+'><span class="tile sm t-chg">'+I('clock')+'</span><div class="mn"><div class="tt" style="font-weight:500">3일 넘게 멈춘 것 2</div></div><span class="chev">'+I(S.stallOpen?'down':'chev')+'</span></button>';
 if(S.stallOpen&&!PLAIN)qh+=STALL.map(rowQ).join('');
 return qh+'</div>';}
function wJournal(){var day=TD;
 return '<div class="card wj"><div class="h2">오늘 일지<span class="t3">· '+day+' · 한 줄씩</span><div class="acts"><button class="btn ghost sm"'+A('go:notes')+'>노트에서 열기</button></div></div>'+(localNote(day)?'':journalCapture.toolbar(day))+jRender(day)+
  '<div class="jhint t3">Ctrl+. 글머리 · Tab 들여쓰기 · Ctrl+1 표시(☐☑★!) · <span class="mono">@사람 ~12/12</span> 쓰고 Ctrl+⇧+Enter → 할일</div></div>';}
function wOvernight(){var on=[['data','DATAS 경보 · DF-03','3150 결함 수 상한(120) 초과 3 Lot · 21:40','step:HBM4-A/3150/his'],['req','R-2431 답변 추가','최TD: 비교 Lot W03 추가 · 08:12','item:R-2431'],['know','새 지식 K-0156','Cu 돌출 높이와 DF 신호 상관 · 정광학','kc:K-0156'],['case','새 결함 사례 DC-0240','3150 Al·O 파티클 · AI 초안','case:DC-0240'],['ai','AI 초안 2건','메신저 1 · 메일 1 → 검토 대기','knowreview']];
 return '<div class="card flush"><div class="h2 fh">밤사이 바뀐 것<span class="t3">· 어제 18:00 이후</span></div>'+on.map(function(o){return '<div class="rw"'+A(o[3])+'>'+tile(o[0],1)+'<div class="mn"><div class="tt" style="font-size:12.5px"><span class="ell">'+esc(o[1])+'</span></div><div class="mt">'+esc(o[2])+'</div></div><span class="chev">'+I('chev')+'</span></div>';}).join('')+'</div>';}
function wDigest(){var dg=[['msg','HBM4-A 공정방','정공정: 12/12 LOT-T018부터 CMP 시간 +5초','공정 변경으로','d1','✓ 공정 변경 C-0058로 등록 · 영향 2160·2170'],['mail','설비사 A 메일','V-0115 패치 v7.2.1 설치 13:00 확정','설비사 건에 붙이기','d2','✓ V-0115 이력에 붙였어요'],['msg','MI 광학방','이검사: 파장대 바꾼 뒤 초점 맵 다시 잡는 법','초안 보기','d3','']];
 return '<div class="aib"><div class="ai-t">'+I('spark')+'소식 요약<span class="sp"></span><span class="t3" style="font-weight:500">단톡방 4 · 메일 12</span></div><p style="font-size:12.5px;margin:4px 0 6px;color:var(--text-2)">57건을 일 1 · 공정 변경 1 · 지식 1로 정리했어요. 나머지 54건은 공유·인사라 뺐어요.</p>'+
  dg.map(function(d){var done=S.digest[d[4]];return '<div class="row-f" style="padding:5px 0;border-top:1px solid var(--sep)"><span class="t3">'+I(d[0]).replace('<svg','<svg style="width:14px;height:14px"')+'</span><div style="flex:1;min-width:0"><div class="t3" style="font-size:11px">'+esc(d[1])+'</div><div class="ell" style="font-size:12.5px">'+esc(done&&d[5]?d[5]:d[2])+'</div></div>'+(done&&d[5]?'':'<button class="btn sm"'+A('digest:'+d[4])+'>'+esc(d[3])+'</button>')+'</div>';}).join('')+'</div>';}
function wDaily(){return '<div class="card"><div class="h2" style="padding-bottom:6px">오늘의 한 장<span class="sp"></span>'+chip('3분','c-green')+'</div>'+dfArt(110)+'<div style="font-size:13px;font-weight:650;margin:8px 0 3px">'+term('DF','암시야(DF)')+'는 왜 작은 돌기에 강할까?</div><p class="t2" style="font-size:12.5px">빛을 비스듬히 비추면 평평한 면에서 반사된 빛은 렌즈를 비켜 가고, 튀어나온 곳에서 흩어진 빛만 렌즈로 들어온다. 그래서 배경은 어둡고 작은 돌기는 별처럼 빛난다.</p><div class="row-f" style="margin-top:8px"><button class="btn sm"'+A('go:learn')+'>광학 첫걸음 4단원 이어서</button><button class="btn ghost sm"'+A('step:HBM4-A/3150/his')+'>우리 스텝에서 보기</button></div></div>';}
function wLots(options){var L=[];D.products.map(function(pp){return pp.id;}).forEach(function(pid){pts(pid).forEach(function(x){if((x.dd!=null||x.lot)&&x.stage<4)L.push(x);});});
 L.sort(function(a,b){return a.lot&&b.lot?a.lot.localeCompare(b.lot):a.dd-b.dd;});
 return '<div class="card flush"><div class="h2 fh">Lot 도착 예정<span class="t3">· 준비 기한 = 첫 Lot 도착 − 2영업일</span></div>'+(L.length?'':'<div class="t3 landing-guide" style="padding:16px;text-align:center;font-size:12.5px">'+(D.products.length?'Lot 날짜가 있는 미완료 스텝이 없어요 · 스텝에 Lot 도착일을 넣으면 여기에 보여요':'제품을 가져오면 Lot 도착 예정이 여기에 보여요')+'</div>')+L.slice(0,options?.rows||6).map(function(x){var c=x.dd<=2?'c-red':x.dd<=5?'c-orange':'c-gray';
  return '<div class="rw"'+A(PLAIN&&x.uid?'gridrow:'+x.uid:'step:'+x.pid+'/'+x.code)+'>'+tile('set',1)+'<div class="mn"><div class="tt"><span class="mono t3" style="font-weight:500">'+esc(x.code)+'</span><span class="ell">'+esc(productLabel(x.pid)+' · '+x.name+' · '+x.m)+'</span></div><div class="mt">'+stg(x.stage,x.st||'',x)+'<span>'+D.STAGES[x.stage]+'</span><span class="sep"></span><span>'+esc(x.who)+'</span></div></div>'+chip(x.lot?'준비 '+MI_ISSUES.due(x.lot)+' · Lot '+x.lot:ddTxt(x.dd),c)+'</div>';}).join('')+'</div>';}
function wCases(){var L=D.cases.slice().sort(function(a,b){return mdv(b.date)-mdv(a.date);}).slice(0,3);
 return '<div class="card"><div class="h2">최근 결함 사례<span class="t3">· 이미지·원인</span><div class="acts"><button class="btn ghost sm"'+A('go:cases')+'>모두</button></div></div><div class="wcs">'+L.map(function(c){return '<button class="wci"'+A('case:'+c.id)+' title="'+esc(c.t)+'"><span class="thm">'+micro(c.img[0][0],c.img[0][2],0,c.doi)+'</span><b class="ell">'+esc(c.doi+' '+doiN(c.doi))+'</b><span class="t3 ell">'+esc(c.p+' '+c.s)+'</span></button>';}).join('')+'</div></div>';}
function wMyprod(){return '<div class="card"><div class="h2">제품 준비율<span class="t3">· 셋업률 대 계획(세로선)</span></div>'+(D.products.length?'':'<div class="t3 landing-guide" style="padding:12px 0;font-size:12.5px">제품을 가져오면 여기에 보여요</div>')+D.products.map(function(p){var r=rate(p.id),st=pstat(p.id);return '<button class="wpr"'+A('go:product/'+p.id)+'><span class="dot d-'+st+'"></span><b class="ell">'+esc(productLabel(p.id))+'</b>'+bar(r.pct,st,p.plan)+'<span class="num">'+r.pct+'%</span></button>';}).join('')+'</div>';}
function wVendor(){var L=D.vendors.slice().sort(function(a,b){return wait(b)-wait(a);}).slice(0,4);
 return '<div class="card flush"><div class="h2 fh">설비사 응답 대기<span class="t3">· 오래된 순</span></div>'+L.map(function(v){var w=wait(v),c=w>10?'c-red':w>5?'c-orange':'c-gray';return '<div class="rw"'+A('item:'+v.id)+'>'+tile('ven',1)+'<div class="mn"><div class="tt"><span class="ell">'+esc(v.t)+'</span></div><div class="mt"><span class="mono">'+v.id+'</span><span class="sep"></span>'+esc(v.v)+'</div></div>'+chip(w?w+'일 대기':'오늘 응답',c)+'</div>';}).join('')+'</div>';}
var WG={
 firstmonth:{t:'첫 30일 체크리스트',ic:'learn',d:'주차별 할 일과 끝 조건',col:'side',r:MI_NEWHIRE.checklist},
 fillcontent:{t:'채울 것',ic:'note',d:'뜻 요청 상위 5개와 오래 쓰지 않은 콘텐츠',col:'side',r:MI_NEWHIRE.fillWidget},
 inspections:{t:'내 검사 항목',ic:'layers',d:'내가 담당하는 MI 포인트와 Lot 도착일',col:'main',
  r:()=>MI_LANDING.inspections({D,pts,productLabel,stg,esc,A,name:MI_STORE.s.name||(PLAIN?'':meOf()[0])})},
 schedule:{t:'오늘 일정',ic:'cal',d:'셋업 슬롯·방문·회의·기한을 한 줄 시간표로',col:'full',r:wSchedule},
 queue:{t:'내 큐',ic:'today',d:'급한 순으로 정렬된 내 일과 바로 처리 버튼',col:'main',r:wQueue},
 journal:{t:'오늘 일지',ic:'note',d:'한 줄씩 적고 표시 · 할일로 올리기 (MI_Planner 일지)',col:'side',r:wJournal},
 overnight:{t:'밤사이 바뀐 것',ic:'clock',d:'어제 18:00 이후 경보·답변·새 지식·새 사례',col:'side',r:wOvernight},
 digest:{t:'소식 요약',ic:'spark',d:'단톡방·메일을 AI가 일·변경·지식으로 정리',col:'side',r:wDigest},
 daily:{t:'오늘의 한 장',ic:'learn',d:'3분 공부 카드 · 신입 추천',col:'side',r:wDaily},
 lots:{t:'Lot 도착 예정',ic:'layers',d:'준비 기한이 가까운 MI 포인트 순',col:'main',r:wLots},
 cases:{t:'최근 결함 사례',ic:'target',d:'새로 쌓인 사례의 이미지와 DOI',col:'side',r:wCases},
 myprod:{t:'제품 준비율',ic:'overview',d:'제품별 셋업률 대 계획',col:'side',r:wMyprod},
 vendorwait:{t:'설비사 응답 대기 · 합성 예시',ic:'ven',d:'오래 기다린 순 · 독촉은 건에서',col:'side',r:wVendor}
};
Object.entries(WG).forEach(([id,w])=>Object.assign(w,MI_UI_SCHEMA.widget(id,w)));
if(PLAIN){MI_UI_SCHEMA.unavailable.forEach(function(k){delete WG[k];});}
var WFUT=[['CQL 목록','Confluence 검색 조건으로 목록을 만들어요 (코드 없이 설정)','2단계'],['링크 모음','팀이 자주 여는 페이지·도구 바로가기','2단계'],['설비 가동','설비 24대 상태와 다운 영향','2단계'],['PRP 변경 알림','내 스텝의 PRP가 바뀌면 알려요','3단계'],['팀 위젯','파트가 만든 위젯 (검토 후 등록)','3단계']];
var WDEF={work:[['schedule','full'],['queue','main'],['overnight','main'],['journal','side'],['digest','side'],['daily','side']],
 setup:[['schedule','full'],['queue','main'],['lots','main'],['journal','side'],['overnight','side'],['vendorwait','side']],
 eval:[['schedule','full'],['queue','main'],['overnight','main'],['journal','side'],['vendorwait','side']],
 pl:[['schedule','full'],['queue','main'],['lots','main'],['myprod','side'],['journal','side'],['cases','side']],
 lead:[['queue','main'],['overnight','main'],['myprod','side'],['digest','side']],
 learn:[['schedule','full'],['queue','main'],['overnight','main'],['daily','side'],['journal','side']],
 req:[['queue','main'],['journal','side']]};
function defaultLayout(){
 if(PLAIN)return plainLens[S.lens].widgets.map(function(id,i){return [id,i<2?'main':'side'];});
 return WDEF[S.lens];
}
function lay(){
 if(!S.layout[S.lens]){
  var saved=LS.get('layout.'+S.lens,null);
  S.layout[S.lens]=(Array.isArray(saved)&&saved.every(function(x){return x&&WG[x[0]];})?saved:defaultLayout()).map(function(x){return x.slice();});
 }
 return S.layout[S.lens];
}
function saveLay(){LS.set('layout.'+S.lens,S.layout[S.lens]);}
function wwrap(id,col,options){var w=WG[id];if(!w)return '';
 if(!S.wEdit)return '<div class="wg" data-wid="'+id+'">'+w.r(options)+'</div>';
 return '<div class="wg ed" data-wid="'+id+'" data-col="'+col+'" draggable="true"><div class="wg-bar"><span class="wg-n">'+I('grip')+esc(w.t)+'</span><button class="ib"'+A('wmove:'+id+':-1')+' title="위로">'+I('up')+'</button><button class="ib"'+A('wmove:'+id+':1')+' title="아래로">'+I('down')+'</button><button class="ib"'+A('wcol:'+id)+' title="다른 칸으로 (위 · 왼쪽 · 오른쪽)">'+I('swap')+'</button><button class="ib"'+A('whide:'+id)+' title="숨기기">'+I('eyeoff')+'</button></div>'+w.r(options)+'</div>';}
function wadd(col){return '<button class="wadd" data-col="'+col+'"'+A('wgallery:'+col)+'>'+I('plus')+'위젯 추가</button>';}
/* ── 시작 가이드 (사내판 · 비어 있을 때) ── */
function guideHTML(){
 if(!PLAIN||LS.get('reduceGuidance',false)||LS.get('guideoff',0))return '';
 var man=LS.get('guide',{})||{},wrote=Object.keys(S.jr).some(function(d){return (S.jr[d]||[]).some(function(l){return l.t&&String(l.t).trim();});});
 var first=D.products[0];
 var st=[
  [MI_STORE.s.mode==='online','저장소 연결 확인','왼쪽 아래 상태 줄을 눌러 1~4번을 차례로 눌러요. ✓가 모두 나오면 여기서 적는 것이 Confluence에 저장돼요.','연결 확인','conn',1],
  [D.products.length>0,'제품·스텝 가져오기','엑셀에서 제품·스텝 표를 복사해 붙여넣어요. 양식은 자유예요. 열은 자동으로 맞추고 고칠 수 있어요.',D.products.length?'다시 붙여넣기':'엑셀에서 가져오기','imp',1],
  [!!man[3],'제품 화면에서 단계·담당·Lot 확인',first?'제품을 열어 단계·담당·Lot이 맞는지 봐요. 틀리면 엑셀을 고쳐 다시 붙여넣으면 겹치지 않고 갱신돼요(합치기).':'제품을 가져오면 사이드바에 제품이 나와요.',first?productLabel(first.id)+' 열기':'','go:product/'+(first?first.id:''),0],
  [wrote,'오늘 일지에 한 줄 적기','노트에서 오늘 일지에 한 줄 적어요. Ctrl+Shift+Enter로 할일로 올리면 내 큐에 보여요.','일지 열기','go:notes',1],
  [!!man[5],'첫 요청·이슈 남기기','N 키 또는 + 로 요청(문의하기)이나 이슈를 하나 만들어 봐요. 요청은 Confluence 하위 페이지로 저장돼요.','요청 만들기','ask',0]
 ];
 var done=st.filter(function(x){return x[0];}).length;
 return '<div class="card" style="margin-bottom:var(--gap)"><div class="h2">시작 가이드<span class="t3">· '+done+'/'+st.length+' · 지금은 비어 있어요. 아래 순서로 채우면 돼요</span><div class="acts"><button class="btn ghost sm"'+A('guideoff')+'>닫기</button></div></div>'+
  st.map(function(x,i){var n=i+1,act=x[4]&&x[5]!==undefined;return '<div class="row-f" style="gap:10px;padding:7px 0;border-top:1px solid var(--sep);align-items:flex-start"><button class="ib"'+(x[5]===0&&!x[0]?A('guidechk:'+n):'')+' style="width:20px;height:20px;border-radius:10px;flex:none;margin-top:1px;'+(x[0]?'background:var(--green);color:#fff':'box-shadow:inset 0 0 0 1.5px var(--sep-2)')+'" title="'+(x[0]?'했어요':'했으면 눌러 표시')+'">'+(x[0]?I('check').replace('<svg','<svg style="width:12px;height:12px"'):'')+'</button><div style="flex:1;min-width:0"><b style="font-size:13px">'+n+'. '+esc(x[1])+'</b><div class="t3" style="font-size:12px;line-height:1.5;margin-top:1px">'+esc(x[2])+'</div></div>'+(x[3]&&!x[0]?'<button class="btn sm'+(done===i?' pri':'')+'"'+A(x[4])+'>'+esc(x[3])+'</button>':x[3]&&x[0]&&x[4]==='imp'?'<button class="btn ghost sm"'+A(x[4])+'>'+esc(x[3])+'</button>':'')+'</div>';}).join('')+
  '<div class="t3" style="font-size:11.5px;padding-top:8px;border-top:1px solid var(--sep)">이슈·설비사·평가·지식·결함 사례 화면은 아직 비어 있어요. 일하면서 채우면 돼요. 이 안내는 <b>검색(Ctrl+K) → 시작 가이드</b>로 다시 볼 수 있어요.</div></div>';
}
VIEWS.today=function(){
 var live=qLive(),L=lay(),ME0=meOf();
 var acts=S.wEdit?'<span class="t3 ell" style="font-size:12px">끌어서 옮기거나 숨겨요 · 이 배치는 나에게만 저장돼요</span><button class="btn"'+A('wgallery:side')+'>'+I('plus')+'위젯 추가</button><button class="btn"'+A('wreset')+'>'+I('reset')+'기본값</button><button class="btn pri"'+A('wedit')+'>완료</button>'
  :'<span class="chip c-blue">내 큐 '+live.length+'</span>'+(PLAIN?'':'<span class="chip">밤사이 5</span><button class="chip"'+A('stall')+'>멈춘 것 2</button>')+'<button class="ib"'+A('wedit')+' title="화면 편집 · 위젯 추가·숨기기·옮기기">'+I('widget')+'</button>';
 var h=hd('오늘',esc(D.NOW.date)+' · '+esc(ME0[0])+(PLAIN?'':' · '+esc(ME0[1])),acts)+guideHTML();
 var f=L.filter(function(x){return x[1]==='full';}),m=L.filter(function(x){return x[1]==='main';}),s=L.filter(function(x){return x[1]==='side';});
 if(f.length||S.wEdit)h+='<div class="wcol wfull" data-col="full">'+f.map(function(x){return wwrap(x[0],'full',x[2]);}).join('')+(S.wEdit&&!f.length?'<div class="wadd wide" data-col="full">위젯을 여기로 끌면 화면 전체 폭으로 보여요</div>':'')+'</div>';
 h+='<div class="grid g-21'+(S.wEdit?' wed':'')+'"><div class="stack wcol" data-col="main">'+m.map(function(x){return wwrap(x[0],'main',x[2]);}).join('')+(S.wEdit?wadd('main'):'')+'</div><div class="stack wcol" data-col="side">'+s.map(function(x){return wwrap(x[0],'side',x[2]);}).join('')+(S.wEdit?wadd('side'):'')+'</div></div>';
 return h;
};
function wGallery(col){var L=lay(),on={};L.forEach(function(x){on[x[0]]=1;});
 openModal(mh('위젯 추가','오늘 화면에 넣을 조각을 골라요 · 내 화면에만 적용돼요','<span class="tile t-req">'+I('widget')+'</span>')+'<div class="m-b"><label class="cs-q" style="margin-bottom:10px">'+I('search')+'<input id="mi-wq" placeholder="위젯 찾기" autocomplete="off" autofocus></label><div id="mi-wl">'+wgList('',col,on)+'</div>'+
  '<div class="h2" style="margin-top:14px">곧 추가할 위젯<span class="t3">· 같은 틀(위젯 등록)로 늘려요</span></div>'+WFUT.map(function(w){return '<div class="row-f wfut"><span class="tile sm t-chg">'+I('widget')+'</span><div style="flex:1;min-width:0"><b>'+esc(w[0])+'</b><div class="t3 ell" style="font-size:12px">'+esc(w[1])+'</div></div>'+chip(w[2],'c-gray')+'</div>';}).join('')+'</div>',
  function(m){var q=m.querySelector('#mi-wq');q.addEventListener('input',function(){m.querySelector('#mi-wl').innerHTML=wgList(q.value,col,on);});});}
function wgList(q,col,on){q=(q||'').trim().toLowerCase();var ks=Object.keys(WG).filter(function(k){var w=WG[k];return !q||(w.t+' '+w.d).toLowerCase().indexOf(q)>=0;});
 return ks.map(function(k){var w=WG[k],c=col&&col!=='full'?col:w.col;return '<div class="row-f wgi"><span class="tile sm t-req">'+I(w.ic)+'</span><div style="flex:1;min-width:0"><b>'+esc(w.t)+'</b><div class="t3 ell" style="font-size:12px">'+esc(w.d)+'</div></div>'+(on[k]?chip('화면에 있음','c-green'):'<button class="btn sm"'+A('wput:'+k+':'+c)+'>'+I('plus')+(c==='main'?'왼쪽에':c==='side'?'오른쪽에':'위에')+' 추가</button>')+'</div>';}).join('')||'<div class="t3" style="padding:14px;text-align:center">맞는 위젯이 없어요</div>';}
function dfArt(hgt){return '<svg viewBox="0 0 320 '+hgt+'" style="width:100%;height:auto;stroke-width:1.6"><rect x="0" y="0" width="320" height="'+hgt+'" rx="10" fill="var(--fill)" stroke="none"/>'+
 '<path d="M20 '+(hgt-24)+'H300" stroke="var(--text-3)"/><path d="M150 '+(hgt-24)+'q6 -12 12 0" stroke="var(--text-2)" stroke-width="2"/>'+
 '<path d="M40 22 L146 '+(hgt-30)+'" stroke="var(--orange)" stroke-dasharray="4 4"/><path d="M178 '+(hgt-30)+' L282 22" stroke="var(--text-4)" stroke-dasharray="2 5"/>'+
 '<path d="M156 '+(hgt-36)+' L156 34M156 '+(hgt-36)+' L134 40M156 '+(hgt-36)+' L178 40" stroke="var(--purple)"/>'+
 '<rect x="130" y="16" width="52" height="14" rx="7" fill="var(--surface)" stroke="var(--sep-2)"/><text x="156" y="26.5" style="font-size:8.5px" text-anchor="middle" fill="var(--text-2)" stroke="none">렌즈</text>'+
 '<text x="36" y="16" style="font-size:9px" fill="var(--orange-t)" stroke="none">비스듬한 조명</text><text x="244" y="16" style="font-size:9px" fill="var(--text-3)" stroke="none">반사광은 비켜 감</text>'+
 '<text x="156" y="'+(hgt-9)+'" style="font-size:9px" text-anchor="middle" fill="var(--purple-t)" stroke="none">돌기에서 흩어진 빛만 렌즈로 들어옴</text><text x="22" y="'+(hgt-29)+'" style="font-size:8.5px" fill="var(--text-4)" stroke="none">웨이퍼 표면</text></svg>';}

VIEWS.overview=function(){
 if(PLAIN)return D.products.length?overviewPlain():hd('개요','<span class="landing-guide">제품을 가져오면 준비 현황이 여기에 모여요</span>')+guideHTML();
 var ex=exceptions(),nr=ex.filter(function(e){return e.lv==='red';}).length,no=ex.length-nr;
 var allP=0,badP=0;D.products.forEach(function(p){pts(p.id).forEach(function(x){allP++;if(x.st)badP++;});});
 var scopes=['그룹 전체','광학검사','계측','비파괴','분석·리뷰','설비'];
 var h=hd('개요','12월 10일 08:00 기준 · 색에 마우스를 올리면 판정 규칙이 보여요','<div class="seg">'+scopes.map(function(s){return '<button'+A('scope:'+s)+' aria-pressed="'+(S.ovScope===s)+'">'+s+'</button>';}).join('')+'</div><button class="btn pri"'+A('weekly')+'>'+I('doc')+'주간보고 초안</button>');
 h+='<div class="card" style="margin-bottom:var(--gap);padding:18px 20px"><div class="hero"><span class="r num">위험 '+nr+'</span><span class="o num">주의 '+no+'</span><span class="g">나머지는 정상</span></div>'+
  '<div class="row-f" style="margin-top:8px;font-size:12.5px;color:var(--text-3);flex-wrap:wrap;gap:14px"><span>MI 포인트 <b class="num" style="color:var(--text)">'+allP+'</b>개 중 <b class="num" style="color:var(--text)">'+(allP-badP)+'</b>개 정상</span><span>설비 24대 중 22대 가동 (다운 1 · PM 1)</span><span>열린 이슈 7 (S1 2)</span><span>요청 회신 중앙값 0.8일</span></div></div>';
 // 제품 준비
 h+='<div class="card flush" style="margin-bottom:var(--gap)"><div class="h2 fh">제품 준비<span class="t3">· 셋업률 대 계획(세로선) · 다음 마일스톤</span><div class="acts"><span class="t3" style="font-size:11.5px">'+chip('위험','c-red',1)+' '+chip('주의','c-orange',1)+' '+chip('정상','c-green',1)+'</span></div></div>';
 D.products.slice().sort(function(a,b){var o={red:0,orange:1,green:2};return o[pstat(a.id)]-o[pstat(b.id)]||a.dday-b.dday;}).forEach(function(p){var st=pstat(p.id),r=rate(p.id),gap=r.pct-p.plan,risk=pts(p.id).filter(function(x){return x.st;}).length;
  h+='<div class="pr"'+A('go:product/'+p.id)+' title="'+esc(st==='red'?'위험: Lot 도착 D-2 이내인데 PRP 연동 전인 스텝이 있음':st==='orange'?'주의: Lot 도착 D-5 이내 미준비 스텝 또는 확인 안 된 공정 변경이 있음':'정상: 위험·주의 조건 없음')+'"><span class="dot d-'+st+'"></span><div class="nm"><b>'+esc(p.id)+'</b><span>'+esc(p.type)+' · TD '+esc(p.td)+'</span></div>'+
   '<div class="ms">'+esc(p.next)+' <b class="num">D-'+p.dday+'</b><div class="t3" style="font-size:11.5px">'+esc(p.d)+'</div></div>'+
   '<div class="rt"><div class="lbl"><span><b class="num">'+r.pct+'%</b> · '+r.n+'/'+r.t+'</span><span class="num" style="color:'+(gap<0?(gap<=-10?'var(--red-t)':'var(--orange-t)'):'var(--green-t)')+'">계획 '+p.plan+'% · '+(gap>=0?'+':'')+gap+'%p</span></div>'+bar(r.pct,st,p.plan)+'</div>'+
   '<div>'+(risk?chip((st==='red'?'위험':'주의')+' 스텝 '+risk,st==='red'?'c-red':'c-orange'):chip('스텝 정상','c-green'))+'</div><span class="chev">'+I('chev')+'</span></div>';});
 h+='</div>';
 // 히트맵 + 예외
 var hm='<div class="card"><div class="h2">제품 × 공정 모듈<span class="t3">· 칸 숫자 = MI 포인트 수</span></div><div class="hm"><span></span>'+D.MODS.map(function(m){return '<span class="hh">'+m+'</span>';}).join('');
 D.products.forEach(function(p){var ht=heat(p.id);hm+='<span class="hp">'+esc(productLabel(p.id))+'</span>';D.MODS.forEach(function(m){var c=ht[m];hm+='<span class="cell '+c.st+'"'+(c.st==='none'?'':A('go:product/'+p.id))+' title="'+esc(p.id+' · '+m+(c.st==='none'?' · MI 포인트 없음':' · '+c.n+'개 · '+(STN[c.st]||STN.green)[0]))+'">'+(c.n||'')+'</span>';});});
 hm+='</div><div class="row-f t3" style="font-size:11.5px;margin-top:12px;gap:12px"><span class="row-f" style="gap:5px"><span class="dot d-red"></span>위험</span><span class="row-f" style="gap:5px"><span class="dot d-orange"></span>주의</span><span class="row-f" style="gap:5px"><span class="dot d-green"></span>정상</span><span class="row-f" style="gap:5px"><span class="dot" style="background:repeating-linear-gradient(135deg,transparent 0 2px,var(--text-4) 2px 3px)"></span>해당 없음</span></div></div>';
 var exh='<div class="card flush"><div class="h2 fh">리더가 볼 것<span class="t3">· 위험 먼저</span></div>'+(ex.length?ex.map(function(e,i){return '<div class="ex"><span class="no" style="background:var(--'+(e.lv==='red'?'red':'orange')+')">'+(i+1)+'</span><div class="tx"><b>'+esc(e.t)+'</b><span>'+esc(e.s)+'</span><div class="ac">'+e.acts.map(function(a){return '<button class="btn sm'+(a[2]==='ai'?' ai':'')+'"'+(a[2]==='done'?' disabled style="opacity:.6"':A(a[1]))+'>'+(a[2]==='ai'?I('spark'):a[2]==='done'?I('check'):'')+esc(a[0])+'</button>';}).join('')+'</div></div></div>';}).join(''):'<div class="t3" style="padding:20px">볼 것이 없어요. 모두 정상이에요.</div>')+'</div>';
 h+='<div class="grid g-2" style="margin-bottom:var(--gap)">'+hm+exh+'</div>';
 // 하단 3칸
 var good=[['HBM3E-B 셋업 '+rate('HBM3E-B').pct+'%, 열린 이슈 0','양산 이관 준비 정상'],['IP-25·3DI-C 계획보다 앞섬','+'+(rate('IP-25').pct-80)+'%p · +'+(rate('3DI-C').pct-20)+'%p'],['요청 회신 중앙값 0.8일','목표 1영업일 · 8주 연속 달성'],['설비 가동률 94%','다운 1대(SAT-01) 외 정상'],['이번 주 지식 +14','재사용 63회 · 검토 대기 2']];
 var load=[['광학검사',92],['계측',81],['비파괴',S.resolved.handoff?112:128],['분석·리뷰',S.resolved.handoff?80:74],['설비',88]];
 h+='<div class="grid g-3"><div class="card"><div class="h2">잘 되고 있는 것</div>'+good.map(function(g){return '<div class="ok">'+I('check')+'<div><div>'+esc(g[0])+'</div><div class="t3" style="font-size:11.5px">'+esc(g[1])+'</div></div></div>';}).join('')+'</div>'+
  '<div class="card"><div class="h2">파트별 부하<span class="t3">· 열린 일 가중치 ÷ 여력</span></div>'+load.map(function(l){var c=l[1]>130?'red':l[1]>110?'orange':'';return '<div class="ld"><span class="t2">'+l[0]+'</span>'+bar(Math.min(100,l[1]/1.4),c)+'<b style="color:'+(c?'var(--'+c+'-t)':'var(--text)')+'">'+l[1]+'%</b></div>';}).join('')+
  '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--sep);font-size:12px" class="row-f"><span class="dot d-orange"></span><span>1인 의존 설비 3대</span><span class="t3">XR-01 · XR-02 · SAT-01</span></div></div>'+
  '<div class="card"><div class="h2">흐름<span class="t3">· 최근 8주</span></div>'+[['요청 회신 중앙값','0.8일',[1.6,1.4,1.3,1.1,1.0,0.9,0.9,0.8],'green'],['이슈 열림 / 종결','7 / 12',[9,8,10,8,7,9,8,7],'orange'],['지식 카드 누적','312',[180,198,221,240,262,281,298,312],'purple']].map(function(s){return '<div class="row-f" style="padding:8px 0;border-bottom:1px solid var(--sep)"><div style="flex:1"><div class="t3" style="font-size:11.5px">'+s[0]+'</div><div style="font-size:16px;font-weight:700" class="num">'+s[1]+'</div></div>'+spark(s[2],s[3])+'</div>';}).join('')+'</div></div>';
 return h;
};
function spark(v,c){var w=120,h=34,mn=Math.min.apply(0,v),mx=Math.max.apply(0,v),r=mx-mn||1;var p=v.map(function(y,i){return (i*w/(v.length-1)).toFixed(1)+','+(h-4-(y-mn)/r*(h-8)).toFixed(1);});var last=p[p.length-1].split(',');
 return '<svg viewBox="0 0 '+w+' '+h+'" style="width:'+w+'px;height:'+h+'px;stroke:var(--'+c+');stroke-width:1.8"><polyline points="'+p.join(' ')+'"/><circle cx="'+last[0]+'" cy="'+last[1]+'" r="2.6" fill="var(--'+c+')" stroke="none"/></svg>';}

VIEWS.product=function(pid){
 if(PLAIN)return productPlain(pid);
 var p=prod(pid)||D.products[1];pid=p.id;var st=pstat(pid),r=rate(pid),all=pts(pid),me='김MI';
 var cnt=[0,0,0,0,0,0];all.forEach(function(x){cnt[x.stage]++;});
 var h=hd(esc(p.name||pid)+' '+productBadge(p)+' <span style="vertical-align:middle;margin-left:6px">'+stChip(st)+'</span>',esc(p.type)+' · TD '+esc(p.td)+' · MI PL '+esc(p.pl)+' · 공정 '+p.steps+'스텝 중 MI 포인트 '+all.length+'개',
  '<button class="btn"'+A('toast:TD 공정 흐름 엑셀을 끌어다 놓으면 스텝이 갱신돼요 (1단계 구현)')+'>'+I('file')+'공정 흐름 가져오기</button><button class="btn"'+A('copylink:product/'+pid)+'>'+I('link')+'링크 복사</button>');
 // 마일스톤
 var ms=p.ms,n=ms.length,mh='<div style="position:relative;height:58px;margin:6px 8px 0"><div style="position:absolute;left:0;right:0;top:15px;height:2px;border-radius:2px;background:var(--fill-2)"></div><div style="position:absolute;left:0;width:'+(p.msAt?50:6)+'%;top:15px;height:2px;border-radius:2px;background:var(--blue)"></div>';
 mh+='<div style="position:absolute;left:'+(p.msAt?50:6)+'%;top:6px;transform:translateX(-50%);text-align:center"><span class="dot" style="width:12px;height:12px;background:var(--red);box-shadow:0 0 0 4px color-mix(in srgb,var(--red) 18%,transparent)"></span><div style="font-size:11px;font-weight:650;color:var(--red-t);margin-top:6px">오늘</div></div>';
 ms.forEach(function(m,i){var left=p.msAt&&i<p.msAt?20:(p.msAt?50:6)+(i-(p.msAt||0)+1)*((100-(p.msAt?50:6))/(n-(p.msAt||0)+0.3));var past=p.msAt&&i<p.msAt,nx=i===(p.msAt||0);
  mh+='<div style="position:absolute;left:'+left+'%;top:9px;transform:translateX(-50%);text-align:center;white-space:nowrap"><span class="dot" style="width:12px;height:12px;background:'+(past?'var(--green)':'var(--surface)')+';box-shadow:inset 0 0 0 2px '+(past?'var(--green)':nx?'var(--blue)':'var(--sep-2)')+'"></span><div style="font-size:12px;font-weight:'+(nx?650:500)+';margin-top:5px">'+esc(m[0])+'</div><div class="t3 num" style="font-size:11px">'+esc(m[1])+(nx?' · D-'+p.dday:'')+'</div></div>';});
 mh+='</div>';
 h+='<div class="card" style="margin-bottom:var(--gap);padding:14px 18px 22px"><div class="h2" style="padding-bottom:6px">마일스톤<span class="t3">· 준비 기한 = 첫 Lot 도착 − 2영업일</span></div>'+mh+'</div>';
 // 셋업률 + 분포
 var gap=r.pct-p.plan;
 h+='<div class="grid g-21" style="margin-bottom:var(--gap)"><div class="card"><div class="h2">셋업률<span class="t3">· PRP 연동 이상 ÷ 필요한 MI 포인트</span></div><div class="row-f" style="align-items:flex-end;gap:16px;margin:2px 0 8px"><span class="bigpct">'+r.pct+'%</span><div style="padding-bottom:4px"><div class="num" style="font-weight:650;color:'+(gap<0?'var(--orange-t)':'var(--green-t)')+'">계획 '+p.plan+'% · '+(gap>=0?'+':'')+gap+'%p</div><div class="t3" style="font-size:12px">'+r.n+' / '+r.t+' · 다음 '+esc(p.next)+' 전 준비 예정 '+Math.min(r.t,r.n+Math.round((r.t-r.n)*.75))+'</div></div></div>'+burn(p,r.pct)+'</div>';
 var cols=['var(--text-4)','var(--gray)','var(--indigo)','var(--teal)','var(--blue)','var(--green)'];
 h+='<div class="card"><div class="h2">단계 분포</div><div style="display:flex;height:12px;border-radius:6px;overflow:hidden;gap:2px;margin:6px 0 14px">'+cnt.map(function(c,i){return c?'<span title="'+D.STAGES[i]+' '+c+'" style="flex:'+c+';background:'+cols[i]+'"></span>':'';}).join('')+'</div>'+
  cnt.map(function(c,i){return '<div class="row-f" style="padding:5px 0;font-size:12.5px"><span class="dot" style="background:'+cols[i]+'"></span><span class="t2">'+i+' '+D.STAGES[i]+'</span><span class="sp"></span><b class="num">'+c+'</b></div>';}).join('')+
  '<div class="t3" style="font-size:11.5px;margin-top:8px;padding-top:8px;border-top:1px solid var(--sep)">셋업 6단계: 계획 → 샘플 대기 → 레시피 작성 → 검증 → PRP 연동 → 안정(Lot 3개 무이슈)</div></div></div>';
 // 흐름
 var F=[['all','전체'],['risk','위험·주의'],['mine','내 담당']];
 var list=all.filter(function(x){return S.prodF==='all'||(S.prodF==='risk'&&x.st)||(S.prodF==='mine'&&MI_STEP_CARD.matches(x.who,x.owners,MI_STORE.s.user,me));});
 h+='<div class="card flush"><div class="h2 fh">공정 흐름<span class="t3">· 스텝을 누르면 스텝 카드</span><div class="acts"><div class="seg">'+F.map(function(f){return '<button'+A('prodf:'+f[0])+' aria-pressed="'+(S.prodF===f[0])+'">'+f[1]+'</button>';}).join('')+'</div></div></div>';
 h+='<div class="sr t3" style="min-height:30px;cursor:default;font-size:11px;font-weight:600;background:none"><span>' + term('STEP','스텝') + '</span><span>' + term('STEP DESC','이름') + '</span><span>' + term('MI 포인트','방식') + '</span><span>단계</span><span>담당</span><span>' + term('Lot','Lot') + '</span><span>상태</span><span class="pv">' + term('PRP','PRP') + '</span></div>';
 D.MODS.forEach(function(m){var rows=list.filter(function(x){return x.mod===m;});if(!rows.length)return;var hm=heat(pid)[m];
  h+='<div class="mod"><div class="mod-h"><span class="dot d-'+(hm.st==='none'?'gray':hm.st)+'"></span>'+m+'<span class="t3">'+rows.length+'</span></div>';
  rows.forEach(function(x){var sc=x.st||(x.stage>=4?'green':'');
   h+='<div class="sr"'+A('step:'+pid+'/'+x.code+'/his')+'><span class="code">'+esc(x.code)+'</span><span class="nm ell">'+esc(x.name)+'</span><span><span class="chip">'+MI_NEWHIRE.term(x.m,x.m,false)+'</span></span><span class="stl">'+stg(x.stage,sc,x)+'<span class="ell">'+D.STAGES[x.stage]+'</span></span><span class="who">'+av(x.who)+'<span class="ell">'+esc(x.who)+'</span></span><span class="dd num"'+(x.st?' style="color:var(--'+x.st+'-t);font-weight:650"':'')+'>'+MI_NEWHIRE.term('Lot',ddTxt(x.dd),false)+'</span><span>'+(x.st?chip(x.note||STN[x.st][0],x.st==='red'?'c-red':'c-orange'):x.note?chip(x.note,'c-gray'):'')+'</span><span class="pv mono t3">'+esc(x.ver)+'</span>'+
   '<span class="hv2">'+(x.stage<5?'<button class="btn sm"'+A('bump:'+pid+'/'+x.code)+'>'+I('up')+'단계 올리기</button>':'')+'<button class="btn sm"'+A('step:'+pid+'/'+x.code+'/prp')+'>PRP</button></span></div>';});
  h+='</div>';});
 if(!list.length)h+='<div class="t3" style="padding:24px;text-align:center">조건에 맞는 스텝이 없어요. <button class="btn ghost sm"'+A('prodf:all')+'>전체 보기</button></div>';
 h+='</div>';
 return h;
};
function burn(p,now){
 var W=600,H=170,L=36,R=14,T=14,B=26,xs=['9/22','10/6','10/20','11/3','11/17','12/1','12/15','12/29','1/12'];
 var plan=[4,8,16,24,32,40,48,56,62,68,72,75,82,92,94,96,98,100].map(function(v){return Math.min(100,v*p.plan/75);});
 var act=[0,4,8,16,24,32,40,44,52,56,60,64].map(function(v){return v*now/68;});act.push(now);
 var n=plan.length-1,X=function(i){return L+(W-L-R)*i/n;},Y=function(v){return T+(H-T-B)*(1-v/100);};
 var today=11.29,lot=Math.min(n,today+p.dday/5);
 var s='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;stroke-width:1.6">';
 [0,50,100].forEach(function(v){s+='<path d="M'+L+' '+Y(v)+'H'+(W-R)+'" stroke="var(--sep)"/><text x="'+(L-8)+'" y="'+(Y(v)+3.5)+'" style="font-size:10px" text-anchor="end" fill="var(--text-4)" stroke="none">'+v+'%</text>';});
 xs.forEach(function(t,i){s+='<text x="'+X(i*2)+'" y="'+(H-8)+'" style="font-size:10px" text-anchor="middle" fill="var(--text-4)" stroke="none">'+t+'</text>';});
 var ap=act.map(function(v,i){return X(i===act.length-1?today:i).toFixed(1)+','+Y(v).toFixed(1);});
 s+='<path d="M'+ap[0]+' L'+ap.join(' L')+' L'+X(today).toFixed(1)+','+Y(0)+' L'+X(0)+','+Y(0)+'Z" fill="color-mix(in srgb,var(--blue) 12%,transparent)" stroke="none"/>';
 s+='<polyline points="'+plan.map(function(v,i){return X(i).toFixed(1)+','+Y(v).toFixed(1);}).join(' ')+'" stroke="var(--text-3)" stroke-dasharray="4 4"/>';
 s+='<polyline points="'+ap.join(' ')+'" stroke="var(--blue)" stroke-width="2.2"/>';
 s+='<path d="M'+X(today)+' '+T+'V'+(H-B)+'" stroke="var(--red)" stroke-width="1.2"/><circle cx="'+X(today)+'" cy="'+Y(now)+'" r="4" fill="var(--blue)" stroke="var(--surface)" stroke-width="2"/>';
 s+='<text x="'+(X(today)+6)+'" y="'+(T+9)+'" style="font-size:10px" fill="var(--red-t)" stroke="none">오늘</text>';
 s+='<path d="M'+X(lot)+' '+T+'V'+(H-B)+'" stroke="var(--orange)" stroke-dasharray="2 3"/><text x="'+(X(lot)+5)+'" y="'+(T+22)+'" style="font-size:10px" fill="var(--orange-t)" stroke="none">'+esc(p.next)+'</text>';
 s+='<g style="font-size:10px" stroke="none"><rect x="'+(W-170)+'" y="'+(H-B-22)+'" width="8" height="2" fill="var(--blue)"/><text x="'+(W-158)+'" y="'+(H-B-18)+'" fill="var(--text-3)">실제</text><rect x="'+(W-120)+'" y="'+(H-B-22)+'" width="8" height="2" fill="var(--text-3)"/><text x="'+(W-108)+'" y="'+(H-B-18)+'" fill="var(--text-3)">계획</text></g>';
 return s+'</svg>';
}

VIEWS.issues=function(){
 var ps=['전체'].concat(D.products.map(function(p){return p.id;})),cats=['전체','레시피','설비','공정 이상','데이터'];
 var open=D.issues.map(function(i){var o=Object.assign({},i);o.st=S.issSt[i.id]||i.st;return o;});
 var nOpen=open.filter(function(i){return i.st!=='종결';}).length;
 var h=hd('이슈','열림 '+nOpen+' · S1 2 · 이번 달 종결 12 · 스텝별로 묶어 26주 이력을 함께 봐요','<button class="btn pri"'+A('newissue')+'>'+I('plus')+'이슈 기록</button>');
 h+='<div class="row-f" style="margin-bottom:var(--gap);flex-wrap:wrap;gap:6px">'+ps.map(function(p){return '<button class="chip"'+A('issp:'+p)+' aria-pressed="'+(S.issP===p)+'">'+p+'</button>';}).join('')+'<span class="sp"></span><div class="seg">'+cats.map(function(c){return '<button'+A('issc:'+c)+' aria-pressed="'+(S.issC===c)+'">'+c+'</button>';}).join('')+'</div><div class="seg">'+['열림','전체'].map(function(c){return '<button'+A('isss:'+c)+' aria-pressed="'+(S.issS===c)+'">'+c+'</button>';}).join('')+'</div></div>';
 var items=open.concat(S.issS==='전체'?D.closed.map(function(c){return {id:c.id,p:c.p,s:c.s,t:c.t,cat:c.cat,sev:'—',st:'종결',who:'',age:c.w*7,closed:1};}):[]);
 items=items.filter(function(i){return (S.issP==='전체'||i.p===S.issP)&&(S.issC==='전체'||i.cat===S.issC)&&(S.issS==='전체'||i.st!=='종결');});
 var g={},order=[];items.forEach(function(i){var k=i.p+'/'+i.s;if(!g[k]){g[k]=[];order.push(k);}g[k].push(i);});
 order.sort(function(a,b){var s=function(k){return g[k].some(function(i){return i.sev==='S1';})?0:g[k].some(function(i){return i.sev==='S2';})?1:2;};return s(a)-s(b)||g[b].length-g[a].length;});
 var cc={'레시피':'c','설비':'a','공정 이상':'b','데이터':'d'};
 h+='<div class="row-f t3" style="font-size:11.5px;gap:12px;margin:0 2px 10px"><span>26주 이슈 띠:</span><span class="row-f" style="gap:4px"><span class="strip"><i class="c"></i></span>레시피</span><span class="row-f" style="gap:4px"><span class="strip"><i class="a"></i></span>설비</span><span class="row-f" style="gap:4px"><span class="strip"><i class="b"></i></span>공정 이상</span><span class="row-f" style="gap:4px"><span class="strip"><i class="d"></i></span>데이터</span></div>';
 order.forEach(function(k){var kp=k.split('/'),x=pt(kp[0],kp[1]),hist=D.issues.concat(D.closed).filter(function(i){return i.p===kp[0]&&i.s===kp[1];});
  var cells=[];for(var w=0;w<26;w++)cells.push('');hist.forEach(function(i){var wk=i.w!=null?i.w:Math.floor(i.age/7);var idx=25-Math.min(25,wk);cells[idx]=cc[i.cat]||'c';});
  h+='<div class="card flush" style="margin-bottom:var(--gap)"><div class="row-f" style="padding:10px 12px 6px;cursor:pointer"'+A('step:'+k+'/his')+'><span class="mono t3">'+esc(kp[1])+'</span><b style="font-size:13px">'+esc(kp[0])+' · '+esc(x?x.name:'')+'</b>'+(x?chip(x.m,''):'')+'<span class="sp"></span><span class="t3" style="font-size:11.5px">26주 '+hist.length+'건</span><span class="strip">'+cells.map(function(c){return '<i class="'+c+'"></i>';}).join('')+'</span></div>';
  g[k].forEach(function(i){var sevc=i.sev==='S1'?'c-red':i.sev==='S2'?'c-orange':'c-gray';
   h+='<div class="rw"'+A('item:'+i.id)+'>'+(i.closed?'<span class="tile sm t-chg">'+I('check')+'</span>':tile('iss',1))+'<div class="mn"><div class="tt" style="font-size:12.5px"><span class="mono t3" style="font-weight:500">'+i.id+'</span><span class="ell">'+esc(i.t)+'</span></div></div>'+(i.closed?'':chip(i.sev,sevc))+chip(i.cat,'')+chip(i.st,i.st==='종결'?'c-green':i.st==='열림'?'c-red':'c-blue')+(i.who?'<span class="row-f" style="gap:5px;font-size:12px;width:76px">'+av(i.who)+esc(i.who)+'</span>':'<span style="width:76px"></span>')+'<span class="t3 num" style="font-size:12px;width:52px;text-align:right">'+(i.closed?Math.round(i.age/7)+'주 전':i.age+'일째')+'</span><span class="chev">'+I('chev')+'</span></div>';});
  h+='</div>';});
 if(!order.length)h+='<div class="card t3" style="text-align:center;padding:30px">조건에 맞는 이슈가 없어요. <button class="btn ghost sm"'+A('issp:전체')+'>필터 지우기</button></div>';
 return h;
};

VIEWS.vendor=function(){
 var h=hd('설비사','열린 건 '+D.vendors.length+' · 5영업일 넘게 응답 대기 2 · 설비 24대 중 22대 가동','<button class="btn pri"'+A('newven')+'>'+I('plus')+'설비사 건</button>');
 h+='<div class="card" style="margin-bottom:var(--gap);padding:12px 14px"><div class="h2" style="padding-bottom:8px">설비 상태<span class="t3">· 다운 설비는 영향받는 MI 포인트를 함께 표시</span></div><div class="row-f" style="flex-wrap:wrap;gap:6px">'+D.tools.map(function(t){var s=t[1];return '<span class="chip '+(s==='down'?'c-red':s==='pm'?'c-orange':'')+'" title="'+esc(t[0]+(s==='down'?' · 다운 · 영향 HB-TEST 1320, 1350':s==='pm'?' · PM 중 (12/12까지)':' · 가동'))+'"><i style="color:var(--'+(s==='down'?'red':s==='pm'?'orange':'green')+')"></i>'+t[0]+(s==='down'?' · 다운 · 영향 2':s==='pm'?' · PM':'')+'</span>';}).join('')+'</div></div>';
 var list='<div class="card flush"><div class="h2 fh">열린 설비사 건<span class="t3">· 응답 대기 오래된 순</span></div>';
 D.vendors.slice().sort(function(a,b){return wait(b)-wait(a);}).forEach(function(v){var w=wait(v),c=w>10?'red':w>5?'orange':'';
  list+='<div class="rw"'+A('item:'+v.id)+'>'+tile('ven')+'<div class="mn"><div class="tt"><span class="ell">'+esc(v.t)+'</span></div><div class="mt"><span class="mono">'+v.id+'</span><span class="sep"></span>'+esc(v.v)+'<span class="sep"></span>'+esc(v.tool)+'<span class="sep"></span>'+esc(v.type)+'<span class="sep"></span>'+esc(v.who)+'</div>'+
   '<div class="seg5 s7" style="margin-top:7px;max-width:280px">'+D.VSTAGES.map(function(s,i){return '<i class="'+(i<=v.stage?'on':'')+'" title="'+s+'"></i>';}).join('')+'</div></div>'+
   '<div style="width:120px;text-align:right"><div class="num" style="font-size:12.5px;font-weight:650;color:'+(c?'var(--'+c+'-t)':'var(--text-2)')+'">'+(w?'응답 '+w+'일 대기':'오늘 응답')+'</div><div class="t3" style="font-size:11.5px">다음 확인 '+esc(S.vWait[v.id]!=null?'12/14':v.next)+'</div></div>'+
   (w>5?'<button class="btn sm ai"'+A((v.id==='V-0118'?'esc:':'nudge:')+v.id)+'>'+I('spark')+(v.id==='V-0118'?'에스컬레이션':'독촉 메일')+'</button>':'<button class="btn sm"'+A('item:'+v.id)+'>열기</button>')+'</div>';});
 list+='</div>';
 var sc='<div class="card"><div class="h2">설비사 성적표<span class="t3">· 이번 달</span></div><table class="tbl"><tr><th>설비사</th><th>평균 응답</th><th>열린 건</th><th>재오픈</th></tr>'+[['설비사 A','2.1일',3,'0%'],['설비사 B','5.8일',1,'12%'],['설비사 C','3.0일',1,'0%'],['설비사 D','2.6일',1,'0%']].map(function(r){return '<tr><td>'+r[0]+'</td><td class="num"'+(parseFloat(r[1])>5?' style="color:var(--orange-t);font-weight:650"':'')+'>'+r[1]+'</td><td class="num">'+r[2]+'</td><td class="num">'+r[3]+'</td></tr>';}).join('')+'</table><p class="t3" style="font-size:11.5px;margin-top:10px">설비사 정기 미팅 자료로 그대로 씁니다.</p></div>';
 sc+='<div class="card"><div class="h2">규칙</div><div style="font-size:12.5px;line-height:1.7" class="t2">모든 건에는 다음 확인일이 있고, 그날 담당자의 오늘 화면에 올라와요.<br>응답 5영업일 초과 → 주의, 10일 초과 → 위험.<br>독촉·에스컬레이션 메일은 AI가 이력을 요약해 초안을 만들고, 보내는 건 사람이 해요.</div></div>';
 return h+'<div class="grid g-21">'+list+'<div class="stack">'+sc+'</div></div>';
};
function wait(v){return S.vWait[v.id]!=null?S.vWait[v.id]:v.wait;}

VIEWS.evals=function(){
 var F=['전체','진행 중','종료','멈춤'];
 var ev=D.evals.map(function(e){var o=Object.assign({},e);if(S.evRes[e.id]){o.res=S.evRes[e.id].res;o.note=S.evRes[e.id].note;o.stop=false;o.closed=1;}return o;});
 var h=hd('평가','진행 2 · 멈춤 '+ev.filter(function(e){return e.res==='멈춤';}).length+' · 올해 종료 14 · 끝난 위치와 결론을 함께 봐요','<div class="seg">'+F.map(function(f){return '<button'+A('evf:'+f)+' aria-pressed="'+(S.evF===f)+'">'+f+'</button>';}).join('')+'</div><button class="btn pri"'+A('toast:새 평가: 목적·가설·계획 단계를 먼저 정해요 (2단계 구현)')+'>'+I('plus')+'새 평가</button>');
 var rc={'채택':'c-green','기각':'c-gray','보류':'c-orange','멈춤':'c-red','진행 중':'c-blue','중단':'c-red'};
 ev.filter(function(e){return S.evF==='전체'||(S.evF==='진행 중'&&e.res==='진행 중')||(S.evF==='멈춤'&&e.res==='멈춤')||(S.evF==='종료'&&['채택','기각','보류','중단'].indexOf(e.res)>=0);}).forEach(function(e){
  var ended=['채택','기각','보류','중단'].indexOf(e.res)>=0;
  h+='<div class="card click" style="margin-bottom:var(--gap)"'+A('item:'+e.id)+'><div class="row-f" style="gap:10px">'+tile('evl')+'<div style="flex:1;min-width:0"><div class="row-f"><b style="font-size:13.5px" class="ell">'+esc(e.t)+'</b>'+chip(e.res,rc[e.res])+'</div><div class="t3" style="font-size:12px;margin-top:2px"><span class="mono">'+e.id+'</span> · '+esc(e.v)+' · '+esc(e.who)+' · 마지막 활동 '+esc(e.last)+(e.due?' · '+esc(e.due):'')+'</div></div></div>'+
   '<div style="margin:14px 0 6px 38px"><div class="seg5 s6">'+e.stages.map(function(s,i){var c='';if(e.stop&&i===e.at)c='stop';else if(ended&&i<=e.at)c='end';else if(i<e.at||(i===e.at&&!e.stop&&e.res==='진행 중'))c='on';return '<i class="'+c+'"></i>';}).join('')+'</div><div class="seg5-l s6" style="margin-top:5px">'+e.stages.map(function(s,i){return '<span'+(i===e.at?' style="color:var(--'+(e.stop?'red':'text')+'-t,var(--text));font-weight:650"':'')+'>'+s+(i===e.at?(e.stop?' · 멈춤':ended?' · 끝':' · 지금'):'')+'</span>';}).join('')+'</div></div>'+
   '<div style="margin-left:38px;font-size:12.5px" class="t2">'+esc(e.note)+(e.next?'<div style="margin-top:4px"><span class="t3">이어서 하려면 · </span>'+esc(e.next)+'</div>':'')+(e.rep?'<div style="margin-top:4px"><span class="t3">보고서 · </span><span class="mono">'+e.rep+'</span></div>':'')+'</div>'+
   (e.stop?'<div class="row-f" style="margin:10px 0 0 38px"><button class="btn sm"'+A('evclose:'+e.id)+'>결론 쓰고 종료</button><button class="btn sm ghost"'+A('toast:'+e.id+' 이어서 하기: 담당에게 샘플 확보 일정을 물었어요')+'>이어서 하기</button></div>':'')+'</div>';});
 return h;
};

VIEWS.requests=function(){
 if(S.lens==='req')return VIEWS['mod-requester']();
 var all=S.extraReq.concat(D.requests);
 var h=hd(!PLAIN&&S.lens==='req'?'내 요청':'요청','열림 '+all.filter(function(r){return r.stage<4;}).length+(PLAIN?' · 단계: 접수 → 담당 배정 → 진행 → 회신 → 완료':' · 오늘 기한 1 · 단계: 새 요청 → 담당 배정 → 진행 → 회신 → 완료'),'<button class="btn pri"'+A('ask')+'>'+I('plus')+'문의하기</button>');
 if(PLAIN&&!all.length)return h+'<div class="card t3">접수된 요청이 없어요.<span class="landing-guide"> 문의하기에서 첫 요청을 작성할 수 있어요.</span></div>';
 h+='<div class="card flush">'+all.map(function(r){return '<div class="rw"'+A('item:'+r.id)+'>'+tile('req')+'<div class="mn"><div class="tt"><span class="ell">'+esc(r.t)+'</span></div><div class="mt"><span class="mono">'+r.id+'</span><span class="sep"></span>'+esc(productLabel(r.p))+' '+esc(r.s)+'<span class="sep"></span>'+esc(r.type)+'<span class="sep"></span>'+esc(r.from)+' → '+esc(r.who)+'</div></div><div style="width:200px;flex:none"><div class="seg5">'+[0,1,2,3,4].map(function(i){return '<i class="'+(i<=r.stage?(r.stage===4?'end':'on'):'')+'"></i>';}).join('')+'</div><div class="t3 ell" style="font-size:11.5px;margin-top:4px">'+esc(r.eta)+'</div></div><span style="width:84px;flex:none;display:flex;justify-content:flex-end">'+chip(r.due||'—',String(r.due||'').startsWith('오늘')?'c-red':'c-gray')+'</span>'+miMoreButton()+'<span class="chev">'+I('chev')+'</span></div>';}).join('')+'</div>';
 return h;
};

VIEWS.know=function(){
 var tys=['전체','디펙 노하우','트러블슈팅','매뉴얼','FAQ','결정 기록','검토 대기'];
 var all=S.extraKnow.concat(D.know);var dr=all.filter(function(k){return k.st==='초안';}).length;
 var h=hd(S.lens==='req'?'자주 묻는 것':'지식','게시 312 · 이번 주 +14 · 검토 대기 '+dr+' · 모든 카드는 스텝·설비·결함에 연결돼요','<button class="btn"'+A('interview')+'>'+I('msg')+'매뉴얼 인터뷰</button><button class="btn"'+A('capture')+'>'+I('know')+'딸깍 캡처<span class="kbd" style="margin-left:4px">Ctrl ⇧ K</span></button>');
 h+='<div class="row-f" style="margin-bottom:var(--gap)"><div class="seg">'+tys.map(function(t){return '<button'+A('knty:'+t)+' aria-pressed="'+(S.knTy===t)+'">'+t+(t==='검토 대기'&&dr?' '+dr:'')+'</button>';}).join('')+'</div></div>';
 var list=all.filter(function(k){return S.knTy==='전체'||(S.knTy==='검토 대기'?k.st==='초안':k.ty===S.knTy);});
 var tc={'디펙 노하우':'c-yellow','트러블슈팅':'c-orange','매뉴얼':'c-blue','FAQ':'c-green','결정 기록':'c-indigo'};
 var cards='<div class="grid g-2">'+list.map(function(k){return '<div class="card click kc"'+A('kc:'+k.id)+'><div class="row-f">'+chip(k.ty,tc[k.ty])+(k.st==='초안'?chip('AI 초안 · 검토 대기','c-purple'):k.st==='재확인 필요'?chip('재확인 필요','c-orange'):'')+lvChip(k)+'<span class="sp"></span><span class="mono t3" style="font-size:11px">'+k.id+'</span></div><div class="kt">'+esc(k.t)+'</div><p>'+esc(k.s)+'</p><div class="row-f" style="flex-wrap:wrap;gap:4px">'+(function(){var n=D.cases.filter(function(c){return c.links.indexOf(k.id)>=0;}).length;return n?'<span class="chip c-case">'+I('target')+'근거 사례 '+n+'</span>':'';})()+k.links.map(function(l){return chip(l,'c-gray');}).join('')+'</div><div class="kf">'+av(k.who==='그룹장'?'이파트장':k.who)+esc(k.who)+'<span>· 출처 '+esc(k.src)+'</span><span class="sp"></span>'+(k.st==='초안'?'':'<span>확인 '+esc(k.ok)+' · 도움 '+k.help+'</span>')+'</div></div>';}).join('')+'</div>';
 if(!list.length)cards='<div class="card t3" style="padding:30px;text-align:center">이 종류의 카드가 아직 없어요. <button class="btn ghost sm"'+A('capture')+'>딸깍 캡처로 만들기</button></div>';
 var tools=['DF-03','BF-02','IR-01','OVL-02','TTV-01','SAT-02','XR-01','SEM-01'],cov=[[2,2,1,0],[2,1,1,1],[2,2,0,0],[1,0,0,0],[2,2,1,2],[1,0,0,0],[2,1,0,0],[0,1,2,1]];
 var cv='<div class="card"><div class="h2">매뉴얼 커버리지<span class="sp"></span><b class="num" style="font-size:15px">42%</b></div><div class="cov"><span></span><span class="t3" style="text-align:center">셋업</span><span class="t3" style="text-align:center">점검</span><span class="t3" style="text-align:center">리뷰</span><span class="t3" style="text-align:center">데이터</span>'+tools.map(function(t,i){return '<span class="mono t2">'+t+'</span>'+cov[i].map(function(v){return '<span class="c'+(v===2?' y':v===1?' d':'')+'" title="'+(v===2?'매뉴얼 있음':v===1?'초안':'없음 · 인터뷰로 만들기')+'"></span>';}).join('');}).join('')+'</div><div class="row-f t3" style="font-size:11px;margin-top:10px;gap:10px"><span class="row-f" style="gap:4px"><span class="dot" style="background:color-mix(in srgb,var(--green) 55%,transparent)"></span>있음</span><span class="row-f" style="gap:4px"><span class="dot" style="background:color-mix(in srgb,var(--yellow) 55%,transparent)"></span>초안</span><span class="row-f" style="gap:4px"><span class="dot" style="background:var(--fill-2)"></span>없음</span><span class="sp"></span><button class="btn ghost sm"'+A('interview')+'>빈칸 인터뷰</button></div></div>';
 var faq='<div class="card"><div class="h2">많이 묻는 질문<span class="t3">· 매뉴얼 우선순위</span></div>'+[['오버레이 마크 인식이 안 될 때',14],['DF 임계값 정하는 기준',11],['SAT 보이드 판정 기준',9],['TTV 기준값 어디서 보나',7]].map(function(q){return '<div class="row-f" style="padding:6px 0;font-size:12.5px;border-bottom:1px solid var(--sep)"><span class="ell" style="flex:1">'+q[0]+'</span><span class="t3 num">'+q[1]+'회</span></div>';}).join('')+'</div>';
 var cdb='<div class="card"><div class="h2">결함 사례 DB<span class="t3">· 제품·스텝·DOI별 기록</span><div class="acts"><button class="btn ghost sm"'+A('go:cases')+'>열기</button></div></div><p class="t2" style="font-size:12px;line-height:1.55;margin-bottom:8px">디펙 노하우는 여러 사례에서 뽑은 <b>일반 규칙</b>, 결함 사례는 한 건 한 건의 <b>이미지·TEM·원인 기록</b>이에요. 서로 연결돼요.</p>'+D.dois.filter(function(d){return D.cases.some(function(c){return c.doi===d.c;});}).slice(0,5).map(function(d){var n=D.cases.filter(function(c){return c.doi===d.c;}).length;return '<button class="rw" style="width:100%"'+A('csdoi:'+d.c)+'>'+tile('case',1)+'<div class="mn"><div class="tt"><span class="ell">'+esc(d.c+' '+d.n)+'</span></div><div class="mt">'+esc(d.d)+'</div></div><span class="t3 num" style="font-size:12px">'+n+'건</span></button>';}).join('')+'</div>';
 return h+'<div class="grid g-21">'+cards+'<div class="stack">'+cdb+cv+faq+'</div></div>';
};

VIEWS.learn=function(){
 var h=hd('공부','박계측 님 · 3주차 · 버디 최계측 · 우리 제품의 실제 스텝으로 배워요','<button class="btn"'+A('focusask')+'>'+I('msg')+'질문하기</button>');
 var paths=D.learn.map(function(p){var done=p.les.filter(function(l,i){return i<p.done||S.lessonDone[p.id+i];}).length,pct=Math.round(done*100/p.n),C=2*Math.PI*19,open=S.openPath===p.id;
  var s='<div class="card'+(open?'':' click')+'"'+(open?'':A('path:'+p.id))+'><div class="path"><div class="ring"><svg viewBox="0 0 46 46"><circle class="bg" cx="23" cy="23" r="19"/><circle class="fg" cx="23" cy="23" r="19" stroke-dasharray="'+C.toFixed(1)+'" style="stroke-dashoffset:'+C.toFixed(1)+'" data-o="'+(C*(1-pct/100)).toFixed(1)+'"/></svg><b class="num">'+pct+'%</b></div><div style="flex:1;min-width:0"><b style="font-size:14px">'+esc(p.t)+'</b><div class="t3" style="font-size:12px">'+esc(p.d)+' · '+done+'/'+p.n+'단원</div></div>'+(open?'':'<span class="chev t4">'+I('chev')+'</span>')+'</div>';
  if(open)s+='<div class="les">'+p.les.map(function(l,i){var dn=i<p.done||S.lessonDone[p.id+i],cur=!dn&&(i===p.done);return '<div class="l'+(dn?' done':'')+(cur?' cur':'')+'"'+A('lesson:'+p.id+':'+i)+'><span class="ck">'+(dn?I('check'):'')+'</span><span>'+(i+1)+'. '+esc(l)+'</span>'+(cur?chip('지금','c-blue'):'')+(p.link[i]?'<button class="lk"'+A(linkAct(p.link[i]))+'>우리 스텝: '+esc(p.link[i])+' →</button>':'')+'</div>';}).join('')+'</div>';
  return s+'</div>';}).join('');
 var qa='<div class="card"><div class="h2">질문하기<span class="t3">· 사내 LLM이 우리 지식으로 답해요</span></div><div class="row-f"><input class="in" id="mi-ask" placeholder="예: 디싱이 크면 왜 본딩이 안 되나요?"><button class="btn pri"'+A('askq')+'>'+I('send')+'</button></div>'+
  '<div style="margin-top:12px;font-size:12.5px"><div style="padding:9px 12px;border-radius:12px 12px 4px 12px;background:var(--blue);color:#fff;margin-left:40px">디싱이 크면 하이브리드 본딩에서 왜 문제가 되나요?</div>'+
  '<div class="aib" style="margin-top:8px;padding:11px 12px;border-radius:12px 12px 12px 4px;margin-right:20px"><div class="ai-t" style="margin-bottom:4px">'+I('spark')+'답</div>구리 패드가 주변 절연막보다 너무 오목하면('+term('디싱')+'), 본딩할 때 구리끼리 닿지 않아 접합이 안 되거나 빈 공간이 생겨요. 그래서 본딩 전 CMP 직후에 디싱을 nm 단위로 재요.<div class="row-f" style="margin-top:8px;flex-wrap:wrap;gap:4px"><span class="t3" style="font-size:11px">근거</span><button class="chip"'+A('step:HB-TEST/1110/his')+'>HB-TEST 1110 스텝 설명</button><button class="chip"'+A('path:process')+'>공정 한 바퀴 6단원</button><button class="chip"'+A('kc:K-0149')+'>K-0149</button></div></div>'+
  (S.asked?'<div style="padding:9px 12px;border-radius:12px 12px 4px 12px;background:var(--blue);color:#fff;margin:10px 0 0 40px">'+esc(S.asked)+'</div><div class="aib" style="margin-top:8px;padding:11px 12px;border-radius:12px 12px 12px 4px;margin-right:20px"><div class="ai-t" style="margin-bottom:4px">'+I('spark')+'답</div>우리 지식에서 확실한 근거를 찾지 못했어요. 버디 최계측에게 넘길까요? 답을 받으면 FAQ 카드로 남겨요.<div class="row-f" style="margin-top:8px"><button class="btn sm pri"'+A('toast:최계측에게 질문을 넘겼어요 · 답이 오면 FAQ 초안이 만들어져요')+'>최계측에게 넘기기</button></div></div>':'')+
  '<div class="row-f" style="margin-top:8px"><button class="btn sm ghost"'+A('toast:고마워요. 이 답의 근거 카드에 도움 1이 더해졌어요')+'>도움 됐어요</button><button class="btn sm ghost"'+A('toast:최계측에게 질문을 넘겼어요')+'>전문가에게 묻기</button></div></div></div>';
 var gl='<div class="card"><div class="h2">용어집<span class="t3">· 마우스를 올려 보세요</span></div><div class="row-f" style="flex-wrap:wrap;gap:8px 12px;font-size:13px">'+Object.keys(D.glossary).map(function(k){return term(k);}).join('')+'</div></div>';
 var ck=['설비 출입·안전 교육 완료','버디와 DF-03 투어','담당 제품 스텝 카드 10개 읽기','선배 셋업 이력 2건 따라 읽기','부 담당으로 셋업 1건 (검증까지)'];
 var cl='<div class="card"><div class="h2">첫 셋업 체크리스트</div>'+ck.map(function(c,i){var on=S.chk[i];return '<div class="les" style="margin:0"><div class="l'+(on?' done':'')+'"'+A('chk:'+i)+'><span class="ck">'+(on?I('check'):'')+'</span><span>'+c+'</span></div></div>';}).join('')+'</div>';
 var card='<div class="card"><div class="h2">오늘의 한 장<span class="sp"></span>'+chip('3분','c-green')+'</div>'+dfArt(130)+'<div style="font-size:13.5px;font-weight:650;margin:8px 0 4px">'+term('DF','암시야(DF)')+'와 '+term('BF','명시야(BF)')+'의 차이</div><p class="t2" style="font-size:12.5px">BF는 반사된 빛을 그대로 봐서 패턴과 얼룩에 강하고, DF는 흩어진 빛만 봐서 작은 돌기와 파티클에 강해요. 우리 HBM4-A 3150이 DF를 쓰는 이유예요.</p></div>';
 return h+'<div class="grid g-21"><div class="stack">'+paths+'</div><div class="stack">'+card+qa+gl+cl+'</div></div>';
};
function linkAct(l){var m=l.match(/^(HBM4-A|HB-TEST|HBM3E-B|IP-25|3DI-C) (\d{4})/);if(m)return 'step:'+m[1]+'/'+m[2]+'/his';if(/^K-/.test(l))return 'kc:'+l;if(/^I-/.test(l))return 'item:'+l;if(/^PRP/.test(l))return 'step:HBM4-A/3150/prp';return 'toast:'+l+' 설비 안내 페이지로 이동 (목업)';}

VIEWS.td=function(){
 if(S.lens==='req')return VIEWS['mod-requester']();
 var r=rate('HBM4-A');
 var h='<div class="row-f" style="margin:10px 0 0;padding:9px 12px;border-radius:10px;font-size:12px;background:color-mix(in srgb,var(--purple) 9%,transparent);color:var(--purple-t)">'+I('user').replace('<svg','<svg style="width:15px;height:15px"')+'요청자 화면 · 소속이 MI가 아닌 분에게는 이 화면이 열려요. MI는 렌즈에서 미리 볼 수 있어요.<span class="sp"></span><button class="btn sm"'+A('lens:work')+'>MI 화면으로</button></div>';
 h+=hd('최TD 님, 안녕하세요','HBM4-A 담당 TD · MI 준비 현황을 물어보지 않아도 여기서 바로 보여요','<button class="btn"'+A('change')+'>'+I('chg')+'공정 변경 알리기</button><button class="btn pri"'+A('ask')+'>'+I('plus')+'문의하기<span class="kbd" style="margin-left:4px;background:rgba(255,255,255,.2);color:#fff;box-shadow:none">N</span></button>');
 var up=[['3150','후면 표면 검사 (광학 DF)','12/12','12/13','빠듯해요','orange'],['3210','범프 높이 재기','12/15','12/18','여유 있어요','green'],['3230','리플로우 후 표면 검사','12/16','12/18','여유 있어요','green'],['3240','범프 브리지 X-ray','12/17','12/19','샘플 필요','orange'],['4210','본딩 후 X-ray','12/19','12/22','샘플 필요','orange']];
 var left='<div class="card"><div class="h2">HBM4-A MI 준비 현황<span class="t3">· 12월 10일 08:00</span></div><div class="row-f" style="gap:18px;align-items:center;margin:4px 0 14px"><span class="bigpct">'+r.pct+'%</span><div><div style="font-size:13px;font-weight:600">1차 스택 Lot(12/22) 전에 '+(r.t-2)+'/'+r.t+'개 준비 예정</div><div class="t3" style="font-size:12px">늦어질 수 있는 곳 2 · MI가 기다리는 것 2</div></div></div>'+
  '<div class="t3" style="font-size:11.5px;font-weight:600;padding:4px 0 6px">다가오는 스텝</div>'+up.map(function(u){return '<div class="row-f" style="padding:8px 0;border-top:1px solid var(--sep);font-size:12.5px"><span class="dot d-'+u[5]+'"></span><span class="mono t3" style="width:38px">'+u[0]+'</span><span style="flex:1" class="ell">'+u[1]+'</span><span class="t3 num" style="width:150px;text-align:right">준비 '+u[2]+' · Lot '+u[3]+'</span>'+chip(u[4],u[5]==='green'?'c-green':'c-orange')+'</div>';}).join('')+
  '<div style="margin-top:14px;padding:12px 14px;border-radius:10px;background:color-mix(in srgb,var(--orange) 9%,transparent)"><b style="font-size:12.5px;color:var(--orange-t)">MI가 기다리는 것</b>'+[['4210 본딩 후 X-ray','더미 스택 샘플 2개 · 12/15까지'],['3240 범프 브리지 X-ray','리플로우 테스트 웨이퍼 1장 · 12/16까지']].map(function(w){return '<div class="row-f" style="margin-top:8px;font-size:12.5px"><span style="flex:1">'+w[0]+' <span class="t3">· '+w[1]+'</span></span><button class="btn sm"'+A('toast:샘플 제공 일정을 MI 담당(윤본딩)에게 보냈어요')+'>일정 답하기</button></div>';}).join('')+'</div></div>';
 var mine=S.extraReq.concat(D.requests.filter(function(x){return x.from==='최TD';}));
 left+='<div class="card flush" style="margin-top:16px"><div class="h2 fh">내 요청</div>'+mine.map(function(q){return '<div class="rq"'+A('item:'+q.id)+'><div class="row-f"><b style="font-size:13px" class="ell">'+esc(q.t)+'</b><span class="sp"></span>'+chip(q.due||'—',String(q.due||'').startsWith('오늘')?'c-red':'c-gray')+'</div><div class="seg5">'+[0,1,2,3,4].map(function(i){return '<i class="'+(i<=q.stage?(q.stage===4?'end':'on'):'')+'"></i>';}).join('')+'</div><div class="seg5-l"><span>새 요청</span><span>담당 배정</span><span>진행</span><span>회신</span><span>완료</span></div><div class="t3" style="font-size:12px">'+esc(q.id)+' · 담당 '+esc(q.who)+' · '+esc(q.eta)+'</div></div>';}).join('')+'</div>';
 var right='<div class="card"><div class="h2">최근 회신</div><div style="font-size:12.5px"><b>R-2420 박막화 후 TTV 웨이퍼별 비교</b><p class="t2" style="margin-top:4px">W01~W12 모두 기준(±1.5µm) 안. W07만 1.3µm로 높아 다음 Lot에서 다시 봅니다. — 최계측</p><div class="row-f" style="margin-top:8px"><button class="btn sm"'+A('item:R-2420')+'>회신 보기</button></div></div></div>';
 right+='<div class="card"><div class="h2">자주 묻는 것</div>'+[['검사 결과는 어디서 보나요?','kc:K-0137'],['급한 요청은 어떻게 하나요?','toast:문의하기 3단계에서 급한 이유를 쓰면 담당이 순서를 조정해요'],['공정을 바꿀 때 왜 MI에 알려야 하나요?','toast:검사 레시피가 바뀐 표면에 맞춰져 있어서 알리지 않으면 오경보가 쏟아져요 (사례: I-0409)'],['TTV가 뭔가요?','kc:K-0137']].map(function(f){return '<button class="rw" style="width:100%"'+A(f[1])+'><div class="mn"><div class="tt" style="font-weight:500;font-size:12.5px">'+f[0]+'</div></div><span class="chev">'+I('chev')+'</span></button>';}).join('')+'</div>';
 right+='<div class="card"><div class="h2">MI 연락</div><div class="row-f" style="font-size:12.5px;padding:4px 0">'+av('홍길동')+'<span>HBM4-A MI PL <b>홍길동</b></span></div><p class="t3" style="font-size:12px;margin-top:6px">단톡방 대신 문의하기로 남기면 진행이 여기 보이고, 담당이 바뀌어도 이어져요.</p></div>';
 return h+'<div class="grid g-21"><div>'+left+'</div><div class="stack">'+right+'</div></div>';
};

/* ══════════════ 일지 줄 편집기 (MI_Planner D-21 · D-25 방식) ══════════════ */
var JMK=['','todo','done','star','urg'];
function jMark(l){var m=l.m;
 if(m==='todo')return '<svg viewBox="0 0 24 24" class="jmk"><rect x="5" y="5" width="14" height="14" rx="3.6"/></svg>';
 if(m==='done')return '<svg viewBox="0 0 24 24" class="jmk done"><rect x="5" y="5" width="14" height="14" rx="3.6" fill="var(--green)" stroke="var(--green)"/><path d="m8.6 12.2 2.4 2.4 4.6-5" stroke="#fff" stroke-width="2.2"/></svg>';
 if(m==='star')return '<svg viewBox="0 0 24 24" class="jmk star"><path d="m12 4.6 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="var(--yellow)" stroke="var(--yellow-t)" stroke-width="1"/></svg>';
 if(m==='urg')return '<svg viewBox="0 0 24 24" class="jmk urg"><circle cx="12" cy="12" r="7.4" fill="var(--red)" stroke="none"/><path d="M12 8v4.6M12 15.6v.1" stroke="#fff" stroke-width="2.3"/></svg>';
 if(l.b)return '<span class="bu b'+(l.d%3)+'"></span>';
 return '';}
function jInline(t,mode){
 return esc(t).replace(/(^|[^A-Za-z0-9-])(https?:\/\/[^\s\/]+\/browse\/([A-Z][A-Z0-9]+-\d+)(?![0-9A-Za-z])|(?:DC|[KIRVECST])-\d{4}(?![0-9A-Za-z])|[A-Z][A-Z0-9]+-\d{1,6}(?![0-9A-Za-z-]))/g,function(m,a,id,jk){var isI=/^(?:DC|[KIRVECST])-\d{4}$/.test(id);if(!jk&&!isI&&D.jiraProj.indexOf(id.split('-')[0])<0)return m;if(jk||!isI){var key=jk||id,url=jk?id.replace(/\x26amp;/g,'&'):D.jiraBase+key;return a+(mode?'<a class="wl jira"'+A('wl:jira='+encodeURIComponent(url))+'>':'<a class="wl jira" data-j="link" data-v="jira='+encodeURIComponent(url)+'">')+key+'</a>';}return a+(mode?'<a class="wl id"'+A('wl:'+id)+'>':'<a class="wl id" data-j="link" data-v="'+id+'">')+id+'</a>';})
  .replace(/(^|\s)(@[가-힣A-Za-z]+)/g,'$1<span class="wp">$2</span>')
  .replace(/(^|\s)(~(?:오늘|내일|\d{1,2}\/\d{1,2}))/g,'$1<span class="wd">$2</span>');}
function jFmt(t,mode){var out='',re=/\[\[([^\]]+)\]\]/g,last=0,m;t=String(t||'');
 while((m=re.exec(t))){out+=jInline(t.slice(last,m.index),mode);out+=(mode?'<a class="wl"'+A('wl:'+m[1])+'>':'<a class="wl" data-j="link" data-v="'+esc(m[1])+'">')+'[['+esc(m[1])+']]</a>';last=re.lastIndex;}
 return out+jInline(t.slice(last),mode);}
function jBlock(l){if(l.tb)return MI_TABLE.render(l,esc,true);
 if(l.img){var src=l.img.u||(l.img.k&&localStorage.getItem('mi4img.'+l.img.k))||(l.img.n&&MI_STORE.attUrl(l.img.n));return '<div class="jx" tabindex="-1" contenteditable="false">'+(src?'<img class="jimg" alt="'+esc(l.img.caption||'붙여넣은 이미지')+'" style="'+(l.img.width?'width:'+Math.min(1600,Math.max(48,Number(l.img.width)||320))+'px;':'')+'cursor:zoom-in" data-n="'+esc(l.img.n||'')+'" src="'+esc(src)+'">':'<span class="t3">이미지를 찾지 못했어요</span>')+(l.img.caption?'<div class="t3">'+esc(l.img.caption)+'</div>':'')+(l.img.k&&!l.img.n?'<div class="t3" style="font-size:11px;margin-top:3px">서버에 아직 못 올렸어요'+(l.img.err?' ('+esc(l.img.err)+')':'')+' · 이 브라우저에만 있어요 · 연결되면 자동으로 다시 올려요</div>':'')+'</div>';}return null;}
function jLine(l,i,foldable,number){var tk=/T-\d{4}/.test(l.t),bk=jBlock(l);
 return '<div class="jl'+(l.h?' hd hd-'+Number(l.h):'')+(bk?' bk':'')+(l.m?' m-'+l.m:'')+(S.jHL&&l.t.indexOf(S.jHL)>=0?' hl':'')+'" data-i="'+i+'" style="--d:'+(l.d|0)+'">'+(foldable?'<button class="jfold" aria-label="줄 접기 또는 펼치기" aria-expanded="'+!l.fold+'" data-j="fold">'+(l.fold?'▸':'▾')+'</button>':'<span class="jfold"></span>')+'<button class="jm" tabindex="-1" data-j="mark" title="표시 바꾸기 (Ctrl+1)" >'+(l.number?number+'.':jMark(l))+'</button>'+
  (bk||'<div class="jt" contenteditable="true" spellcheck="false"'+(i===0&&!l.t?' data-ph="한 줄 적고 Enter · # 제목 · 엑셀 표·이미지 붙여넣기"':'')+'>'+(l.rich?MI_RICH.clean(l.rich):jFmt(l.t))+'</div>')+
  (tk||bk?'':'<button class="jp" tabindex="-1" data-j="promote" title="할일로 올리기 (Ctrl+Shift+Enter) · @사람 ~날짜 ! 를 속성으로 읽어요">할일로</button>')+miMoreButton()+'</div>';}
function localNote(day){return MI_OBSIDIAN.source(noteTree,day)==='local';}
function sourceButton(day,label){return '<button class="btn ghost sm" data-obs="source" data-key="'+esc(day)+'" aria-label="섹션 원본">'+label+'</button>';}
function readOnlyBody(lines){
 const columns=MI_NOTE.groups(lines);
 function readLines(rows){
  let html='';const counts=[];
  for(let i=0;i<rows.length;i++){
   const line=rows[i],depth=line.d||0;
   counts.length=depth+1;counts[depth]=line.number?(counts[depth]||0)+1:0;
   const mark=line.number?counts[depth]+'. ':jMark(line);
   const text=line.rich?MI_RICH.clean(line.rich):jFmt(line.t||'',true);
   const content=line.tb?MI_TABLE.render(line,esc,false):line.img?'<figure><img alt="'+esc(line.img.caption||'이미지')+'" src="'+esc(MI_NOTEFMT.imageURL(line.img)||'')+'"><figcaption>'+esc(line.img.caption||'')+'</figcaption></figure>':
    mark+(line.h?'<strong>'+text+'</strong>':text);
   const end=sectionEnd(rows,i),indent=' style="padding-inline-start:'+depth*12+'px"';
   if(end>i+1){
    html+='<details'+(line.fold?'':' open')+'><summary'+indent+'>'+content+'</summary>'+readLines(rows.slice(i+1,end))+'</details>';
    i=end-1;
   }else html+='<div'+indent+'>'+content+'</div>';
  }
  return html;
 }
 return columns.length<2?readLines(lines):'<div class="note-columns">'+columns.map(c=>'<section class="note-column" style="flex:'+c.width+' 1 0">'+readLines(lines.slice(c.start,c.start+c.items.length))+'</section>').join('')+'</div>';
}
function readOnlyNote(day){
 const body=readOnlyBody(S.jr[day]||[]);
 return '<div class="note-readonly" data-day="'+esc(day)+'"><div class="t3">로컬 원본 · Obsidian에서 고치세요 · '+sourceButton(day,'원본 바꾸기')+'</div>'+body+'</div>';
}
function jRender(day){if(localNote(day))return readOnlyNote(day);var L=S.jr[day]||(S.jr[day]=[]);if(!L.length)L.push({d:0,b:0,m:'',t:''});
 L.forEach(l=>{if(!l.uid)l.uid=MI_NOTE.id();});
 if(noteTools)noteTools.open(day);
 var cols=MI_NOTE.groups(L),body=cols.length===1?renderLines(L):'<div class="note-columns">'+cols.map((c,n)=>'<section class="note-column" style="flex:'+c.width+' 1 0" data-start="'+c.start+'">'+(n?'<button class="note-divider" aria-label="열 폭 조절"></button>':'')+renderLines(L.slice(c.start,c.start+c.items.length),c.start)+'</section>').join('')+'</div>';
 return '<div class="jr" data-day="'+esc(day)+'">'+body+'</div>';}
function sectionEnd(lines,i){
 var end=jBlockEnd(lines,i);
 if(lines[i].h)while(end<lines.length&&(!lines[end].h||Number(lines[end].h)>Number(lines[i].h))&&((lines[i].d||0)===0||lines[end].d>=lines[i].d))end++;
 return end;
}
function renderLines(lines,start){
 var html='',counts=[],hiddenUntil=0;
 lines.forEach(function(l,i){
  var d=l.d||0;counts.length=d+1;counts[d]=l.number?(counts[d]||0)+1:0;
  if(i<hiddenUntil)return;
  var hasChild=i+1<lines.length&&(lines[i+1].d>d||(l.h&&(!lines[i+1].h||Number(lines[i+1].h)>Number(l.h))&&(lines[i+1].d||0)>=d));
  html+=jLine(l,i+(start||0),hasChild,counts[d]);if(hasChild&&l.fold)hiddenUntil=sectionEnd(lines,i);
 });return html;
}
function readEditable(line,editor){
 line.t=editor.textContent;var rich=MI_RICH.children(editor).replace(/\n+$/,'');
 if(rich!==MI_RICH.escape(line.t)&&/<(?:strong|em|u|s|a|span|mark)\b/.test(rich))line.rich=rich;
 else delete line.rich;
}
function inlineBody(line){return line.rich||MI_RICH.escape(line.t);}
function pasteRich(editor,html){
 var template=document.createElement('template');template.innerHTML=MI_RICH.clean(html);
 var segments=[document.createDocumentFragment()];
 // Split sanitized text nodes while carrying their inline ancestors across each line boundary.
 function walk(node,parents){
  if(node.nodeType===1){node.childNodes.forEach(child=>walk(child,parents.concat(node)));return;}
  if(node.nodeType!==3)return;
  node.data.split('\n').forEach(function(part,i){
   if(i)segments.push(document.createDocumentFragment());if(!part)return;
   var leaf=document.createTextNode(part);
   for(var p=parents.length-1;p>=0;p--){var copy=parents[p].cloneNode(false);copy.appendChild(leaf);leaf=copy;}
   segments[segments.length-1].appendChild(leaf);
  });
 }
 template.content.childNodes.forEach(n=>walk(n,[]));
 while(segments.length>1&&!segments.at(-1).hasChildNodes())segments.pop();
 if(segments.length===1){document.execCommand('insertHTML',false,MI_RICH.children(segments[0]));return;}
 var jr=editor.closest('.jr'),lines=S.jr[jr.dataset.day],i=+editor.closest('.jl').dataset.i,line=lines[i];
 var tail=splitEditable(editor,line),added=segments.slice(1).map(function(fragment){
  var next={d:line.d,b:line.b,m:''};readEditable(next,fragment);return next;
 });
 line.rich=inlineBody(line)+MI_RICH.children(segments[0]);line.t+=segments[0].textContent;
 var last=added.at(-1),offset=last.t.length;last.rich=inlineBody(last)+inlineBody(tail);last.t+=tail.t;
 lines.splice(i+1,0,...added);line.fold=false;jRefresh(jr,i+added.length,offset);
}
function splitEditable(editor,line){
 var sel=getSelection();if(!sel.rangeCount||!editor.contains(sel.focusNode))setCaret(editor,line.t.length);
 var range=sel.getRangeAt(0);range.deleteContents();range.setEnd(editor,editor.childNodes.length);
 var tail={};readEditable(tail,range.extractContents());readEditable(line,editor);return tail;
}
function caretOff(el){var s=window.getSelection();if(!s.rangeCount||!el.contains(s.anchorNode))return 0;var r=s.getRangeAt(0),pre=r.cloneRange();pre.selectNodeContents(el);pre.setEnd(r.startContainer,r.startOffset);return pre.toString().length;}
function setCaret(el,off){if(!el)return;el.focus({preventScroll:false});var s=window.getSelection(),r=document.createRange(),cnt=0,ok=false,w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null),tn;
 while((tn=w.nextNode())){if(cnt+tn.length>=off){r.setStart(tn,Math.max(0,off-cnt));ok=true;break;}cnt+=tn.length;}
 if(!ok){r.selectNodeContents(el);r.collapse(false);}else r.collapse(true);s.removeAllRanges();s.addRange(r);}
function jEdge(jt,up){var s=window.getSelection();if(!s.rangeCount)return true;var r=s.getRangeAt(0).cloneRange();r.collapse(true);var rc=r.getClientRects()[0];if(!rc)return true;var b=jt.getBoundingClientRect(),lh=parseFloat(getComputedStyle(jt).lineHeight)||19;return up?(rc.top-b.top<lh*.9):(b.bottom-rc.bottom<lh*.9);}
function jBlockEnd(L,i){var j=i+1;while(j<L.length&&!L[j].col&&L[j].d>L[i].d)j++;return j;}
function jMove(L,i,dir){var e=jBlockEnd(L,i),d=L[i].d,blk;
 if(dir<0){var p=i-1;while(p>=0&&L[p].d>d)p--;if(p<0||L[p].d<d)return i;blk=L.splice(i,e-i);Array.prototype.splice.apply(L,[p,0].concat(blk));return p;}
 if(e>=L.length||L[e].d<d)return i;var e2=jBlockEnd(L,e),nb=L.splice(e,e2-e);Array.prototype.splice.apply(L,[i,0].concat(nb));return i+nb.length;}
function jSync(l){var m=l.t.match(/T-\d{4}/);if(!m)return;S.todos.forEach(function(t){if(t.id===m[0])t.done=l.m==='done';});}
function jRefresh(jr,fi,fo){var day=jr.getAttribute('data-day'),n=document.createElement('div');n.innerHTML=jRender(day);var nj=n.firstChild;jSkip++;try{jr.parentNode.replaceChild(nj,jr);}finally{jSkip--;}
 if(fi!=null)setCaret(nj.querySelector('.jl[data-i="'+fi+'"] .jt'),fo||0);jAfter(day);}
function jAfter(day){var r=host.querySelector('#mi-jrefs');if(r)r.innerHTML=jRefs(day);jSave();}
function jOp(jr,i,op,off,colorChoice){var day=jr.getAttribute('data-day'),L=S.jr[day],l=L[i];if(!l||composingNote)return;
 var editor=jr.querySelector('.jl[data-i="'+i+'"] .jt');
 if(noteTools&&noteTools.command(jr,i,op,colorChoice))return;
 var commands=['removeFormat','bold','italic','underline','strikeThrough','foreColor','hiliteColor','link'];
 if(commands.includes(op)&&editor){
  if(document.activeElement!==editor&&!noteTools?.selected(jr))setCaret(editor,off);
  var value=null;
  if(op==='foreColor'||op==='hiliteColor'){
   if(!colorChoice){
    var bar=host.querySelector('.jtb'),palette=bar.querySelector('.note-colors');
    if(palette)palette.remove();palette=document.createElement('span');palette.className='note-colors';
    var colors=op==='foreColor'?[['파랑','#326bd1'],['녹색','#1c8758'],['빨강','#c74450'],['보라','#8055c0']]:[['노랑','#ffe28a'],['연두','#abe5a6'],['하늘','#a4dfff'],['분홍','#ffc3dc']];
    palette.innerHTML=colors.map(c=>'<button class="jb swatch" style="background:'+c[1]+'" data-jcmd="'+op+'" data-color="'+c[1]+'" aria-label="'+c[0]+'" title="'+c[0]+'"></button>').join('');
    bar.querySelector('[data-jcmd="'+op+'"]').after(palette);return;
   }
   value=colorChoice;host.querySelector('.note-colors')?.remove();
  }
  if(op==='link'){value=prompt('링크 주소 (http 또는 https)');if(!value)return;
   value=MI_RICH.url(value);if(!value)return toast('http 또는 https 주소를 입력하세요');
   if(getSelection().isCollapsed&&!noteTools.selected(jr)){document.execCommand('insertHTML',false,'<a href="'+esc(value)+'">'+esc(value)+'</a>');readEditable(l,editor);jSave();return;}
   op='createLink';
  }
  if(noteTools&&noteTools.format(jr,op,value))return;
  var selection=getSelection();
  if(['underline','strikeThrough'].includes(op)&&!selection.isCollapsed&&!document.queryCommandState(op)&&editor.contains(selection.anchorNode)&&editor.contains(selection.focusNode)){
   // Chromium can replace the other decoration when applying underline and strike together.
   var range=selection.getRangeAt(0),wrapper=document.createElement(op==='underline'?'u':'s');
   wrapper.appendChild(range.extractContents());range.insertNode(wrapper);range.selectNodeContents(wrapper);
   selection.removeAllRanges();selection.addRange(range);
  }else document.execCommand(op,false,value);
  updateFormatState();readEditable(l,editor);jSave();return;
 }
 if(op==='table'){jInsert(jr,i,{tb:[['',''],['','']]});return;}
 if(op==='fold')l.fold=!l.fold;
 else if(op==='heading')l.h=!l.h;
 else if(op==='number'){l.number=!l.number;l.b=0;l.m='';}
 else if(op==='bullet'){l.b=l.b?0:1;l.number=false;}
 else if(op==='indent'){var end=jBlockEnd(L,i);if(i>0&&l.d<=L[i-1].d&&L.slice(i,end).every(x=>x.d<4)){L.slice(i,end).forEach(x=>x.d++);L[i-1].fold=false;}}
 else if(op==='outdent'){if(l.d>0)L.slice(i,jBlockEnd(L,i)).forEach(x=>x.d--);}
 else if(op==='mark'){l.number=false;l.m=JMK[(JMK.indexOf(l.m)+1)%JMK.length];jSync(l);}
 else if(op==='done'){l.m=l.m==='done'?'todo':'done';jSync(l);}
 else if(op==='up'||op==='down'){
  var c=MI_NOTE.groups(L).find(col=>col.items.includes(i)),block=L.slice(c.start,c.start+c.items.length),width=block[0].col;
  delete block[0].col;i=c.start+jMove(block,i-c.start,op==='up'?-1:1);if(width)block[0].col=width;L.splice(c.start,block.length,...block);
 }
 else if(op==='promote'){jPromote(day,i);return;}
 jRefresh(jr,i,off);}
function jKey(e,jt){
 if(composingNote||e.isComposing||e.keyCode===229)return;
 var jl=jt.closest('.jl'),jr=jt.closest('.jr'),day=jr.getAttribute('data-day'),i=+jl.getAttribute('data-i'),L=S.jr[day],l=L[i],k=e.key,ctrl=e.ctrlKey||e.metaKey;
 l.t=jt.textContent;var off=caretOff(jt);
 var stop=function(){e.preventDefault();e.stopPropagation();};
 if(ctrl&&!e.altKey&&(k===' '||e.shiftKey&&k.toLowerCase()==='n')){stop();jOp(jr,i,'removeFormat',off);return;}
 var format=ctrl&&!e.altKey&&!e.shiftKey&&({b:'bold',i:'italic',u:'underline','-':'strikeThrough'})[k.toLowerCase()];
 if(ctrl&&!e.altKey&&e.code==='Semicolon'){stop();var now=new Date(),zone={timeZone:'Asia/Seoul'};document.execCommand('insertText',false,e.shiftKey?now.toLocaleTimeString('en-GB',Object.assign({hour:'2-digit',minute:'2-digit'},zone)):now.toLocaleDateString('sv-SE',zone));return;}
 if(format){stop();jOp(jr,i,format,off);return;}
 if(ctrl&&e.shiftKey&&['BracketLeft','BracketRight'].includes(e.code)){stop();L.forEach(x=>{if(x.h)x.fold=e.code==='BracketLeft';});jRefresh(jr,i,off);return;}
 if(k==='Escape'){jt.blur();stop();return;}
 if(ctrl&&!e.altKey&&k==='3'){stop();jOp(jr,i,'heading',off);return;}
 if(ctrl&&e.altKey&&/^[0-3]$/.test(k)){stop();l.h=Number(k);jRefresh(jr,i,off);return;}
 if(k==='Backspace'&&l.h&&off===0&&!window.getSelection().toString()){l.h=0;jl.classList.remove('hd');jSave();stop();return;}
 if(k==='Enter'&&ctrl&&e.shiftKey){stop();jPromote(day,i);return;}
 if(k==='Enter'&&ctrl){stop();jOp(jr,i,'done',off);return;}
 if(k==='Enter'){stop();if(!l.t&&(l.b||l.d||l.number)){if(l.d)l.d--;else{l.b=0;l.number=false;}jRefresh(jr,i,0);return;}
  var tail=splitEditable(jt,l);l.fold=false;L.splice(i+1,0,Object.assign({d:l.d,b:l.b,number:l.number,m:l.m==='todo'||l.m==='done'?'todo':''},tail));jRefresh(jr,i+1,0);return;}
 if(k==='Tab'){stop();jOp(jr,i,e.shiftKey?'outdent':'indent',off);return;}
 if(ctrl&&!e.shiftKey&&(e.code==='Period'||k==='.')){stop();jOp(jr,i,'bullet',off);return;}
 if((ctrl||e.altKey)&&(e.code==='Digit1'||k==='1')){stop();jOp(jr,i,'mark',off);return;}
 if(e.altKey&&(k==='ArrowUp'||k==='ArrowDown')){stop();jOp(jr,i,k==='ArrowUp'?'up':'down',off);return;}
 if(!ctrl&&!e.altKey&&!e.shiftKey&&(k==='ArrowUp'||k==='ArrowDown')){var visible=Array.from(jr.querySelectorAll('.jt')),other=visible[visible.indexOf(jt)+(k==='ArrowUp'?-1:1)];if(!other)return;var tg=+other.closest('.jl').dataset.i;if(tg<0||tg>=L.length||!jEdge(jt,k==='ArrowUp'))return;stop();setCaret(jr.querySelector('.jl[data-i="'+tg+'"] .jt'),Math.min(off,(L[tg].t||'').length));return;}
 var col=window.getSelection().isCollapsed;
 if(k==='Backspace'&&off===0&&col){if(l.m){stop();l.m='';jRefresh(jr,i,0);return;}if(l.b){stop();l.b=0;jRefresh(jr,i,0);return;}if(l.d){stop();l.d--;jRefresh(jr,i,0);return;}
  if(i>0){stop();var p=L[i-1],po=p.t.length;if(l.col||p.tb||p.img||!jr.querySelector('.jl[data-i="'+(i-1)+'"]'))return;if(p.rich||l.rich)p.rich=inlineBody(p)+inlineBody(l);p.t+=l.t;L.splice(i,1);jRefresh(jr,i-1,po);}return;}
 if(k==='Delete'&&col&&off===l.t.length&&i<L.length-1){stop();var next=L[i+1];if(next.col||next.tb||next.img||l.fold)return;if(l.rich||next.rich)l.rich=inlineBody(l)+inlineBody(next);l.t+=next.t;L.splice(i+1,1);jRefresh(jr,i,off);}
}
function jPromote(day,i){var l=S.jr[day][i];if(!l)return;jSave();l.t=String(l.t||'');if(/T-\d{4}/.test(l.t)){toast('이미 할일로 올린 줄이에요');return;}
 if(!l.t.trim()){toast('할일로 올릴 내용을 먼저 적어 주세요');return;}
 var t=l.t,who=meOf()[0],due='',urg=/(^|\s)!(\s|$)/.test(t)||l.m==='urg',old={t:l.t,m:l.m,rich:l.rich};
 t=t.replace(/(^|\s)@([가-힣A-Za-z]+)/,function(m,a,n){who=n;return a;}).replace(/(^|\s)~(오늘|내일|\d{1,2}\/\d{1,2})/,function(m,a,d){due=d;return a;}).replace(/(^|\s)!(?=\s|$)/,'$1').replace(/\s+/g,' ').trim();
 var id='T-0'+(++S.tseq);S.todos.unshift({id:id,t:t||'(제목 없음)',who:who,due:due,urg:urg,day:day,done:l.m==='done'});
 if(l.rich)l.rich+=' → '+id;l.t=l.t.replace(/\s+$/,'')+' → '+id;if(!l.m)l.m='todo';
 render(true);var jt=host.querySelector('.jr[data-day="'+day+'"] .jl[data-i="'+i+'"] .jt');if(jt)setCaret(jt,l.t.length);
 toast(id+' 할일로 올렸어요 · '+who+(due?' · ~'+due:'')+(who===meOf()[0]?' · 내 큐와 구조에 보여요':' · '+who+'의 큐와 구조에 보여요'),function(){jSave();S.todos=S.todos.filter(function(x){return x.id!==id;});Object.assign(l,old);render(true);});}
function openTodo(id){var t=S.todos.filter(function(x){return x.id===id;})[0];if(!t){toast(id+' 할일은 이 목업 세션에서 만든 것만 열려요');return;}
 S.jHL=id;closeSheet();go('notes/'+t.day.replace('/','-'));setTimeout(function(){S.jHL=null;var h=host.querySelector('.jl.hl');if(h)h.classList.remove('hl');},2200);}
function idGo(id){if(/^DC-/.test(id))return openCase(id);if(/^T-/.test(id))return openTodo(id);if(/^K-/.test(id))return openKnow(id);
 if(id==='C-0057')return act('chg');if(/^C-/.test(id))return toast(id+' 공정 변경 · 스텝 이력에서 함께 보여요 (목업)');if(/^S-/.test(id))return act('step:HBM4-A/3150/his');
 if(findItem(id))return openItem(id);toast(id+' 상세는 목업에 없어요');}
function wlGo(x){x=String(x).trim();if(x.indexOf('jira=')===0){var ju=decodeURIComponent(x.slice(5));if(/^https?:\/\//.test(ju))window.open(ju,'_blank','noopener');return;}var m=x.match(/^((?:DC|[KIRVECST])-\d{4})$/);if(m)return idGo(m[1]);
 var personal=noteTree.find(n=>n.title===x);if(personal)return go('notes/'+personal.id.replace('/','-'));
 var n=D.notes.filter(function(n){return n.t===x||n.t.indexOf(x)===0||x.indexOf(n.t)===0;})[0];if(n){closeSheet();return go('notes/'+n.id);}
 var st=x.match(/^(HBM4-A|HB-TEST|HBM3E-B|IP-25|3DI-C) (\d{4})/);if(st)return act('step:'+st[1]+'/'+st[2]+'/his');
 toast('"'+x+'" 노트가 아직 없어요 · 실제 환경에서는 누르면 새 페이지를 만들어요');}
function jRefs(day){var L=S.jr[day]||[],ids={},lk={};L.forEach(function(l){var t=l.t||'',m,re=/\[\[([^\]]+)\]\]/g;while((m=re.exec(t)))lk[m[1]]=1;var r2=/(?:^|[^A-Za-z0-9-])((?:DC|[KIRVECST])-\d{4})(?![0-9A-Za-z])/g;while((m=r2.exec(t)))ids[m[1]]=1;});
 var a=Object.keys(lk).map(function(x){return '<button class="chip"'+A('wl:'+x)+'>'+I('note')+esc(x)+'</button>';}).concat(Object.keys(ids).filter(function(x){return !lk[x];}).map(function(x){return '<button class="chip"'+A('wl:'+x)+'>'+esc(x)+'</button>';}));
 var done=L.filter(function(l){return l.m==='done';}).length,todo=L.filter(function(l){return l.m==='todo'||l.m==='star'||l.m==='urg';}).length;
 return '<div class="t3" style="font-size:11.5px;margin-bottom:6px">할 일 '+todo+' · 끝낸 일 '+done+' · 줄 '+L.length+'</div><div class="row-f" style="flex-wrap:wrap;gap:4px">'+(a.join('')||'<span class="t3" style="font-size:12px">[[노트 이름]]이나 일 번호(R-2431)를 적으면 여기에 모여요</span>')+'</div>';}

/* ══════════════ 노트 ══════════════ */
function nBlocks(bl){return bl.map(function(b){var k=b[0],v=b[1];
 if(k==='h')return '<h3 class="nb-h">'+jFmt(v,1)+'</h3>';
 if(k==='p')return '<p class="nb-p">'+jFmt(v,1)+'</p>';
 if(k==='ul')return '<ul class="nb-ul">'+v.map(function(x){return '<li>'+jFmt(x,1)+'</li>';}).join('')+'</ul>';
 if(k==='todo')return '<div class="nb-todo">'+v.map(function(x){return '<div class="nb-t'+(x[0]?' on':'')+'"><span class="ck">'+(x[0]?I('check'):'')+'</span><span>'+jFmt(x[1],1)+'</span></div>';}).join('')+'</div>';
 if(k==='cols')return '<div class="nb-cols">'+v.map(function(c){return '<div>'+nBlocks(c)+'</div>';}).join('')+'</div>';
 if(k==='tbl')return '<table class="tbl nb-tbl"><tr>'+v[0].map(function(x){return '<th>'+esc(x)+'</th>';}).join('')+'</tr>'+v.slice(1).map(function(r){return '<tr>'+r.map(function(x){return '<td>'+esc(x)+'</td>';}).join('')+'</tr>';}).join('')+'</table>';
 return '';}).join('');}
function noteText(n){var t=[];(function walk(bl){bl.forEach(function(b){if(typeof b[1]==='string')t.push(b[1]);else if(b[0]==='cols')b[1].forEach(walk);else if(b[0]==='todo')b[1].forEach(function(x){t.push(x[1]);});else if(b[0]==='ul')t=t.concat(b[1]);});})(n.body);return t.join(' ');}
function backlinks(title){var out=[];Object.keys(S.jr).forEach(function(d){S.jr[d].forEach(function(l){if(l.t&&l.t.indexOf('[['+title)>=0)out.push(['일지 '+d,l.t,'go:notes/'+d.replace('/','-')]);});});
 D.notes.forEach(function(n){if(n.t!==title&&noteText(n).indexOf('[['+title)>=0)out.push([n.t,n.sp,'go:notes/'+n.id]);});return out;}
function orderedNotes(){
 var rows=noteTree.slice(),ids=new Set(rows.map(n=>n.id));
 Object.keys(S.jr).filter(id=>id.includes('/')).concat([TD]).sort((a,b)=>mdv(b)-mdv(a)).forEach(function(id){
  if(!ids.has(id)){ids.add(id);rows.push({id:id,title:id,parent:''});}
 });
 return rows;
}
function updateFormatState(){
 if(S.view!=='notes'||!document.activeElement?.closest('.jt'))return;
 ['bold','italic','underline','strikeThrough'].forEach(function(cmd){
  var button=host.querySelector('[data-jcmd="'+cmd+'"]');if(button)button.setAttribute('aria-pressed',String(document.queryCommandState(cmd)));
 });
}
document.addEventListener('selectionchange',updateFormatState);
function noteSidebar(){
 var rows=orderedNotes(),seen=new Set();
 function branch(parent,depth){return rows.filter(n=>n.id!==MI_OBSIDIAN.journalSection&&n.parent===parent&&!seen.has(n.id)).map(function(n){
  seen.add(n.id);var route=n.id.replace('/','-'),kids=rows.some(x=>x.parent===n.id);
  return '<div class="note-node" style="--level:'+depth+'" data-node="'+esc(n.id)+'" draggable="true">'+
   (kids?'<button class="tree-fold" aria-expanded="'+!n.fold+'"'+A('treefold:'+n.id)+' aria-label="하위 노트 접기 또는 펼치기">'+(n.fold?'▸':'▾')+'</button>':'<span></span>')+
   '<button class="tn'+((S.arg||TD.replace('/','-'))===route?' on':'')+'"'+A('go:notes/'+route)+'>'+I(n.id.includes('/')?'cal':'note')+'<span class="ell">'+esc(n.title)+'</span>'+(sharedNotes.enabled(n.id)?'<small class="t3">공유</small>':'')+'</button>'+sourceButton(n.id,'⋯')+'</div>'+
   (n.fold?'':branch(n.id,depth+1));}).join('');}
 return '<section class="note-tree"><div class="nh">내 노트<span class="sp"></span><button class="ib" aria-label="새 노트"'+A('newnote')+'>'+I('plus')+'</button></div><div class="nh" data-ob-journal>일지'+(sharedNotes.enabled(MI_OBSIDIAN.journalSection)?' <small class="t3">공유</small>':'')+'<span class="sp"></span>'+sourceButton(MI_OBSIDIAN.journalSection,'⋯')+'</div>'+branch('',0)+
 D.notes.map(n=>'<button class="tn"'+A('go:notes/'+n.id)+'>'+I('note')+esc(n.t)+'</button>').join('')+'</section>';
}
function noteNameDialog(node){
 openModal(mh(node?'이름 바꾸기':'새 노트','',tile('note'))+'<div class="m-b"><label>노트 이름<input class="in" id="mi-nt" maxlength="160" value="'+esc(node?node.title:'')+'"></label></div><div class="m-f"><button class="btn pri"'+A('notesave:'+(node?node.id:''))+'>저장</button></div>');
 host.querySelector('#mi-nt').focus();
}
VIEWS.notes=function(arg){
 var named=noteTree.find(n=>n.id===arg&&!n.id.includes('/'));
 var day=named?named.id:arg&&/^(?:\d{4}-)?\d{1,2}-\d{1,2}$/.test(arg)?arg.replace(/-(\d+)$/,'/$1'):null;
 var note=arg&&!day?D.notes.find(n=>n.id===arg):null;if(!day&&!note)day=TD;
 var h=hd('노트','', '<button class="btn" data-sh="list">다른 사람 노트</button><button class="btn"'+A('go:notes')+'>'+I('cal')+'오늘 일지</button><button class="btn pri"'+A('newnote')+'>'+I('plus')+'새 노트</button>');
 var main,side;
 if(day){var dl=day.split('/');
  main='<div class="card nmain"><div class="nhd"><div><b>'+(named?esc(named.title):esc(dl[0].replace('-','년 '))+'월 '+(+dl[1])+'일 일지')+'</b></div><span class="sp"></span><button class="btn sm" data-obs="open">'+(MI_OBSIDIAN.supported()?'Obsidian 연동':'ZIP 내보내기')+'</button>'+(MI_OBSIDIAN.supported()&&!localNote(day)?'<button class="btn sm" data-obs="send">Obsidian으로</button>':'')+(localNote(day)?'':'<button class="btn sm" data-nf="import">노트 가져오기</button>')+'<button class="btn sm" data-nf="copy">OneNote로 복사</button>'+(named&&!localNote(day)?'<button class="btn sm"'+A('noterename')+'>이름 바꾸기</button><button class="btn sm"'+A('notedelete')+'>삭제</button>':'')+'</div>'+
   sharedNotes.status(named)+(localNote(day)?'':'<div class="jtb" role="toolbar" aria-label="줄 편집">'+[['bold','굵게','Ctrl+B','<b>B</b>'],['italic','기울임','Ctrl+I','<i>I</i>'],['underline','밑줄','Ctrl+U','<u>U</u>'],['strikeThrough','취소선','Ctrl+-','<s>S</s>'],['foreColor','글자색',''],['hiliteColor','형광펜',''],['heading','제목','Ctrl+3'],['number','번호',''],['table','표',''],['column','열 추가',''],['link','링크','',I('link')],['removeFormat','서식 지우기','Ctrl+Space'],['bullet','글머리','Ctrl+.'],['outdent','내어쓰기','⇧Tab'],['indent','들여쓰기','Tab'],['mark','표시','Ctrl+1'],['done','완료','Ctrl+Enter'],['up','위로','Alt+↑',I('up')],['down','아래로','Alt+↓',I('dn')],['promote','할일로 올리기','Ctrl+⇧+Enter',I('arrow')]].map(function(b){return '<button class="jb'+(b[3]&&b[0]!=='promote'?' ic':'')+'" data-jcmd="'+b[0]+'" title="'+b[1]+(b[2]?' ('+b[2]+')':'')+'" aria-label="'+b[1]+'">'+(b[3]&&b[0]!=='promote'?b[3]:(b[3]||'')+b[1])+'</button>';}).join('')+'</div>')+
   (localNote(day)?'':journalCapture.toolbar(day))+jRender(day)+(localNote(day)?'':'<div class="jhint t3"><span class="kbd">Ctrl+.</span> 글머리 <span class="kbd">Tab</span>/<span class="kbd">⇧Tab</span> 들여·내어 <span class="kbd">Ctrl+1</span> 표시 <span class="kbd">Ctrl+↵</span> 완료 <span class="kbd">Alt+↑↓</span> 옮기기 <span class="kbd">Ctrl+⇧+↵</span> 할일로<br>표시 순환: 없음 → ☐ 할 일 → ☑ 끝 → ★ 중요 → ! 급함 · 할일로 올린 줄은 같은 번호로 내 큐·구조와 같이 바뀌어요</div>')+'</div>';
  side='<div class="card"><div class="h2">이 일지가 가리키는 것</div><div id="mi-jrefs">'+jRefs(day)+'</div></div><div class="card"><div class="h2">저장 방식<span class="t3">· 설계</span></div><p class="t2" style="font-size:12px;line-height:1.6">개인 속성에 저장하고, 큰 일지는 여러 조각으로 나누어요. 페이지 본문은 검색·읽기용으로 함께 써요. 할일로 올린 줄은 일 항목과 번호 하나로 이어져요.</p></div>';
 } else {var bk=backlinks(note.t);
  main='<div class="card nmain"><div class="nhd"><div><b>'+esc(note.t)+'</b><span class="t3"> · '+esc(note.sp)+' · '+esc(note.who)+' · '+note.ed+' 수정 · 버전 '+note.ver+'</span></div><span class="sp"></span>'+(note.step?'<button class="btn sm"'+A('step:'+note.step+'/his')+'>'+I('layers')+'스텝 카드</button>':'')+'<button class="btn sm"'+A('copylink:notes/'+note.id)+'>'+I('link')+'링크</button><button class="btn sm pri"'+A('toast:Confluence 편집기가 새 탭에서 열려요 (실제 환경) · 표·단·이미지는 Confluence 기능 그대로')+'>Confluence에서 편집</button></div><div class="nbody">'+nBlocks(note.body)+'</div></div>';
  side='<div class="card"><div class="h2">여기를 가리키는 것<span class="t3">· 되돌아오는 링크</span></div>'+(bk.length?bk.map(function(b){return '<button class="rw" style="width:100%"'+A(b[2])+'><span class="tile sm t-chg">'+I('note')+'</span><div class="mn"><div class="tt"><span class="ell">'+esc(b[0])+'</span></div><div class="mt">'+esc(b[1])+'</div></div></button>';}).join(''):'<div class="t3" style="font-size:12px">아직 이 노트를 가리키는 곳이 없어요</div>')+'</div>';
 }
 return h+'<div class="nl note-layout"><div class="stack">'+main+'</div><div class="stack nside">'+side+'</div></div>';
};

/* ══════════════ 구조 (MI_Planner 구조 화면 · Jira Structure식) ══════════════ */
var SF={p:{n:'제품',ic:'box',c:'var(--blue)'},kind:{n:'유형',ic:'widget',c:'var(--teal)',lock:1},st:{n:'상태',ic:'circ',c:'var(--green)'},who:{n:'담당',ic:'user',c:'var(--orange)'},part:{n:'파트',ic:'layers',c:'var(--purple)',lock:1}};
var SORD={kind:['셋업','이슈','요청','설비사','평가','할일'],st:['대기','진행','멈춤','완료']};
var SC={'대기':'c-gray','진행':'c-blue','멈춤':'c-red','완료':'c-green'};
var SVIEWS=[['p,kind','제품 › 유형'],['who,st','담당 › 상태'],['st,kind','상태 › 유형'],['part,who','파트 › 담당']];
function stItems(){var a=[];
 ['HBM4-A','HB-TEST'].forEach(function(pid){pts(pid).forEach(function(x){if(x.stage>=4)return;a.push({id:'S-'+x.code,kind:'셋업',k:'set',t:x.code+' '+x.name+' · '+x.m,p:pid,who:x.who,st:x.stage<=1?'대기':'진행',due:ddTxt(x.dd),open:'step:'+pid+'/'+x.code+'/his',risk:x.st});});});
 D.issues.forEach(function(i){var s=S.issSt[i.id]||i.st;a.push({id:i.id,kind:'이슈',k:'iss',t:i.t,p:i.p,who:i.who,st:s==='종결'?'완료':s==='열림'?'대기':'진행',due:i.age+'일째',open:'item:'+i.id,risk:i.sev==='S1'?'red':i.sev==='S2'?'orange':''});});
 S.extraReq.concat(D.requests).forEach(function(r){a.push({id:r.id,kind:'요청',k:'req',t:r.t,p:r.p,who:r.who==='—'?'미배정':r.who,st:r.stage>=4?'완료':r.stage>=2?'진행':'대기',due:r.due,open:'item:'+r.id});});
 D.vendors.forEach(function(v){var li=v.link&&D.issues.filter(function(i){return i.id===v.link;})[0];a.push({id:v.id,kind:'설비사',k:'ven',t:v.t,p:li?li.p:'공통',who:v.who,st:v.stage>=6?'완료':wait(v)>5?'멈춤':'진행',due:'대기 '+wait(v)+'일',open:'item:'+v.id});});
 D.evals.forEach(function(e){var r=S.evRes[e.id],res=r?r.res:e.res;a.push({id:e.id,kind:'평가',k:'evl',t:e.t,p:'공통',who:e.who,st:res==='진행 중'?'진행':res==='멈춤'?'멈춤':'완료',due:e.last,open:'item:'+e.id});});
 S.todos.forEach(function(t){a.push({id:t.id,kind:'할일',k:'todo',t:t.t,p:'공통',who:t.who,st:t.done?'완료':'대기',due:t.due||'—',open:'todo:'+t.id});});
 a.forEach(function(x){var o=S.stOv[x.id];if(o)for(var f in o)x[f]=o[f];x.part=(D.people[x.who]||{}).part||'—';});
 return a;}
function sOrder(f,vals){var o=f==='p'?D.products.map(function(p){return p.id;}).concat(['공통']):SORD[f];return vals.sort(function(a,b){var ia=o?o.indexOf(a):-1,ib=o?o.indexOf(b):-1;if(ia<0)ia=99;if(ib<0)ib=99;return ia-ib||String(a).localeCompare(String(b),'ko');});}
function sTree(items,fields,path){if(!fields.length)return null;var f=fields[0],g={};items.forEach(function(x){(g[x[f]]=g[x[f]]||[]).push(x);});
 return sOrder(f,Object.keys(g)).map(function(v){var p=path.concat([[f,v]]);return {f:f,v:v,path:p,key:p.map(function(q){return q[0]+'='+q[1];}).join('|'),items:g[v],kids:sTree(g[v],fields.slice(1),p)};});}
function sRows(nodes,d,out){nodes.forEach(function(n){out.push({g:n,d:d});if(!S.stFold[n.key]){if(n.kids)sRows(n.kids,d+1,out);else n.items.forEach(function(x){out.push({x:x,d:d+1,gk:n.key});});}});return out;}
function lvIc(f){return '<span class="lv" style="color:'+SF[f].c+'">'+I(SF[f].ic)+'</span>';}
function sRow(r){
 if(r.g){var n=r.g,dn=n.items.filter(function(x){return x.st==='완료';}).length,tot=n.items.length,fold=!!S.stFold[n.key];
  return '<div class="srw grp" role="treeitem" aria-expanded="'+(!fold)+'" aria-level="'+(r.d+1)+'" tabindex="-1" data-k="'+esc(n.key)+'"'+A('sfold:'+n.key)+' style="--d:'+r.d+'"><span class="c1"><span class="fd">'+I('chev')+'</span>'+lvIc(n.f)+'<b class="ell">'+esc(n.v)+'</b><span class="lvn">'+SF[n.f].n+'</span></span><span class="rl">'+bar(Math.round(dn*100/tot),dn===tot?'green':'')+'<span class="cnt num">'+dn+'/'+tot+'</span></span><span></span><span></span><span></span></div>';}
 var x=r.x;
 return '<div class="srw it" role="treeitem" aria-level="'+(r.d+1)+'" tabindex="-1" draggable="true" data-id="'+x.id+'" data-gk="'+esc(r.gk)+'"'+A(x.open)+' style="--d:'+r.d+'"><span class="c1"><span class="fd"></span>'+tile(x.k,1)+'<span class="mono t3 sid">'+x.id+'</span><span class="ell stt">'+esc(x.t)+'</span>'+(x.risk==='red'?'<span class="dot d-red" title="위험"></span>':x.risk==='orange'?'<span class="dot d-orange" title="주의"></span>':'')+'</span><span>'+chip(x.st,SC[x.st])+'</span><span class="row-f who">'+(D.people[x.who]?av(x.who):'')+'<span class="ell">'+esc(x.who)+'</span></span><span class="t3 num ell">'+esc(x.due)+'</span><span class="t3 ell">'+esc(S.stG.indexOf('p')<0?x.p:x.part)+'</span></div>';}
VIEWS.structure=function(){
 var all=stItems(),items=all.filter(function(x){return (!S.stMine||x.who==='김MI')&&(!S.stDone||x.st!=='완료');}),nd=items.filter(function(x){return x.st==='완료';}).length,gk=S.stG.join(',');
 var h=hd('구조','일 '+items.length+'개 · 완료 '+nd+' · 묶는 순서를 바꾸면 같은 일을 다른 눈으로 봐요 · 일을 다른 묶음으로 끌면 값이 바뀌어요','<div class="seg">'+SVIEWS.map(function(v){return '<button'+A('sgset:'+v[0])+' aria-pressed="'+(gk===v[0])+'">'+v[1]+'</button>';}).join('')+'</div><button class="btn"'+A('toast:현재 보기를 "내 보기"로 저장했어요 · 사이드바에 고정돼요 (목업)')+'>보기 저장</button>');
 var bar0='<div class="sbar"><span class="t3 sk">묶기</span>'+S.stG.map(function(f,i){return (i?'<span class="t4">›</span>':'')+'<button class="lvc" draggable="true" data-sf="'+f+'"'+A('sgmenu:'+f)+' title="끌어서 순서 바꾸기 · 눌러서 옮기기·빼기">'+lvIc(f)+esc(SF[f].n)+'</button>';}).join('')+
  (S.stG.length<4?'<button class="chip"'+A('sgadd')+'>'+I('plus')+'묶기 추가</button>':'')+'<span class="sp"></span><button class="chip"'+A('stmine')+' aria-pressed="'+S.stMine+'">내 것만</button><button class="chip"'+A('stdone')+' aria-pressed="'+S.stDone+'">완료 숨기기</button><span class="vr"></span><button class="btn sm ghost"'+A('sfold:*all')+'>모두 접기</button><button class="btn sm ghost"'+A('sfold:*none')+'>모두 펼치기</button></div>';
 var rows=sRows(sTree(items,S.stG,[]),0,[]);
 var t='<div class="card flush stv">'+bar0+'<div class="shd"><span>이름</span><span>진행·상태</span><span>담당</span><span>기한</span><span>'+(S.stG.indexOf('p')<0?'제품':'파트')+'</span></div><div class="st-tree" role="tree" tabindex="0" aria-label="구조">'+(rows.length?rows.map(sRow).join(''):'<div class="t3" style="padding:24px;text-align:center">조건에 맞는 일이 없어요</div>')+'</div>'+
  '<div class="sft t3">↑↓ 이동 · ←→ 접기·펼치기 · Enter 열기 · 일을 끌어 다른 묶음에 놓으면 그 묶음의 값으로 바뀌어요 (유형·파트는 바꿀 수 없음) · 되돌리기 가능</div></div>';
 return h+t;
};
function sFocus(){if(S.view!=='structure'||!S.sFocus)return;var e=host.querySelector(S.sFocus.k?'.srw.grp[data-k="'+S.sFocus.k.replace(/"/g,'\\"')+'"]':'.srw.it[data-id="'+S.sFocus.id+'"]');if(e)e.focus({preventScroll:false});}
function sDrop(id,key){var it=stItems().filter(function(x){return x.id===id;})[0];if(!it||!key)return;
 var pairs=key.split('|').map(function(p){var i=p.indexOf('=');return [p.slice(0,i),p.slice(i+1)];}),ch=[],bad=null;
 pairs.forEach(function(q){if(it[q[0]]!==q[1]){if(SF[q[0]].lock)bad=SF[q[0]].n;else ch.push(q);}});
 if(bad){toast(josa(bad,'은','는')+' 끌어서 바꿀 수 없어요 · '+josa(id,'은','는')+' '+it[pairs[0][0]]+'에 그대로 있어요');return;}
 if(!ch.length)return;var prev=JSON.parse(JSON.stringify(S.stOv[id]||{}));S.stOv[id]=S.stOv[id]||{};
 ch.forEach(function(q){S.stOv[id][q[0]]=q[1];});S.sFocus={id:id};render(true);sFocus();
 toast(id+' · '+ch.map(function(q){return SF[q[0]].n+' '+it[q[0]]+' → '+q[1];}).join(' · '),function(){S.stOv[id]=prev;render(true);});}

/* ══════════════ 결함 사례 ══════════════ */
var CC={'공정':'c-blue','설비':'c-teal','소재':'c-indigo','설계':'c-purple','검사 오경보':'c-orange','미확정':'c-gray'};
var KN={df:'광학 DF',bf:'광학 BF',sem:'SEM',tem:'TEM',eds:'EDS',sat:'SAT',ir:'IR',xr:'X-ray',afm:'AFM',fib:'FIB-SEM'};
var ANA={tem:'TEM',eds:'EDS',sem:'SEM',fib:'FIB',sat:'SAT',xr:'X-ray',afm:'AFM'};
function mdv(d){var p=String(d).split('/');return (+p[0])*100+(+p[1]||0);}
function doiN(c){var d=D.dois.filter(function(x){return x.c===c;})[0];return d?d.n:'';}
function csAna(c){var a={};c.img.forEach(function(m){if(ANA[m[0]])a[ANA[m[0]]]=1;});c.ana.forEach(function(x){if(['TEM','EDS','SEM','FIB','SAT','X-ray','AFM'].indexOf(x[0])>=0)a[x[0]]=1;});return Object.keys(a);}
function csById(id){return D.cases.filter(function(c){return c.id===id;})[0];}
function csHit(c,skip){var F=S.cs,q=(F.q||'').trim().toLowerCase();
 return (skip==='p'||F.p==='전체'||c.p===F.p)&&(skip==='d'||F.d==='전체'||c.doi===F.d)&&(skip==='a'||F.a==='전체'||csAna(c).indexOf(F.a)>=0)&&(skip==='c'||F.c==='전체'||c.cause[0]===F.c)&&
  (!q||[c.id,c.t,c.p,c.s,c.doi,doiN(c.doi),c.cause[2],c.lot,c.tool,c.sym,c.act].join(' ').toLowerCase().indexOf(q)>=0);}
function csCard(c){var an=csAna(c);
 return '<button class="csc"'+A('case:'+c.id)+'><span class="csi">'+micro(c.img[0][0],c.img[0][2],0,c.doi)+'<span class="csn">'+I('image')+c.img.length+'</span>'+(an.length?'<span class="csa">'+an.slice(0,3).join(' · ')+'</span>':'')+'</span><span class="csb"><b class="cst2">'+esc(c.t)+'</b><span class="csm t3"><span class="mono">'+esc(c.p+' '+c.s)+'</span> · '+esc(c.doi+' '+doiN(c.doi))+'</span><span class="csf2">'+chip(c.cause[0],CC[c.cause[0]])+chip(c.st,c.st==='확정'?'c-green':c.st==='검토'?'c-blue':'c-purple')+'<span class="sp"></span><span class="t3 num" style="font-size:11px">'+c.date+'</span></span></span></button>';}
VIEWS.cases=function(){
 var F=S.cs,all=D.cases,list=all.filter(function(c){return csHit(c);}),nOk=all.filter(function(c){return c.st==='확정';}).length;
 var h=hd('결함 사례','사례 '+all.length+' · 확정 '+nOk+' · 제품·스텝·DOI별로 이미지, TEM·EDS 분석, 원인과 조치를 쌓아요','<button class="btn"'+A('csimport')+'>'+I('upload')+'DOI 패키지 가져오기</button><button class="btn ai"'+A('csai')+'>'+I('spark')+'보고서로 사례 만들기</button><button class="btn pri"'+A('csnew')+'>'+I('plus')+'사례 등록</button>');
 var cnt=function(key,v){return all.filter(function(c){var o={};o[key]=v;return (key==='p'?c.p===v:key==='d'?c.doi===v:key==='a'?csAna(c).indexOf(v)>=0:c.cause[0]===v)&&csHit(c,key);}).length;};
 var fl=function(label,key,vals,fmt){return '<div class="csf"><span class="t3 csl">'+label+'</span>'+['전체'].concat(vals).map(function(v){var n=v==='전체'?0:cnt(key,v);if(v!=='전체'&&!n&&F[key]!==v)return '';return '<button class="chip"'+A('csf:'+key+':'+v)+' aria-pressed="'+(F[key]===v)+'">'+esc(fmt&&v!=='전체'?fmt(v):v)+(v!=='전체'?'<span class="n num">'+n+'</span>':'')+'</button>';}).join('')+'</div>';};
 h+='<div class="card csbar"><div class="row-f" style="gap:8px"><label class="cs-q">'+I('search')+'<input id="mi-csq" placeholder="제목·원인·Lot·설비로 찾기" value="'+esc(F.q)+'" autocomplete="off"></label><div class="seg">'+[['gal','갤러리'],['tbl','표'],['mx','제품 × DOI']].map(function(v){return '<button'+A('csv:'+v[0])+' aria-pressed="'+(F.v===v[0])+'">'+v[1]+'</button>';}).join('')+'</div><span class="sp"></span><span class="t3 num" style="font-size:12px">'+list.length+'건'+(F.p!=='전체'||F.d!=='전체'||F.a!=='전체'||F.c!=='전체'||F.q?' · <button class="btn ghost sm" style="display:inline-flex"'+A('csclear')+'>조건 지우기</button>':'')+'</span></div>'+
  fl('제품','p',D.products.map(function(p){return p.id;}))+fl('DOI','d',D.dois.map(function(d){return d.c;}),function(v){return v+' '+doiN(v);})+fl('분석','a',['TEM','EDS','SEM','FIB','SAT','X-ray','AFM'])+fl('원인','c',D.CAUSES)+'</div>';
 if(F.v==='mx'){var ps=D.products.map(function(p){return p.id;}),ds=D.dois;
  h+='<div class="card"><div class="h2">제품 × DOI<span class="t3">· 칸 숫자 = 사례 수 · 누르면 그 사례만</span></div><div class="cmx" style="grid-template-columns:84px repeat('+ds.length+',minmax(0,1fr))"><span></span>'+ds.map(function(d){return '<span class="hh" title="'+esc(d.n+' · '+d.d)+'"><b>'+d.c+'</b>'+esc(d.n)+'</span>';}).join('')+
   ps.map(function(p){return '<span class="hp">'+esc(p)+'</span>'+ds.map(function(d){var n=all.filter(function(c){return c.p===p&&c.doi===d.c;}).length;return '<button class="mc'+(n?' on':'')+'"'+(n?A('csmx:'+p+':'+d.c):' disabled')+' style="--a:'+Math.min(1,n/3)+'" title="'+esc(p+' · '+d.c+' '+d.n+' · '+n+'건')+'">'+(n||'')+'</button>';}).join('');}).join('')+'</div><p class="t3" style="font-size:11.5px;margin-top:10px">같은 DOI가 여러 제품에 있으면 원인이 같은지 먼저 비교해요 (예: C02 Cu 돌출 — HBM4-A 공정, HBM3E-B 소재).</p></div>';
 } else if(F.v==='tbl'){
  h+='<div class="card flush"><table class="tbl cstbl"><tr><th>사례</th><th>제품·스텝</th><th>DOI</th><th>제목</th><th>분석</th><th>원인</th><th>상태</th><th>날짜</th></tr>'+list.map(function(c){return '<tr'+A('case:'+c.id)+'><td class="mono t3">'+c.id+'</td><td class="num">'+esc(c.p+' '+c.s)+'</td><td>'+esc(c.doi+' '+doiN(c.doi))+'</td><td><span class="ell" style="display:block;max-width:340px">'+esc(c.t)+'</span></td><td class="t3">'+csAna(c).join(' · ')+'</td><td>'+chip(c.cause[0],CC[c.cause[0]])+'</td><td>'+chip(c.st,c.st==='확정'?'c-green':c.st==='검토'?'c-blue':'c-purple')+'</td><td class="num t3">'+c.date+'</td></tr>';}).join('')+'</table>'+(list.length?'':'<div class="t3" style="padding:20px;text-align:center">조건에 맞는 사례가 없어요</div>')+'</div>';
 } else h+=list.length?'<div class="csg">'+list.map(csCard).join('')+'</div>':'<div class="card t3" style="padding:28px;text-align:center">조건에 맞는 사례가 없어요. <button class="btn ghost sm"'+A('csclear')+'>조건 지우기</button></div>';
 return h;
};

/* ══════════════ 시트 ══════════════ */
function openSheet(html){el.sheet.innerHTML=html;el.sheet.classList.add('on');el.scrim.classList.add('on');S.sheet=true;fillBars(el.sheet,false);var c=el.sheet.querySelector('.sh-b');if(c)c.scrollTop=0;}
function closeSheet(silent){el.sheet.classList.remove('on');el.scrim.classList.remove('on');S.sheet=null;}
function shTop(crumb,link,win){return '<div class="sh-top"><span class="t3 ell" style="font-size:12px;flex:1">'+crumb+'</span>'+(link?'<button class="ib"'+A('copylink:'+link)+' title="링크 복사">'+I('link')+'</button>':'')+(win?'<button class="ib"'+A('popout:'+win)+' title="새 창으로 열기">'+I('win')+'</button>':'')+'<button class="ib"'+A('closesheet')+' title="닫기 (Esc)">'+I('x')+'</button></div>';}
var EASY={
 'HBM4-A/3150':()=>'웨이퍼 뒷면을 깎아 '+term('TSV')+' 구리 기둥 끝을 드러낸 직후('+term('Reveal','Backside Reveal')+')예요. 구리가 너무 튀어나오거나, 실리콘이 덜 깎여 남거나, 긁힌 자국이 있으면 다음 범프·본딩에서 불량이 돼요. '+term('DF','암시야(DF)')+' 검사로 표면의 작은 돌출과 파티클을 잡아요.',
 'HBM4-A/2160':()=>'TSV에 구리를 채운 뒤 CMP로 표면을 평평하게 깎은 직후예요. 긁힘, 구리 잔여물, 얼룩이 남으면 위에 쌓는 막이 들떠요. '+term('BF','명시야(BF)')+' 검사로 패턴과 스크래치를 봐요.',
 'HB-TEST/1310':()=>'위아래 웨이퍼를 붙인 직후예요. 두 웨이퍼의 구리 패드가 정확히 겹쳐야 전기가 통해요. '+term('오버레이')+' 계측으로 얼마나 어긋났는지 nm 단위로 재요.',
 'HB-TEST/1320':()=>'붙인 웨이퍼 사이에 빈 공간(보이드)이 생기면 접합이 약해져요. '+term('SAT')+' 초음파 검사로 접합면 안쪽을 들여다봐요.',
 'HB-TEST/1110':()=>'본딩 전에 구리 패드 표면을 CMP로 깎은 직후예요. 패드가 너무 오목하면('+term('디싱')+') 본딩 때 구리끼리 닿지 않아요. 그래서 nm 단위로 재요.',
 'HBM4-A/3110':()=>'웨이퍼를 수십 µm까지 얇게 깎은 직후예요. 두께가 고르지 않으면('+term('TTV')+') 다음 Reveal에서 TSV가 고르게 드러나지 않아요.'
};
function openStep(pid,code,tab){
 if(PLAIN){
  closeSheet(true);
  var steps=(pdata(pid)||{steps:[]}).steps,legacy=steps.find(function(s){return s.legacyCode===code;});
  if(legacy){openGridRow(legacy.key);return;}
  var matches=steps.filter(function(s){return s.r[0]===code;});
  if(matches.length===1)openGridRow(matches[0].key);else toast(matches.length?'같은 STEP이 여러 상세에 있어요 · 상세에서 선택해 주세요':'스텝을 찾지 못했어요');
  return;
 }
 var x=pt(pid,code);if(!x){toast('스텝을 찾지 못했어요');return;}
 if(tab)S.stepTab=tab;S.stepRef=pid+'/'+code;
 var rich=x.key==='HBM4-A/3150';
 var h='<div class="sh-h">'+shTop(esc(pid)+' › '+esc(x.mod)+' › '+esc(code),'step/'+pid+'/'+code,'step/'+pid+'/'+code+'/'+S.stepTab);
 h+='<div class="sh-t">'+esc(x.name)+' · '+esc(x.m)+'</div><div class="sh-m">'+av(x.who)+' '+esc(x.who)+'(정)'+(rich?' · '+av('정광학')+' 정광학(부) · 공정 정공정 · 설비 DF-03':' · 설비 그룹 '+esc(x.m))+'</div>';
 h+='<div class="steps"'+MI_NEWHIRE.scope(x.m,x.uid||x.key,x.ver,x.name)+'>'+D.STAGES.map(function(s,i){return (i?'<span class="ln'+(i<=x.stage?' done':'')+'"></span>':'')+'<div class="s'+(i<x.stage?' done':i===x.stage?' cur':'')+'" tabindex="0"'+MI_NEWHIRE.stage(i)+'><i>'+(i<x.stage?I('check').replace('<svg','<svg style="width:12px;height:12px;stroke-width:2.6"'):i)+'</i>'+s+'</div>';}).join('')+'</div>';
 h+='<button class="btn sm"'+A('go:mod-issues/'+MI_ISSUES.stepKey(x))+'>스텝 이슈 보기</button><button class="btn sm"'+A('go:mod-history/'+MI_ISSUES.stepKey(x))+'>활동 이력</button>';
 var openIss=issAt(pid,code).filter(function(i){return (S.issSt[i.id]||i.st)!=='종결';});
 h+='<div class="row-f" style="flex-wrap:wrap;gap:6px;margin:12px 0 4px">'+chip('Lot '+ddTxt(x.dd)+(rich?' · 12/13':''),x.st?(x.st==='red'?'c-red':'c-orange'):'c-gray')+(openIss.length?chip('열린 이슈 '+openIss.length,'c-orange'):chip('열린 이슈 없음','c-green'))+chip(rich?'PRP v3 사용 중 · v4 초안':'PRP '+x.ver,'c-blue')+(x.note&&!openIss.length?chip(x.note,'c-orange'):'')+'</div></div>';
 h+='<div class="sh-b"><div class="card" style="margin:10px 0 14px;background:var(--surface-2)"><div class="h2" style="padding-bottom:6px">'+I('bulb').replace('<svg','<svg style="width:15px;height:15px;color:var(--yellow-t)"')+'이 스텝이 하는 일<span class="t3">· 쉽게</span></div>'+(EASY[x.key]?'<p style="font-size:13px;line-height:1.7">'+EASY[x.key]()+'</p><div class="t3" style="font-size:11px;margin-top:6px">AI 초안 → '+esc(x.who)+' 승인 · 12/01</div>':'<p class="t2" style="font-size:12.5px">이 스텝을 지난 웨이퍼를 '+esc(josa(x.m,'으로','로'))+' 확인해, 다음 공정으로 넘어가기 전에 이상을 걸러 내요. 쉬운 설명은 아직 승인 전이에요.</p><button class="btn sm ai" style="margin-top:8px"'+A('toast:AI가 스텝 이름·방식·연결된 지식으로 설명 초안을 만들어 담당에게 보냈어요')+'>'+I('spark')+'AI 초안 만들기</button>')+'</div>';
 var tabs=[['his','이력'],['prp','PRP'],['know','결함·지식'],['req','요청']];
 h+='<div class="seg" style="margin-bottom:var(--gap)">'+tabs.map(function(t){return '<button'+A('steptab:'+t[0])+' aria-pressed="'+(S.stepTab===t[0])+'">'+t[1]+'</button>';}).join('')+'</div>';
 h+='<div id="mi-steptab">'+stepTab(x,rich)+'</div></div>';
 h+='<div class="sh-f">'+(x.stage<5?'<button class="btn pri"'+A('bump:'+pid+'/'+code)+'>'+I('up')+'단계 올리기 → '+D.STAGES[x.stage+1]+'</button>':chip('안정 단계','c-green'))+'<button class="btn"'+A('newissue:'+pid+'/'+code)+'>'+I('iss')+'이슈 기록</button><button class="btn"'+A('capture')+'>'+I('know')+'지식 추가</button><span class="sp"></span><span class="t3" style="font-size:11.5px">'+(rich?'마지막 변경 12/09 김MI':'')+'</span></div>';
 openSheet(h);
}
function stepTab(x,rich){
 var t=S.stepTab;
 if(t==='his'){
  var ev=rich?D.history3150:[].concat(issAt(x.pid,x.code).map(function(i){return [i.open,'iss','이슈 '+i.id+' · '+i.sev+(i.p!==x.pid||i.s!==x.code?' (여러 스텝 영향)':''),i.t+' · '+i.who,[],i.sev==='S1'];}),D.closed.filter(function(i){return i.p===x.pid&&i.s===x.code;}).map(function(i){return [i.w+'주 전','iss','이슈 '+i.id+' 종결',i.t,[]];}),x.stage>=4?[['10월','set','PRP '+x.ver+' 연동','담당 '+x.who,[]]]:[],[['9월','learn','셋업 시작','담당 '+x.who+' 지정',[]]]);
  var tm={set:'set',know:'know',iss:'iss',chg:'chg',req:'req',learn:'learn'};
  return '<div class="t3" style="font-size:11.5px;margin:0 0 6px">요청·이슈·PRP·공정 변경·지식을 시간순으로 함께 봐요'+(rich?' · <span style="color:var(--orange-t)">주황 = 원인 후보로 연결된 사건</span>':'')+'</div><div class="his">'+ev.map(function(e){return '<div class="e'+(e[5]?' hl':'')+'"><span class="d">'+esc(e[0])+'</span>'+tile(tm[e[1]]||'req',1)+'<div class="b"><b>'+esc(e[2])+'</b><span>'+esc(e[3])+'</span>'+(e[4]&&e[4].length?'<div class="lk">'+e[4].map(function(l){return '<button class="chip"'+A(/^K-/.test(l)?'kc:'+l:/^[IRVE]-/.test(l)?'item:'+l.split(' ')[0]:'toast:'+l)+'>'+esc(l)+'</button>';}).join('')+'</div>':'')+'</div></div>';}).join('')+'</div>';
 }
 if(t==='prp'){
  if(!rich)return '<div class="card" style="text-align:center;padding:26px"><div style="font-size:13.5px;font-weight:650">PRP 파라미터가 아직 입력 전이에요</div><p class="t3" style="font-size:12.5px;margin:6px 0 12px"><span class="landing-guide">설비에서 레시피를 내보낸 파일을 끌어다 놓거나, 같은 방식의 다른 제품 스텝에서 복사해 시작해요.</span></p><div class="row-f" style="justify-content:center"><button class="btn"'+A('toast:파일을 끌어다 놓으면 설비 모델별 파서가 파라미터를 채워요 (4단계)')+'>'+I('file')+'설비 파일 올리기</button><button class="btn pri"'+A('toast:HBM3E-B 같은 스텝의 PRP v6을 v1 초안으로 복사했어요')+'>'+I('copy')+'비슷한 스텝에서 복사</button></div></div>';
  var V=D.prp.vers,to=S.prpTo,fr=Math.max(0,to-1);
  var s='<div class="row-f" style="margin-bottom:10px"><span class="t3" style="font-size:12px">버전을 누르면 바로 앞 버전과 비교해요</span><span class="sp"></span><div class="seg"><button'+A('prponly:0')+' aria-pressed="'+(!S.prpOnly)+'">전체</button><button'+A('prponly:1')+' aria-pressed="'+S.prpOnly+'">바뀐 것만</button></div></div>';
  s+='<div class="vers">'+V.map(function(v,i){return '<button class="ver"'+A('prpto:'+i)+' aria-pressed="'+(i===to)+'"><b>'+v.v+(v.st==='사용 중'?chip('사용 중','c-green'):v.st==='초안'?chip('초안','c-purple'):'')+'</b><span>'+v.d+' · '+v.who+'</span></button>';}).join('')+'</div>';
  s+='<div class="card flush" style="margin-top:12px"><table class="tbl"><tr><th>그룹</th><th>파라미터</th><th>'+V[fr].v+(to===0?'':' ('+V[fr].d+')')+'</th><th>'+V[to].v+' ('+V[to].d+')</th><th></th></tr>';
  D.prp.params.forEach(function(p){var a=p[2][fr],b=p[2][to],ch=to>0&&a!==b;if(S.prpOnly&&!ch)return;var add=ch&&(a==='없음'||a==='—');
   s+='<tr class="'+(ch?'chg':'')+'"><td class="grp">'+p[0]+'</td><td>'+esc(p[1])+'</td><td class="'+(ch?'old':'t2')+'">'+esc(a)+'</td><td class="'+(ch?'new':'')+'">'+esc(b)+'</td><td>'+(ch?chip(add?'추가':'바뀜',add?'c-green':'c-yellow'):'')+'</td></tr>';});
  s+='</table></div><div class="why"><b>'+V[to].v+'를 만든 이유</b> <span class="t3">· 필수 입력</span><div style="margin-top:4px">'+esc(V[to].why)+'</div>'+(V[to].link?'<div class="row-f" style="margin-top:8px;gap:6px"><button class="chip"'+A('item:'+V[to].link)+'>'+V[to].link+'</button>'+(to===3?'<button class="chip"'+A('toast:C-0052 · Reveal Si 식각량 +0.4µm · 정공정 · 12/03')+'>C-0052</button>':'')+'</div>':'')+'</div>';
  s+='<div class="row-f" style="margin-top:12px"><button class="btn"'+A('toast:HBM3E-B 3150 광학 DF (v6)와 나란히 비교합니다 · 다른 값 4개')+'>'+I('diff')+'HBM3E-B 3150과 비교</button><button class="btn"'+A('toast:설비 내보내기 파일을 v5 초안으로 올릴 수 있어요 (4단계)')+'>'+I('file')+'설비 파일 올리기</button>'+(to===3?'<span class="sp"></span><button class="btn pri"'+A('prpverify')+'>v4 검증 시작</button>':'')+'</div>';
  return s;
 }
 if(t==='know'){
  var cs=D.cases.filter(function(c){return c.p===x.pid&&c.s===x.code;});
  var csH=cs.length?'<div class="h2">결함 사례<span class="t3">· 이 스텝 '+cs.length+'건 · 제품·스텝·DOI별 이미지와 원인</span><div class="acts"><button class="btn ghost sm"'+A('csgo:'+x.pid+':'+x.code)+'>사례 DB에서 보기</button><button class="btn sm"'+A('csnew')+'>'+I('plus')+'사례</button></div></div><div class="csg mini">'+cs.map(csCard).join('')+'</div>':'';
  if(!rich)return csH+'<div class="t3" style="padding:'+(cs.length?'12px':'18px')+' 4px;font-size:12.5px">'+(cs.length?'이 스텝에 연결된 지식 카드는 아직 없어요. 사례에서 노하우 초안을 만들 수 있어요.':'이 스텝에 연결된 결함 사례·지식 카드가 아직 없어요. 이슈를 종결하거나 대화를 캡처하면 여기에 쌓여요.')+' <button class="btn ghost sm"'+A(cs.length?'cs2k:'+cs[0].id:'capture')+'>'+(cs.length?'노하우 초안':'딸깍 캡처')+'</button></div>';
  var df=[['C02 Cu 돌출',42],['C05 잔여 Si',23],['C01 파티클',18],['C07 스크래치',9],['기타',8]];
  return csH+'<div class="grid g-2" style="margin-top:var(--gap)"><div class="card"><div class="h2">최근 30일 결함 Class</div>'+df.map(function(d){return '<div class="ld" style="grid-template-columns:90px 1fr 36px"><span class="t2">'+d[0]+'</span>'+bar(d[1]*2,'')+'<b>'+d[1]+'%</b></div>';}).join('')+'</div><div class="card"><div class="h2">같은 방식의 다른 제품</div><button class="rw" style="width:100%"'+A('toast:HBM3E-B 3150 광학 DF · PRP v6 · 안정 단계 (목업)')+'><div class="mn"><div class="tt">HBM3E-B 3150 · 광학 DF</div><div class="mt">PRP v6 · 안정 · 정광학</div></div><span class="chev">'+I('chev')+'</span></button><p class="t3" style="font-size:11.5px;margin-top:6px">새 제품 셋업 때 출발점으로 복사해요.</p></div></div>'+
   '<div class="h2" style="margin-top:14px">연결된 지식</div>'+D.know.filter(function(k){return k.links.some(function(l){return l.indexOf('3150')>=0;});}).map(function(k){return '<div class="rw"'+A('kc:'+k.id)+'>'+tile('know',1)+'<div class="mn"><div class="tt" style="font-size:12.5px">'+esc(k.t)+'</div><div class="mt">'+esc(k.ty)+' · '+esc(k.who)+' · 도움 '+k.help+'</div></div><span class="chev">'+I('chev')+'</span></div>';}).join('');
 }
 var rq=S.extraReq.concat(D.requests).filter(function(r){return r.p===x.pid&&r.s===x.code;});
 if(rich)rq=rq.concat([{id:'R-2377',t:'W12 스크래치 확인',from:'최TD',stage:4,eta:'11/21 회신 완료',due:'11/21'}]);
 return rq.length?rq.map(function(r){return '<div class="rw"'+A('item:'+r.id)+'>'+tile('req',1)+'<div class="mn"><div class="tt" style="font-size:12.5px">'+esc(r.t)+'</div><div class="mt"><span class="mono">'+r.id+'</span><span class="sep"></span>'+esc(r.from)+'<span class="sep"></span>'+esc(r.eta)+'</div></div>'+chip(r.stage>=4?'완료':'진행',r.stage>=4?'c-green':'c-blue')+'</div>';}).join(''):'<div class="t3" style="padding:18px 4px;font-size:12.5px">이 스텝에 들어온 요청이 없어요.</div>';
}

function findItem(id){var all=[].concat(D.issues.map(function(i){return ['iss',i];}),D.requests.concat(S.extraReq).map(function(i){return ['req',i];}),D.vendors.map(function(i){return ['ven',i];}),D.evals.map(function(i){return ['evl',i];}));
 for(var i=0;i<all.length;i++)if(all[i][1].id===id)return all[i];var c=D.closed.filter(function(x){return x.id===id;})[0];if(c)return ['iss',{id:c.id,p:c.p,s:c.s,t:c.t,cat:c.cat,sev:'—',st:'종결',who:'—',open:c.w+'주 전',age:c.w*7}];
 if(id==='R-2377')return ['req',{id:'R-2377',p:'HBM4-A',s:'3150',t:'W12 스크래치 확인',type:'결과 확인',from:'최TD',who:'김MI',due:'11/21',stage:4,eta:'11/21 회신 완료'}];
 if(/^I-0331|^I-0356/.test(id))return null;return null;}
function fieldRow(k,v){return '<dt>'+esc(k)+'</dt><dd>'+v+'</dd>';}
function phHTML(it){var ph=issPh(it),sn=S.issSn[it.id]||{};
 return '<div class="h2" style="margin-top:2px">조치 단계<span class="t3">· 임시 조치(봉쇄)만으로는 종결되지 않아요</span></div><div class="row-f" style="gap:6px;flex-wrap:wrap;margin:6px 0 14px">'+PHN.map(function(n,i){return '<button class="chip'+(i<ph?' c-green':i===ph?' c-blue':'')+'"'+A('issph:'+it.id+':'+(i<=ph?i:ph+1))+' title="'+(i<=ph?'이 단계로 되돌리기':'이 단계를 마쳤어요')+'">'+(i<ph?'✓ ':'')+n+(sn[i]?' · '+esc(sn[i]):'')+'</button>';}).join('')+'</div>';}
function openItem(id){
 var f=findItem(id);if(!f){toast(id+' 를 찾지 못했어요');return;}var k=f[0],it=f[1],h='';
 if(k==='req'&&it.type==='질문')return reqSheetPlain(it);
 if(PLAIN){if(k==='req')reqSheetPlain(it);return;}
 if(k==='iss'){var st=S.issSt[it.id]||it.st,sim=D.closed.filter(function(c){return c.id!==it.id&&(c.s===it.s||(it.m&&D.P[c.p]&&pt(c.p,c.s)&&pt(c.p,c.s).m===it.m));}).slice(0,3);
  var det=it.id==='I-0409'?['결함 수 3.1배, 리뷰 120개 중 87%가 오경보','C-0052 Reveal Si 식각량 +0.4µm로 표면 밝기가 바뀜 (원인 후보)','PRP v4 초안: 임계값 28→35, 밝기 균일 영역 제외 필터 · 12/12 검증']:it.id==='I-0412'?['본딩 후 마크 인식 실패 23%','상부 웨이퍼 막질로 마크 대비 저하','조명 세기 +15%, 초점 -0.2µm로 4%까지 개선 · 근본 해결은 설비사 B 패치(V-0118)']:[it.t,'확인 중','—'];
  h='<div class="sh-h">'+shTop('이슈 · '+esc(productLabel(it.p))+' '+esc(it.s),'item/'+it.id,'item/'+it.id)+'<div class="sh-t">'+esc(it.t)+'</div><div class="sh-m"><span class="mono">'+it.id+'</span> · '+chip(it.sev,it.sev==='S1'?'c-red':it.sev==='S2'?'c-orange':'c-gray')+chip(it.cat,'')+' · 열림 '+esc(it.open)+' · '+(it.who?av(it.who)+' '+esc(it.who):'')+'</div>';
  h+='<div class="seg" style="margin:14px 0 4px">'+['열림','조치 중','모니터링','종결'].map(function(s){return '<button'+A('issst:'+it.id+':'+s)+' aria-pressed="'+(st===s)+'">'+s+'</button>';}).join('')+'</div></div>';
  h+='<div class="sh-b"><dl class="fl" style="margin:12px 0 16px">'+fieldRow('스텝','<button class="chip"'+A('step:'+it.p+'/'+it.s+'/his')+'>'+esc(productLabel(it.p))+' '+esc(it.s)+(it.m?' · '+esc(it.m):'')+'</button>')+fieldRow('증상',esc(det[0]))+fieldRow('원인',esc(det[1]))+fieldRow('조치',esc(det[2]))+(it.link?fieldRow('연결','<button class="chip"'+A('item:'+it.link)+'>'+esc(it.link)+'</button>'):'')+(it.also&&it.also.length?fieldRow('영향 받는 스텝 '+(it.also.length+1)+'개',issSteps(it).map(function(x,n){return '<button class="chip'+(n?'':' c-blue')+'"'+A('step:'+x[0]+'/'+x[1]+'/his')+'>'+esc(x[0]+' '+x[1])+'</button>';}).join(' ')):'')+'</dl>'+phHTML(it);
  h+='<div class="h2">비슷한 과거 이슈<span class="t3">· 같은 스텝 → 같은 방식 순</span></div>'+(sim.length?sim.map(function(c){return '<div class="rw"'+A('step:'+c.p+'/'+c.s+'/his')+'><span class="tile sm t-chg">'+I('check')+'</span><div class="mn"><div class="tt" style="font-size:12.5px"><span class="mono t3">'+c.id+'</span>'+esc(c.t)+'</div><div class="mt">'+esc(c.p)+' '+esc(c.s)+' · '+esc(c.cat)+' · '+c.w+'주 전 종결</div></div></div>';}).join(''):'<div class="t3" style="font-size:12.5px;padding:6px 2px">비슷한 이슈가 없어요.</div>')+'</div>';
  h+='<div class="sh-f"><button class="btn pri"'+A('issst:'+it.id+':종결')+'>'+I('check')+'종결</button><button class="btn"'+A('copylink:item/'+it.id)+'>'+I('link')+'링크 복사</button></div>';
 } else if(k==='req'){
  h='<div class="sh-h">'+shTop('요청 · '+esc(productLabel(it.p))+' '+esc(it.s),'item/'+it.id,'item/'+it.id)+'<div class="sh-t">'+esc(it.t)+'</div><div class="sh-m"><span class="mono">'+it.id+'</span> · '+esc(it.type)+' · '+av(it.from)+' '+esc(it.from)+' → '+(it.who!=='—'?av(it.who)+' '+esc(it.who):'배정 전')+' · 기한 '+esc(it.due)+'</div>';
  h+='<div style="margin:14px 0 4px"><div class="seg5">'+[0,1,2,3,4].map(function(i){return '<i class="'+(i<=it.stage?(it.stage===4?'end':'on'):'')+'"></i>';}).join('')+'</div><div class="seg5-l" style="margin-top:4px"><span>새 요청</span><span>담당 배정</span><span>진행</span><span>회신</span><span>완료</span></div></div></div>';
  h+='<div class="sh-b"><dl class="fl" style="margin:12px 0 16px">'+fieldRow('스텝','<button class="chip"'+A('step:'+it.p+'/'+it.s+'/his')+'>'+esc(productLabel(it.p))+' '+esc(it.s)+'</button>')+fieldRow('필요한 것','<div class="row-f" style="flex-wrap:wrap;gap:4px">'+chip('Defect map ✓','c-green')+chip('리뷰 이미지 ✓','c-green')+chip(it.id==='R-2431'?'비교 Lot W03 ✓ (08:12 추가)':'비교 Lot ✗','c-'+(it.id==='R-2431'?'green':'orange'))+'</div>')+fieldRow('설명',esc(it.id==='R-2431'?'W05에서 엣지 쪽 결함이 지난주 대비 많이 늘었습니다. 공정 문제인지 검사 쪽인지 내일 오전 공정 회의 전에 알고 싶습니다.':it.t))+fieldRow('예상',esc(it.eta))+'</dl>'+
   (it.id==='R-2431'?'<div class="aib"><div class="ai-t">'+I('spark')+'원인 후보 · 스텝 이력에서 찾음</div><p style="font-size:12.5px;margin-top:6px">12/03 공정 변경 C-0052(Reveal Si 식각량 +0.4µm) 다음 날부터 3150 DF 결함 수가 3.1배. 리뷰 결과 대부분 오경보(I-0409).</p></div>':'')+'</div>';
  h+='<div class="sh-f">'+(it.stage<4?'<button class="btn pri"'+A('reply:'+it.id)+'>'+I('doc')+'회신 초안</button>':'')+'<button class="btn"'+A('copylink:item/'+it.id)+'>'+I('link')+'링크 복사</button></div>';
 } else if(k==='ven'){var w=wait(it);
  h='<div class="sh-h">'+shTop('설비사 건 · '+esc(it.v)+' · '+esc(it.tool),'item/'+it.id,'item/'+it.id)+'<div class="sh-t">'+esc(it.t)+'</div><div class="sh-m"><span class="mono">'+it.id+'</span> · '+esc(it.type)+' · '+av(it.who)+' '+esc(it.who)+' · 다음 확인 '+esc(it.next)+'</div>';
  h+='<div style="margin:14px 0 4px"><div class="seg5 s7">'+D.VSTAGES.map(function(s,i){return '<i class="'+(i<=it.stage?'on':'')+'"></i>';}).join('')+'</div><div class="seg5-l" style="grid-template-columns:repeat(7,1fr);margin-top:4px">'+D.VSTAGES.map(function(s){return '<span>'+s+'</span>';}).join('')+'</div></div></div>';
  h+='<div class="sh-b"><div class="his" style="margin-top:12px">'+[[w?'—':'오늘','ven','응답 대기 '+w+'일',w>5?'5영업일을 넘겨 독촉 대상이에요':'정상 범위',[],w>5],['12/02','ven','설비사 분석 시작','담당 FSE 배정 · 로그 요청',[]],['12/01','req','MI 요청 등록',esc(it.t)+' · '+esc(it.who),[]]].map(function(e){return '<div class="e'+(e[5]?' hl':'')+'"><span class="d">'+e[0]+'</span>'+tile(e[1],1)+'<div class="b"><b>'+e[2]+'</b><span>'+e[3]+'</span></div></div>';}).join('')+'</div></div>';
  h+='<div class="sh-f">'+(w>5?'<button class="btn pri ai"'+A((it.id==='V-0118'?'esc:':'nudge:')+it.id)+'>'+I('spark')+(it.id==='V-0118'?'에스컬레이션 초안':'독촉 메일 초안')+'</button>':'')+'<button class="btn"'+A('vresp:'+it.id)+'>설비사 응답 기록</button><button class="btn"'+A('copylink:item/'+it.id)+'>'+I('link')+'링크 복사</button></div>';
 } else if(k==='evl'){var r=S.evRes[it.id];
  h='<div class="sh-h">'+shTop('평가','item/'+it.id,'item/'+it.id)+'<div class="sh-t">'+esc(it.t)+'</div><div class="sh-m"><span class="mono">'+it.id+'</span> · '+esc(it.v)+' · '+av(it.who)+' '+esc(it.who)+' · 마지막 활동 '+esc(it.last)+'</div></div>';
  h+='<div class="sh-b"><div style="margin:14px 0"><div class="seg5 s6">'+it.stages.map(function(s,i){return '<i class="'+(it.stop&&!r&&i===it.at?'stop':i<=it.at?'on':'')+'"></i>';}).join('')+'</div><div class="seg5-l s6" style="margin-top:4px">'+it.stages.map(function(s){return '<span>'+s+'</span>';}).join('')+'</div></div><dl class="fl">'+fieldRow('결과',chip(r?r.res:it.res,''))+fieldRow('메모',esc(r?r.note:it.note))+(it.next?fieldRow('이어서',esc(it.next)):'')+fieldRow('진행판','<button class="btn sm"'+A('toast:v2.4 평가 현황판(설비 × Lot·웨이퍼 칸)이 이 탭으로 들어와요')+'>설비 × 웨이퍼 진행판 열기</button>')+'</dl></div>';
  h+='<div class="sh-f">'+(['진행 중','멈춤'].indexOf(r?r.res:it.res)>=0?'<button class="btn pri"'+A('evclose:'+it.id)+'>결론 쓰고 종료</button>':'')+'<button class="btn"'+A('copylink:item/'+it.id)+'>'+I('link')+'링크 복사</button></div>';
 }
 openSheet(h);
}
var LV={'관찰':'c-gray','가설':'c-yellow','검증':'c-blue','표준':'c-green'};
function lvChip(k){var l=k.lv||(k.st==='초안'?'가설':'');return l?chip(l,LV[l]):'';}
function openKnow(id){var k=S.extraKnow.concat(D.know).filter(function(x){return x.id===id;})[0];if(!k){toast('카드를 찾지 못했어요');return;}
 var body={'K-0153':[['생김새','DF: 둘 다 밝은 점 · BF: 돌출은 원형 밝은 테두리, 잔여 Si는 어두운 띠'],['잘 나오는 스텝','HBM4-A 3150, HBM3E-B 3150'],['구분법','TSV 좌표와 겹치면 돌출, 겹치지 않고 띠 모양이면 잔여 Si'],['추천 설정','DF 경사 + BF 겹쳐 보기, 최소 크기 1.2µm']]}[id]||[['요약',k.s]];
 var h='<div class="sh-h">'+shTop('지식 · '+esc(k.ty),'item/'+k.id,'item/'+k.id)+'<div class="sh-t">'+esc(k.t)+'</div><div class="sh-m"><span class="mono">'+k.id+'</span> · '+esc(k.who)+' · 출처 '+esc(k.src)+' '+lvChip(k)+(k.st==='초안'?' · '+chip('AI 초안 · 검토 대기','c-purple'):' · 확인 '+esc(k.ok)+' · 도움 '+k.help)+'</div></div>';
 h+='<div class="sh-b"><div class="row-f" style="flex-wrap:wrap;gap:4px;margin:12px 0">'+k.links.map(function(l){return '<button class="chip"'+A(linkAct(l))+'>'+esc(l)+'</button>';}).join('')+'</div>'+(k.st==='재확인 필요'?'<div style="padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--orange) 10%,transparent);font-size:12.5px;color:var(--orange-t);margin-bottom:var(--gap)">연결된 PRP(HBM4-A 2140 IR 보이드)가 v2로 바뀌었어요. 내용이 아직 맞는지 확인해 주세요.</div>':'')+'<dl class="fl">'+body.map(function(b){return fieldRow(b[0],esc(b[1]));}).join('')+'</dl><p class="t2" style="font-size:12.5px;margin-top:14px;line-height:1.7">'+esc(k.s)+'</p></div>';
 var ev0=D.cases.filter(function(c){return c.links.indexOf(k.id)>=0||k.links.indexOf(c.id)>=0;});
 if(ev0.length)h=h.replace(/<\/div>$/,'')+'<div class="h2" style="margin-top:18px">근거 사례<span class="t3">· 이 노하우가 나온 결함 사례 '+ev0.length+'건</span></div>'+ev0.map(csRow).join('')+'</div>';
 h+='<div class="sh-f">'+(k.st==='초안'?'<button class="btn pri"'+A('approve:'+k.id)+'>'+I('check')+'게시 승인</button>':k.st==='재확인 필요'?'<button class="btn pri"'+A('reconfirm:'+k.id)+'>'+I('check')+'아직 맞아요</button>':'<button class="btn"'+A('helpful:'+k.id)+'>도움 됐어요</button>')+'<button class="btn"'+A('copylink:k/'+k.id)+'>'+I('link')+'링크 복사</button><button class="btn ghost"'+A('toast:수정 제안을 작성자 '+k.who+'에게 보냈어요')+'>수정 제안</button></div>';
 openSheet(h);}

/* ── 합성 현미경 그림 (실제 이미지 아님): 광학 DF·BF, SEM, TEM, EDS, SAT, IR, X-ray, AFM, FIB ── */
var microN=0;
function rng(s){s=Math.floor(s)%2147483647;if(s<=0)s+=2147483646;return function(){s=s*16807%2147483647;return (s-1)/2147483646;};}
function micro(k,seed,big,doi){
 var R=rng(seed*131+7),u='mg'+(++microN),f=function(n){return (+n).toFixed(1);},df='',s='',x,y,i,cx,cy;
 var grain=function(c,op,fr,id){df+='<filter id="'+u+id+'" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="'+(fr||.9)+'" numOctaves="2" seed="'+(seed%89)+'"/><feColorMatrix type="matrix" values="0 0 0 0 '+c+' 0 0 0 0 '+c+' 0 0 0 0 '+c+' '+op+' 0 0 0 0"/></filter>';return '<rect width="160" height="120" fill="#000" filter="url(#'+u+id+')"/>';};
 var scale=function(t,c){return '<rect x="8" y="109" width="24" height="2" fill="'+(c||'#fff')+'"/><text x="35" y="111.6" fill="'+(c||'#fff')+'" style="font-size:7px;font-weight:600">'+t+'</text>';};
 var bump=function(){df+='<radialGradient id="'+u+'b" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f4f5f6"/><stop offset=".55" stop-color="#9a9da2"/><stop offset="1" stop-color="#46484c"/></radialGradient>';return 'url(#'+u+'b)';};
 if(k==='df'){s+='<rect width="160" height="120" fill="#05070b"/>';for(y=6;y<120;y+=12)for(x=6;x<160;x+=12)s+='<circle cx="'+x+'" cy="'+y+'" r=".7" fill="#18212f"/>';
  for(i=0;i<22;i++)s+='<circle cx="'+f(R()*160)+'" cy="'+f(R()*120)+'" r="'+f(.35+R()*.9)+'" fill="#cfe3ff" opacity="'+f(.25+R()*.6)+'"/>';
  cx=55+R()*50;cy=38+R()*38;df+='<radialGradient id="'+u+'r"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#cfe2ff" stop-opacity=".8"/><stop offset="1" stop-color="#5a8cff" stop-opacity="0"/></radialGradient>';
  if(doi==='C05')s+='<path d="M-4 '+f(cy+14)+'C40 '+f(cy+2)+' 96 '+f(cy+26)+' 164 '+f(cy+8)+'" stroke="#a8c8ff" stroke-width="7" opacity=".28" fill="none"/><path d="M-4 '+f(cy+14)+'C40 '+f(cy+2)+' 96 '+f(cy+26)+' 164 '+f(cy+8)+'" stroke="#e5efff" stroke-width="1.4" opacity=".55" fill="none"/>';
  else s+='<circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="9" fill="url(#'+u+'r)"/><circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="1.7" fill="#fff"/>';
  s+='<circle cx="'+f(cx)+'" cy="'+f(doi==='C05'?cy+14:cy)+'" r="13" fill="none" stroke="#ff9f0a" stroke-width="1" stroke-dasharray="3 2"/>'+grain(1,.1,1.1,'g')+scale(doi==='C05'?'50 µm':'20 µm');}
 else if(k==='bf'){df+='<linearGradient id="'+u+'l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9cdd2"/><stop offset="1" stop-color="#a4aab1"/></linearGradient>';s+='<rect width="160" height="120" fill="url(#'+u+'l)"/>';
  for(y=10;y<120;y+=16)for(x=10;x<160;x+=16)s+='<circle cx="'+x+'" cy="'+y+'" r="2.8" fill="#878e96" stroke="#dde0e3" stroke-width=".6"/>';
  if(doi==='C07')s+='<path d="M6 96Q70 18 156 56" stroke="#353a40" stroke-width="1.4" fill="none"/><path d="M6 97.4Q70 19.4 156 57.4" stroke="#eef0f2" stroke-width=".5" fill="none" opacity=".8"/>';
  else if(doi==='K01')s+='<path d="M40 30l8 9-4 7 10 8-3 9 9 7-2 8 8 10" stroke="#24282d" stroke-width="1.2" fill="none"/>';
  else if(doi==='C05')s+='<path d="M-4 70C40 60 96 84 164 66" stroke="#4c5259" stroke-width="7" opacity=".45" fill="none"/>';
  else s+='<ellipse cx="80" cy="60" rx="7" ry="5" fill="#4d535a"/>';
  s+=grain(0,.1,1.3,'g')+scale('20 µm','#1d1d1f');}
 else if(k==='sem'){var bf=bump();s+='<rect width="160" height="120" fill="#5e6165"/>'+grain(1,.22,1.4,'g')+grain(0,.25,.7,'h');
  for(y=14;y<120;y+=24)for(x=14;x<170;x+=24){var hit=(doi==='B03'&&y===38&&(x===62||x===86))||(doi==='C02'&&y===62&&x===86);s+='<ellipse cx="'+(x+1.5)+'" cy="'+(y+3)+'" rx="8" ry="6" fill="#26282b" opacity=".45"/><circle cx="'+x+'" cy="'+y+'" r="'+(hit&&doi==='C02'?9.5:7)+'" fill="'+bf+'"'+(hit&&doi==='C02'?' stroke="#fff" stroke-width=".8"':'')+'/>';}
  if(doi==='B03')s+='<rect x="62" y="33" width="24" height="10" rx="5" fill="'+bf+'"/>';
  if(doi==='C01')s+='<path d="M76 54l7-3 6 4 1 7-5 5-8-1-3-6z" fill="#e9eaeb" stroke="#2f3135" stroke-width=".7"/><circle cx="80" cy="60" r="16" fill="none" stroke="#ff9f0a" stroke-width="1" stroke-dasharray="3 2"/>';
  if(doi==='C07')s+='<path d="M0 84C50 70 110 92 160 74" stroke="#222427" stroke-width="2.4" fill="none"/><path d="M0 82.4C50 68.4 110 90.4 160 72.4" stroke="#d3d5d8" stroke-width=".6" fill="none"/>';
  if(doi==='K01')s+='<path d="M20 20l12 10-3 8 14 9-4 10 13 7-2 10 12 9" stroke="#1d1f22" stroke-width="1.6" fill="none"/>';
  s+=scale(doi==='B03'?'20 µm':'1 µm');}
 else if(k==='tem'){df+='<pattern id="'+u+'p" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0v2.4" stroke="#7f8185" stroke-width=".6"/></pattern>';
  if(doi==='V01'||doi==='D02'){s+='<rect width="160" height="120" fill="#a9abae"/><rect width="160" height="120" fill="url(#'+u+'p)" opacity=".35"/>';
   if(doi==='V01'){s+='<rect y="0" width="160" height="57" fill="#3c3d40"/><rect y="59" width="160" height="61" fill="#47484c"/><rect y="56.6" width="160" height="2.6" fill="#cfd0d2"/><ellipse cx="86" cy="58" rx="15" ry="3.4" fill="#ecedee"/>';
    for(i=0;i<9;i++){x=R()*160;s+='<path d="M'+f(x)+' '+(R()<.5?0:120)+'L'+f(x+R()*30-15)+' 58" stroke="#28292c" stroke-width=".8"/>';}
    s+='<text x="104" y="53" fill="#fff" style="font-size:7px;font-weight:600">산화층 3nm</text><path d="M102 54 92 57" stroke="#fff" stroke-width=".6"/>';}
   else{s+='<rect width="160" height="120" fill="#c6c7c9"/><path d="M0 64H34C52 64 56 73 80 73S108 64 126 64H160V120H0Z" fill="#3e3f42"/><path d="M34 64C52 64 56 73 80 73S108 64 126 64" stroke="#eceded" stroke-width="1" fill="none"/><path d="M80 64V73" stroke="#ff9f0a" stroke-width="1"/><text x="84" y="70" fill="#ff9f0a" style="font-size:7px;font-weight:600">9 nm</text>';}
   s+=grain(1,.12,1.2,'g')+scale('50 nm');}
  else{s+='<rect width="160" height="120" fill="#a3a5a8"/><rect width="160" height="120" fill="url(#'+u+'p)" opacity=".4"/>';
   var top=doi==='C02'?28:doi==='C05'?48:40;s+='<rect y="0" width="160" height="22" fill="#2c2c2f"/>';
   if(doi==='C05')s+='<rect y="22" width="160" height="18" fill="#b9babd"/><text x="112" y="34" fill="#1d1d1f" style="font-size:7px;font-weight:600">잔여 Si</text>';
   s+='<rect x="64" y="'+top+'" width="32" height="'+(120-top)+'" fill="#3c3d41"/><path d="M63.4 120V'+top+'H96.6V120" stroke="#dcdddf" stroke-width="1.2" fill="none"/>';
   if(doi==='C02')s+='<path d="M104 28V42" stroke="#ff9f0a" stroke-width="1"/><path d="M101 28h6M101 42h6" stroke="#ff9f0a" stroke-width="1"/><text x="109" y="38" fill="#ff9f0a" style="font-size:7px;font-weight:600">62 nm</text>';
   s+=grain(1,.12,1.2,'g')+'<rect x="0" y="'+(doi==='C02'?42:40)+'" width="160" height=".8" fill="#e6e7e8" opacity=".6"/>'+scale(doi==='C05'?'200 nm':'50 nm');}}
 else if(k==='eds'){s+='<rect width="160" height="120" fill="#050507"/>';var dot=function(n,col,fx){for(var j=0;j<n;j++){var p=fx();s+='<circle cx="'+f(p[0])+'" cy="'+f(p[1])+'" r="'+f(.6+R()*.8)+'" fill="'+col+'" opacity="'+f(.45+R()*.5)+'"/>';}};
  if(doi==='C01'){dot(80,'#ff4fd8',function(){var a=R()*6.3,r=R()*14;return [80+Math.cos(a)*r,60+Math.sin(a)*r*.8];});dot(60,'#38e0ff',function(){var a=R()*6.3,r=R()*16;return [80+Math.cos(a)*r,60+Math.sin(a)*r*.8];});dot(40,'#3d7bff',function(){return [R()*160,R()*120];});
   s+='<g style="font-size:7px;font-weight:600"><rect x="8" y="7" width="6" height="6" fill="#ff4fd8"/><text x="17" y="12.5" fill="#fff">Al</text><rect x="30" y="7" width="6" height="6" fill="#38e0ff"/><text x="39" y="12.5" fill="#fff">O</text><rect x="50" y="7" width="6" height="6" fill="#3d7bff"/><text x="59" y="12.5" fill="#fff">Si</text></g>';}
  else{dot(150,'#3d7bff',function(){var px=R()*160;while(px>60&&px<100)px=R()*160;return [px,30+R()*90];});dot(170,'#ff8a3d',function(){return [62+R()*36,(doi==='C02'?26:36)+R()*(doi==='C02'?94:84)];});dot(36,'#3ddc97',function(){return [R()*160,26+R()*8];});
   s+='<g style="font-size:7px;font-weight:600"><rect x="8" y="7" width="6" height="6" fill="#ff8a3d"/><text x="17" y="12.5" fill="#fff">Cu</text><rect x="32" y="7" width="6" height="6" fill="#3d7bff"/><text x="41" y="12.5" fill="#fff">Si</text><rect x="54" y="7" width="6" height="6" fill="#3ddc97"/><text x="63" y="12.5" fill="#fff">O</text></g>';}
  s+=scale('1 µm');}
 else if(k==='sat'){s+='<rect width="160" height="120" fill="#0b0f14"/><circle cx="80" cy="60" r="54" fill="#22374a"/>'+grain(1,.16,1,'g');for(y=8;y<120;y+=3)s+='<path d="M0 '+y+'H160" stroke="#000" stroke-width=".5" opacity=".18"/>';
  for(i=0;i<(seed===51?12:9);i++){var a=R()*6.3,r=seed===51?R()*44:R()*26;cx=80+Math.cos(a)*r;cy=60+Math.sin(a)*r;s+=seed===51?'<circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="'+f(2+R()*2)+'" fill="#e8f1fa" opacity=".85"/>':'<path d="M'+f(cx-4)+' '+f(cy)+'q'+f(2+R()*3)+' -'+f(3+R()*3)+' '+f(6+R()*3)+' -'+f(R()*2)+'t'+f(R()*3)+' '+f(4+R()*3)+'z" fill="#e8f1fa" opacity=".8"/>';}
  s+=scale('10 mm');}
 else if(k==='ir'){df+='<radialGradient id="'+u+'v"><stop offset="0" stop-color="#5a6067"/><stop offset="1" stop-color="#2a2e33"/></radialGradient>';s+='<rect width="160" height="120" fill="url(#'+u+'v)"/>';
  for(y=7;y<120;y+=10)for(x=7;x<160;x+=10)s+='<circle cx="'+x+'" cy="'+y+'" r="1.4" fill="#1b1d20"/>';
  for(i=0;i<(seed===52?0:4);i++){cx=30+R()*100;cy=25+R()*70;s+='<circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="'+f(3+R()*3)+'" fill="#08090a" opacity=".85"/><circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="'+f(8+R()*2)+'" fill="none" stroke="#000" opacity=".25"/>';}
  s+=grain(1,.1,1,'g')+scale('100 µm');}
 else if(k==='xr'){var bb=bump();s+='<rect width="160" height="120" fill="#141516"/>';
  if(doi==='V02'){for(x=18;x<160;x+=28)s+='<rect x="'+x+'" y="10" width="12" height="100" rx="2" fill="#cfd0d2"/>';s+='<ellipse cx="80" cy="92" rx="3.2" ry="7" fill="#141516"/><circle cx="80" cy="92" r="13" fill="none" stroke="#ff9f0a" stroke-dasharray="3 2"/>';}
  else{for(y=16;y<120;y+=20)for(x=16;x<160;x+=20)s+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+bb+'"/>';if(doi==='B03')s+='<rect x="56" y="51" width="28" height="10" rx="5" fill="'+bb+'"/><circle cx="66" cy="56" r="17" fill="none" stroke="#ff9f0a" stroke-dasharray="3 2"/>';}
  s+=grain(1,.12,1.1,'g')+scale(doi==='V02'?'20 µm':'50 µm');}
 else if(k==='afm'){s+='<rect width="160" height="120" fill="#f6f7f8"/><path d="M18 14V100H152" stroke="#b5b9be" stroke-width=".8" fill="none"/><path d="M18 46H152" stroke="#dfe2e5" stroke-dasharray="2 2"/>';
  s+='<path d="M18 46H52C66 46 70 84 85 84S104 46 118 46H152V100H18Z" fill="#0a84ff" opacity=".12"/><path d="M18 46H52C66 46 70 84 85 84S104 46 118 46H152" stroke="#0a84ff" stroke-width="1.6" fill="none"/>';
  s+='<g style="font-size:7px" fill="#6e7378"><text x="4" y="48">0</text><text x="1" y="87">−9</text><text x="60" y="112">패드 폭 (µm)</text><text x="88" y="88" fill="#d70015" style="font-weight:600">−9.2 nm</text></g>';}
 else if(k==='fib'){s+='<rect width="160" height="120" fill="#6b6e72"/><rect width="160" height="16" fill="#dadbdd"/>';
  if(doi==='V02')s+='<rect x="66" y="16" width="28" height="104" fill="#c4c6c9"/><ellipse cx="80" cy="96" rx="3" ry="9" fill="#101112"/>';
  else s+='<rect y="16" width="160" height="44" fill="#c4c6c9"/><rect y="62" width="160" height="58" fill="#bcbec1"/><rect y="60" width="160" height="2" fill="#8b8e92"/><ellipse cx="84" cy="61" rx="12" ry="3" fill="#101112"/>';
  s+=grain(1,.18,1.3,'g')+grain(0,.2,.8,'h')+scale('1 µm');}
 return '<svg class="mg" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" role="img" aria-label="'+esc((KN[k]||k)+' 합성 그림')+'"><defs>'+df+'</defs>'+s+'</svg>';
}
function caseLinks(c){return c.links.map(function(l){return '<button class="chip"'+A('wl:'+l)+'>'+esc(l)+'</button>';}).join('');}
function openCase(id){var c=csById(id);if(!c){toast(id+' 사례를 찾지 못했어요');return;}
 S.caseRef=id;var x=pt(c.p,c.s),dn=doiN(c.doi),stc=c.st==='확정'?'c-green':c.st==='검토'?'c-blue':'c-purple';
 var same=D.cases.filter(function(o){return o.doi===c.doi&&o.id!==c.id;}),near=D.cases.filter(function(o){return o.p===c.p&&o.s===c.s&&o.id!==c.id;}),kn=c.links.filter(function(l){return /^K-/.test(l);});
 var h='<div class="sh-h">'+shTop('결함 사례 · '+esc(c.p+' '+c.s)+' · '+esc(c.doi+' '+dn),'case/'+c.id,'case/'+c.id)+'<div class="sh-t">'+esc(c.t)+'</div><div class="sh-m"><span class="mono">'+c.id+'</span> · '+chip(c.st,stc)+(c.ai?chip('AI 초안','c-purple'):'')+' · '+av(c.who)+' '+esc(c.who)+' · '+c.date+(c.rev!=='—'?' · 검토 '+esc(c.rev):'')+'</div>';
 h+='<div class="row-f" style="flex-wrap:wrap;gap:5px;margin:8px 0 2px"><button class="chip c-blue"'+A('step:'+c.p+'/'+c.s+'/know')+'>'+esc(c.p+' '+c.s+(x?' · '+x.name+' · '+x.m:''))+'</button><button class="chip"'+A('csdoi:'+c.doi)+' title="이 DOI 사례 모두 보기">'+esc(c.doi+' '+dn)+'</button>'+chip(c.lot,'')+chip('검출 '+c.tool,'')+'</div></div>';
 h+='<div class="sh-b"><div class="csv"><button class="csv-main"'+A('lb:'+c.id+':0')+' title="크게 보기">'+micro(c.img[0][0],c.img[0][2],0,c.doi)+'<span class="cap">'+esc(c.img[0][1])+'</span></button><div class="csv-th">'+c.img.map(function(m,i){return '<button class="th"'+A('lb:'+c.id+':'+i)+' title="'+esc(m[1])+'">'+micro(m[0],m[2],0,c.doi)+'<span>'+(KN[m[0]]||m[0])+'</span></button>';}).join('')+'</div></div>';
 h+='<dl class="fl" style="margin-top:12px">'+fieldRow('증상',esc(c.sym))+fieldRow('분석',c.ana.map(function(a){return '<div class="ana"><span class="chip c-indigo">'+esc(a[0])+'</span><span>'+esc(a[1])+'</span></div>';}).join(''))+
  fieldRow('원인','<div class="ana">'+chip(c.cause[0],CC[c.cause[0]])+chip(c.cause[1],c.cause[1]==='확정'?'c-green':'c-orange')+'<span>'+esc(c.cause[2])+'</span></div>')+fieldRow('조치',esc(c.act))+fieldRow('결과',esc(c.res))+(c.links.length?fieldRow('연결','<div class="row-f" style="flex-wrap:wrap;gap:4px">'+caseLinks(c)+'</div>'):'')+fieldRow('출처',esc(c.src))+'</dl>';
 if(kn.length)h+='<div class="h2" style="margin-top:14px">이 사례에서 나온 노하우<span class="t3">· 지식 카드</span></div>'+kn.map(function(k){var kk=D.know.filter(function(q){return q.id===k;})[0];return kk?'<div class="rw"'+A('kc:'+k)+'>'+tile('know',1)+'<div class="mn"><div class="tt"><span class="ell">'+esc(kk.t)+'</span></div><div class="mt">'+esc(k+' · '+kk.ty+' · 도움 '+kk.help)+'</div></div><span class="chev">'+I('chev')+'</span></div>':'';}).join('');
 else h+='<div class="aib" style="margin-top:14px"><div class="ai-t">'+I('spark')+'노하우로 올릴까요?</div><p style="font-size:12.5px;margin:4px 0 8px">같은 DOI 사례 '+(same.length+1)+'건의 원인·조치를 묶어 지식 카드 초안을 만들어요. 사람이 확인해야 게시돼요.</p><button class="btn sm ai"'+A('cs2k:'+c.id)+'>'+I('spark')+'노하우 초안 만들기</button></div>';
 if(same.length)h+='<div class="h2" style="margin-top:14px">같은 DOI · 다른 제품·스텝<span class="t3">· 원인이 같은지 비교</span></div>'+same.map(csRow).join('');
 if(near.length)h+='<div class="h2" style="margin-top:14px">같은 스텝의 다른 결함</div>'+near.map(csRow).join('');
 h+='</div><div class="sh-f">'+(c.st==='초안'?'<button class="btn pri"'+A('csok:'+c.id)+'>'+I('check')+'검토 요청</button>':c.st==='검토'?'<button class="btn pri"'+A('csok:'+c.id)+'>'+I('check')+'원인 확정</button>':'')+'<button class="btn ai"'+A('cs2k:'+c.id)+'>'+I('spark')+'노하우 초안</button><button class="btn"'+A('copylink:case/'+c.id)+'>'+I('link')+'링크 복사</button><span class="sp"></span><button class="btn ghost"'+A('toast:사례 페이지를 Confluence 편집기로 열어요 (실제 환경) · 필드는 이 화면에서 고쳐요')+'>Confluence에서 열기</button></div>';
 openSheet(h);}
function csRow(o){return '<div class="rw csr"'+A('case:'+o.id)+'><span class="thm">'+micro(o.img[0][0],o.img[0][2],0,o.doi)+'</span><div class="mn"><div class="tt"><span class="ell">'+esc(o.t)+'</span></div><div class="mt"><span class="mono">'+o.id+'</span><span class="sep"></span>'+esc(o.p+' '+o.s)+'<span class="sep"></span>'+esc(o.cause[0]+' · '+o.cause[1])+'</div></div><span class="chev">'+I('chev')+'</span></div>';}
function openLB(id,i){var c=csById(id);if(!c)return;i=(+i+c.img.length)%c.img.length;S.lb={id:id,i:i};var m=c.img[i];
 el.lb.innerHTML='<div class="lbox-top"><span class="ell"><b>'+esc(c.id)+'</b> · '+esc(c.t)+'</span><span class="sp"></span><span class="num">'+(i+1)+' / '+c.img.length+'</span><button class="ib"'+A('lbx')+' title="닫기 (Esc)">'+I('x')+'</button></div><div class="lbox-img">'+micro(m[0],m[2],1,c.doi)+'</div><div class="lbox-cap"><b>'+esc(KN[m[0]]||m[0])+'</b> · '+esc(m[1])+' · 합성 그림 (실제 이미지 아님)</div>'+
  '<button class="lbox-nav l"'+A('lbn:-1')+' title="이전 (←)">'+I('left')+'</button><button class="lbox-nav r"'+A('lbn:1')+' title="다음 (→)">'+I('chev')+'</button><div class="lbox-strip">'+c.img.map(function(q,j){return '<button class="th'+(j===i?' on':'')+'"'+A('lb:'+c.id+':'+j)+'>'+micro(q[0],q[2],0,c.doi)+'</button>';}).join('')+'</div>';
 el.lb.classList.add('on');}
function closeLB(){el.lb.classList.remove('on');S.lb=null;}
function csNewModal(mode){
 var top=mh('결함 사례 등록','제품·스텝·DOI를 고르고 이미지를 붙이면 돼요 · 원인은 나중에 채워도 돼요',tile('case'));
 if(mode==='ai')return openModal(mh('보고서로 사례 만들기','분석 보고서(PPT·PDF)를 올리면 사내 LLM이 필드와 이미지를 나눠 초안을 만들어요',tile('ai'))+'<div class="m-b"><div class="drop">'+I('upload')+'<b>분석 보고서를 끌어다 놓기</b><span class="t3">PPT · PDF · 이미지 여러 장 · 최대 50MB</span></div><div class="aib" style="margin-top:12px"><div class="ai-t">'+I('spark')+'이렇게 나눠요</div><p style="font-size:12.5px;margin-top:4px;line-height:1.6">슬라이드 제목·본문 → 증상·분석·원인·조치 · 그림 → 이미지(설명은 캡션에서) · 제품·스텝·Lot은 본문에서 찾고 모르면 비워 둬요. 초안은 작성자가 확인해야 검토로 넘어가요.</p></div></div><div class="m-f"><span class="t3" style="font-size:11.5px">예: DC-0240은 PPT 8장에서 만든 초안이에요</span><span class="sp"></span><button class="btn pri"'+A('case:DC-0240')+'>초안 예시 보기</button></div>');
 if(mode==='pkg')return openModal(mh('DOI 패키지 가져오기','MI_Planner DOI 라이브러리에서 내보낸 zip (manifest.json + images/)',tile('case'))+'<div class="m-b"><div class="drop">'+I('upload')+'<b>DOI 패키지 zip을 끌어다 놓기</b><span class="t3">MI_Planner → DOI → 패키지 내보내기</span></div><dl class="fl" style="margin-top:12px"><dt>짝 맞춤</dt><dd class="t2" style="font-size:12.5px">product · plan(제품) · step · defect_type(DOI) · title · description · images[caption] → 사례 필드로 옮겨요. 같은 uid는 다시 가져와도 겹치지 않아요.</dd><dt>상태</dt><dd class="t2" style="font-size:12.5px">가져온 사례는 출처를 남기고 "검토"로 들어와요. 원본 패키지는 첨부로 보관해요.</dd></dl></div><div class="m-f"><span class="sp"></span><button class="btn"'+A('closemodal')+'>닫기</button></div>');
 openModal(top+'<div class="m-b"><dl class="fl"><dt>제품·스텝</dt><dd><input class="in" autofocus value="HBM4-A 3150 Backside Reveal 후 · 광학 DF"></dd><dt>DOI</dt><dd><div class="row-f" style="flex-wrap:wrap;gap:4px">'+D.dois.map(function(d,i){return '<button class="chip"'+(i===1?' aria-pressed="true"':'')+A('toast:DOI '+d.c+' '+d.n+' 선택 (목업)')+'>'+esc(d.c+' '+d.n)+'</button>';}).join('')+'</div></dd><dt>Lot·웨이퍼</dt><dd><input class="in" value="LOT-T016 W04"></dd><dt>이미지</dt><dd><div class="drop sm">'+I('image')+'<span>광학·SEM·TEM·EDS 이미지를 끌어다 놓기 · 장마다 종류와 배율</span></div></dd><dt>원인</dt><dd><div class="row-f" style="flex-wrap:wrap;gap:4px">'+D.CAUSES.map(function(c){return '<button class="chip"'+(c==='미확정'?' aria-pressed="true"':'')+A('toast:원인 '+c+' 선택 (목업)')+'>'+esc(c)+'</button>';}).join('')+'</div></dd></dl></div><div class="m-f"><span class="t3" style="font-size:11.5px">저장하면 사례 페이지 + 이미지 첨부 + 검색용 라벨이 만들어져요</span><span class="sp"></span><button class="btn pri"'+A('cssave')+'>'+I('check')+'초안으로 저장</button></div>');}

/* ══════════════ 모달 ══════════════ */
function openModal(html,after){el.modal.innerHTML=html;el.modal.classList.add('on');el.mscrim.classList.add('on');if(after)after(el.modal);var f=el.modal.querySelector('[autofocus]');if(f)setTimeout(function(){if(f.isConnected&&el.modal.classList.contains('on'))f.focus();},60);else if(inConf)root.focus({preventScroll:true});}
function closeModal(){if(screenUI)screenUI.cancel();el.modal.style.width='';host.scrollLeft=0;host.scrollTop=0;root.scrollLeft=0;el.modal.classList.remove('on');el.mscrim.classList.remove('on');if(inConf)root.focus({preventScroll:true});}
function mh(title,sub,icon){return '<div class="m-h">'+(icon||'')+'<div style="flex:1"><b>'+title+'</b>'+(sub?'<div class="t3" style="font-size:12px">'+sub+'</div>':'')+'</div><button class="ib"'+A('closemodal')+'>'+I('x')+'</button></div>';}
var MAILS={
 'V-0116':{ko:'제목: [DF-02] 초점 맵 재생성 방법 문의(V-0116) 회신 요청\n\n설비사 A 담당자님께,\n\n12/02에 문의드린 DF-02 초점 맵 재생성 방법 건(V-0116) 진행 상황을 여쭙니다.\nDF-03에서는 파장대를 가시광으로 바꾼 뒤 초점 맵을 25점으로 다시 만들어 해결했지만, DF-02는 같은 방법에서 맵 저장 오류가 납니다(로그 첨부).\n\n12/13 Lot 도착 전에 DF-02를 백업 설비로 써야 해서, 12/11(금)까지 방법이나 방문 일정을 알려 주시면 감사하겠습니다.\n\n김MI 드림',
  en:'Subject: Follow-up on V-0116 — DF-02 focus map regeneration\n\nHello,\n\nI am following up on V-0116 (raised 12/02) about regenerating the focus map on DF-02.\nOn DF-03 we solved it by rebuilding a 25-point focus map after switching to the visible band, but DF-02 returns a map save error with the same procedure (log attached).\n\nWe need DF-02 as a backup tool before the lot arrives on 12/13. Could you share a procedure or a visit date by Friday 12/11?\n\nBest regards,\nKim MI'},
 'V-0118':{ko:'제목: [긴급] OVL-02 비대칭 마크 인식 패치(V-0118) 일정 확인 요청 — 12/14 첫 본딩 Lot\n\n설비사 B 영업·서비스 책임자님께 (참조: MI 그룹장)\n\n12/02 요청드린 비대칭 마크 인식 S/W 패치(V-0118)가 8영업일째 회신이 없습니다.\n12/14 HB-TEST 첫 본딩 Lot의 오버레이 전수 측정이 이 패치에 달려 있습니다. 현재 임시 조건으로 인식 실패를 23% → 4%까지 낮췄지만, 전수 측정 기준(1% 이하)에 못 미칩니다.\n\n12/11(금) 오전까지 ① 패치 제공 일정 ② 불가 시 대안(현장 엔지니어 지원)을 알려 주십시오.\n\n최계측 드림',
  en:'Subject: [Urgent] OVL-02 asymmetric mark recognition patch (V-0118) — first bonding lot 12/14\n\nHello (cc: MI group lead),\n\nWe have had no response for 8 business days on V-0118, the S/W patch for asymmetric mark recognition requested on 12/02.\nFull overlay measurement of the first HB-TEST bonding lot on 12/14 depends on this patch. Our workaround reduced recognition failures from 23% to 4%, still above the 1% requirement.\n\nPlease confirm by Friday 12/11 AM: (1) the patch delivery date, or (2) an alternative such as on-site engineer support.\n\nBest regards,\nChoi'}
};
function mailModal(id){var m=MAILS[id],lang=S.mailLang||'ko',isEsc=id==='V-0118';
 openModal(mh(isEsc?'에스컬레이션 메일 초안':'독촉 메일 초안',id+' 이력을 요약해 만들었어요 · 보내는 건 메일 프로그램에서',tile('ai'))+'<div class="m-b"><div class="row-f" style="margin-bottom:10px"><div class="seg"><button'+A('mlang:ko:'+id)+' aria-pressed="'+(lang==='ko')+'">한국어</button><button'+A('mlang:en:'+id)+' aria-pressed="'+(lang==='en')+'">English</button></div><span class="sp"></span>'+chip('AI 초안','c-purple')+'</div><textarea class="ta" style="min-height:250px" id="mi-mail">'+esc(m[lang])+'</textarea><div class="t3" style="font-size:11.5px;margin-top:8px">'+(isEsc?'확인할 것: 로그 첨부 · 수치(23% → 4%)는 12/09 기준 · 참조에 MI 그룹장':'확인할 것: DF-02 오류 로그 첨부 · 기한(12/11)이 Lot 일정과 맞는지')+'</div></div><div class="m-f"><button class="btn"'+A('copyta:mi-mail')+'>'+I('copy')+'복사</button><span class="sp"></span><button class="btn pri"'+A('sent:'+id)+'>보냈어요로 표시</button></div>');}
function weeklyModal(){var ex=exceptions();
 var txt='[광학검사 파트 주간보고 · 12/7~12/11]\n\n■ 이번 주 한 일\n· HBM4-A 셋업률 64% → 68% (PRP 연동 2: 3120, 3160)\n· DF 자동 분류 모델 m2.3 전 DF 설비 적용 완료 (E-0028 채택)\n· 이슈 종결 3건, 지식 카드 +14 (재사용 63회)\n\n■ 다음 주 할 일\n· HBM4-A 3150 PRP v4 검증·연동 (Lot 12/13 도착 전)\n· HB-TEST 첫 본딩 Lot(12/14) 오버레이·SAT 대응\n· E-0031 IR 검사기 데모 결론 (12/11)\n\n■ 이슈·요청 사항\n'+ex.map(function(e){return '· '+(e.lv==='red'?'[위험] ':'[주의] ')+e.t;}).join('\n')+'\n\n■ 숫자\n· 요청 회신 중앙값 0.8일 (목표 1일) · 설비사 응답 대기 5일 초과 2건';
 openModal(mh('주간보고 초안','이번 주 활동 이력에서 자동으로 만들었어요 · 문장만 다듬으세요',tile('ai'))+'<div class="m-b"><textarea class="ta" style="min-height:320px" id="mi-weekly">'+esc(txt)+'</textarea></div><div class="m-f"><button class="btn"'+A('copyta:mi-weekly')+'>'+I('copy')+'복사</button><span class="sp"></span><button class="btn pri"'+A('toast:주간보고 페이지를 만들었어요 · 60 사람/이파트장/주간보고/2026-12-2주')+'>Confluence 페이지로 만들기</button></div>');}
function changeModal(){
 openModal(mh('공정 변경 알리기','1분이면 끝나요 · 영향받는 MI 포인트 담당에게 자동으로 확인 요청이 가요',tile('chg'))+'<div class="m-b"><dl class="fl"><dt>스텝</dt><dd><input class="in" id="mi-chs" placeholder="스텝 코드나 이름 (예: 2160, CMP)" autofocus value="2160"><div id="mi-chlist" style="margin-top:6px"></div></dd><dt>바꾸는 것</dt><dd><input class="in" value="CMP 슬러리 A → B (선택비 개선)"></dd><dt>적용</dt><dd><div class="row-f"><input class="in" value="LOT-T020부터" style="flex:1"><input class="in" value="12/12" style="width:90px"></div></dd></dl></div><div class="m-f"><span class="t3" style="font-size:11.5px">MI 확인 기한: 24시간</span><span class="sp"></span><button class="btn pri"'+A('chsave')+'>알리기</button></div>',function(m){var inp=m.querySelector('#mi-chs');var up=function(){var q=inp.value.trim();var hits=[];D.products.forEach(function(p){if(p.id!=='HBM4-A'&&p.id!=='HB-TEST')return;pts(p.id).forEach(function(x){if(q&&(x.code.indexOf(q)===0||x.name.indexOf(q)>=0))hits.push(x);});});
  m.querySelector('#mi-chlist').innerHTML=hits.slice(0,4).map(function(x){return '<div class="row-f" style="font-size:12px;padding:5px 2px">'+chip(x.pid+' '+x.code,'c-blue')+'<span>'+esc(x.name)+' · '+esc(x.m)+'</span><span class="sp"></span><span class="t3">영향 · '+esc(x.who)+'에게 확인 요청</span></div>';}).join('')||'<span class="t3" style="font-size:12px">맞는 스텝이 없어요. 코드 4자리나 공정 이름으로 찾아 보세요.</span>';};inp.addEventListener('input',up);up();});}
/* ── 저장소 연동 (store.js) ── */
function askRead(){
 var A0=S.ask||(S.ask={step:'',lot:'',desc:'',why:''});
 [['mi-ask-step','step'],['mi-ask-lot','lot'],['mi-ask-desc','desc'],['mi-ask-why','why'],['mi-ask-mentor','mentor']].forEach(function(f){var e=host.querySelector('#'+f[0]);if(e)A0[f[1]]=e.value;});
}
function requestSteps(){
 if(!PLAIN||!DATA)return [];
 return DATA.prods.flatMap(function(p){return p.steps.map(function(s){
  var d=p.details.find(function(d){return d.key===s.detail;});
  return {label:productLabel(MI_IMPORT.routeId(p))+' › '+d.name+' › '+s.r[0],p:MI_IMPORT.routeId(p),s:s.r[0],pk:p.key,sk:s.key};
 });});
}
function askSend(){
 askRead();var a=S.ask,m=a.step.trim().match(/^(\S+)\s+(\d{4})/);
 if(S.askType==='질문'&&!a.mentor?.trim()){askModal(2);toast('받는 선배를 지정해 주세요');return;}
 if((S.askType!=='질문'&&!a.step.trim())||!a.desc.trim()){askModal(2);toast('스텝과 설명을 적어 주세요');return;}
 var due=S.askDue||'내일',who=MI_STORE.s.name||'나',type=S.askType||'결과 확인';
 var row={id:'',p:m?m[1]:a.step.trim(),s:m?m[2]:'',pk:m?(D.uid.p[m[1]]||''):'',sk:m?(D.uid.s[m[1]+'/'+m[2]]||''):'',t:(a.desc.trim().split('\n')[0]).slice(0,60),type:type,from:who,requesterKey:MI_STORE.s.user||'',who:'—',due:due,stage:0,eta:'접수 대기 · 담당 배정 전',lot:a.lot.trim(),desc:a.desc.trim(),why:a.why.trim(),at:new Date().toISOString()};
 var choices=requestSteps(),chosen=choices.find(x=>x.sk===a.sk&&x.label===a.step.trim())||choices.find(x=>x.label===a.step.trim());
 if(chosen){row.p=chosen.p;row.s=chosen.s;row.pk=chosen.pk;row.sk=chosen.sk;}
 if(type==='스텝 설명 부탁'&&chosen){
  const step=pdata(chosen.p).steps.find(s=>s.key===chosen.sk);
  row.who=MI_STEP_CARD.names(step.r[5])[0]||'—';
  row.ownerKey=step.owners?.find(o=>o.name===row.who)?.account||'';
  if(row.who!=='—')row.eta='접수 대기';
 }
 if(type==='질문'){row.who=a.mentor.trim();row.stage=1;row.eta='선배 답변 대기';}
 var done=function(r){if(type==='질문')LS.set('questionMentor.'+(PLAIN?'plain':'demo'),r.who);S.extraReq.unshift(r);S.ask=null;S.askDue=null;closeModal();render(true);};
 if(MI_STORE.s.mode!=='online'){if(type==='질문')row.questionMode=PLAIN?'plain':'demo';row.id='R-L'+(type==='질문'?crypto.randomUUID():String(Date.now()).slice(-4));done(row);var L=LS.get('req',[]);L.unshift(row);LS.set('req',L);toast(row.id+' 접수(이 브라우저에만) · 저장소에 연결되면 서버 페이지가 됩니다');return;}
 toast('요청 페이지를 만드는 중…');
 requestStore.create(row).then(function(r){done(r);toast(r.id+' 접수 · 진행은 내 요청에서 보여요');}).catch(function(e){toast('요청을 저장하지 못했어요 · '+e.message);});
}
function fbSend(){
 var t=host.querySelector('#mi-fbt'),k=host.querySelector('[data-fbk][aria-pressed="true"]'),txt=t?t.value.trim():'';
 if(!txt){if(t)t.focus();toast('한 줄만 적어 주세요');return;}
 if(MI_STORE.s.mode!=='online'){toast('저장소에 연결되지 않아 보내지 못했어요 · 왼쪽 아래 상태를 눌러 확인해 보세요');return;}
 var kind=k?k.getAttribute('data-fbk'):'의견',E=MI_STORE.esc;
 MI_STORE.comment('<p>[MI 플랫폼 의견 · '+E(kind)+'] '+E(txt)+'</p><p>화면 '+E(S.view)+' · 렌즈 '+E(LENS[S.lens].n)+' · 창 '+innerWidth+'×'+innerHeight+' · 밀도 '+E(DN[S.density])+'</p>')
  .then(function(){closeModal();toast('의견을 페이지 댓글로 남겼어요');}).catch(function(e){toast('댓글을 못 남겼어요 · '+e.message);});
}
function dgHTML(){
 var L=S.dg||[];if(!L.length)return '<div class="t3" style="font-size:12px;padding:10px 0">아래 단추를 위에서부터 차례로 눌러 보세요. 결과는 복사해서 보내 주면 됩니다.</div>';
 return '<div style="display:flex;flex-direction:column;gap:2px;margin:8px 0">'+L.map(function(r){return '<div class="row-f" style="gap:8px;align-items:flex-start;font-size:12.5px"><span style="color:var(--'+(r.ok?'green':'red')+'-t);font-weight:700;width:14px">'+(r.ok?'✓':'✕')+'</span><span style="min-width:150px">'+esc(r.l)+'</span><span class="t3" style="flex:1;word-break:break-all">'+esc(r.d)+'</span></div>';}).join('')+'</div>';
}
/* ══════════════ 엑셀 붙여넣기 가져오기 ══════════════ */
var DATA=null; /* 가져온 데이터 (제품·스텝) · 없으면 합성 데모 */
var IMP={step:1,rows:null,hdr:true,map:[],defProd:'',mode:'merge',saved:false,res:null,stat:null};
var IMP_SAMPLE='제품\t스텝(공정 시점)\tMI 포인트\t모듈\t단계\t담당\tLot 도착\tPRP\t비고\nDEMO-X\tTSV 식각 후\t광학 DF\tTSV\t안정\t담당A\t\tv3\t\nDEMO-X\tTSV 식각 후\t깊이 계측\tTSV\tPRP 연동\t담당B\t\tv2\t\nDEMO-X\t박막화 후\t두께·TTV\t박막화\t검증\t담당B\t12/20\tv1\t감도 재확인\nDEMO-X\t범프 형성 후\t범프 3D 높이\t범프\t레시피 작성\t담당C\t12/24\t\t\nDEMO-X\t리플로우 후\tX-ray 브리지\t범프\t샘플 대기\t담당A\t1/05\t\t샘플 미도착\nDEMO-Y\t본딩 후\tSAT 보이드\t본딩\t계획\t담당C\t1/12\t\t설비 다운\nDEMO-Y\t본딩 후\t오버레이\t본딩\t레시피 작성\t담당B\t1/12\t\t';
function impOpen(){if(!canEditProduct())return;IMP.source=PLAIN&&LS.get('impSource','FAB')==='PKG'?'PKG':'FAB';IMP.step=1;IMP.rows=null;impRender();}
function impSample(){var t=host.querySelector('#mi-imp-ta');if(t){t.value=IMP_SAMPLE;impParse(IMP_SAMPLE);}}
function impParse(text){
 var p=MI_IMPORT.parse(text);
 if(!p.rows.length||p.w<2){toast('붙여넣은 표를 못 읽었어요 · 엑셀에서 셀 범위를 복사해 다시 붙여넣어 주세요');return;}
 var sv=MI_IMPORT.mapGet(IMP.source);IMP.rows=p.rows;IMP.saved=false;IMP.defProd='';
 var h=MI_IMPORT.looksHeader(p.rows);
 if(sv&&sv.hdr!=null){var g0=MI_IMPORT.guess(p.rows,sv.hdr,sv,IMP.source);if(g0.fromSaved){IMP.hdr=sv.hdr;IMP.map=g0.map;IMP.saved=true;IMP.defProd=g0.defProd;IMP.step=2;impRender();return;}}
 IMP.hdr=h;var g=MI_IMPORT.guess(p.rows,h,null,IMP.source);IMP.map=g.map;IMP.step=2;impRender();
}
function impRegess(){var g=MI_IMPORT.guess(IMP.rows,IMP.hdr,null,IMP.source);IMP.map=g.map;IMP.saved=false;impRender(true);}
function impCurData(){return DATA||{v:1,seq:0,mods:[],prods:[]};}
function impRender(keep){
 var cnt=D.real?'제품 '+D.products.length+' · 스텝 '+MI_IMPORT.count(impCurData()):'';
 if(IMP.step===1){
  openModal(mh('엑셀에서 가져오기','제품·스텝 표를 엑셀에서 복사해 붙여 넣으세요 · 정해진 양식 없음',tile('case'))+
   '<div class="m-b">'+(PLAIN?'<div class="row-f" style="margin-bottom:8px">제품 출처 <div class="seg" role="group" aria-label="제품 출처">'+['FAB','PKG'].map(function(source){return '<button'+A('impsource:'+source)+' aria-pressed="'+(IMP.source===source)+'">'+source+'</button>';}).join('')+'</div></div>':'')+'<textarea id="mi-imp-ta" class="in" autofocus spellcheck="false" placeholder="엑셀에서 범위를 선택해 Ctrl+C → 여기에 Ctrl+V\x26#10;\x26#10;머리글(제품·스텝·MI 포인트·모듈·단계·담당·Lot 도착일…)이 있으면 열을 알아서 맞춰요. 열 순서·이름이 달라도 되고, 다음 화면에서 고칠 수 있어요." style="height:210px;padding:10px 12px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;resize:vertical;white-space:pre"></textarea>'+
   '<div class="t3" style="font-size:11.5px;margin-top8px;margin-top:8px;line-height:1.6">이 브라우저 안에서만 읽고, 확인한 뒤 <b>가져오기</b>를 눌러야 저장돼요. 같은 제품·상세·스텝 코드를 다시 붙여넣으면 겹치지 않고 갱신돼요.</div></div>'+
   '<div class="m-f">'+(cnt?'<button class="btn"'+A('ownermap')+'>담당 계정 맞추기</button><span class="t3" style="font-size:11.5px">지금 가져온 데이터 · '+esc(cnt)+'</span><button class="btn ghost"'+A('impclear')+'>'+(PLAIN?'모두 지우기':'지우고 합성 데모로')+'</button>':(PLAIN?'':'<button class="btn ghost"'+A('impsample')+'>예시로 해 보기</button>'))+'<span class="sp"></span><button class="btn pri"'+A('impnext')+'>다음 · 열 확인</button></div>',function(m){m.style.width='min(720px,94%)';});
  return;
 }
 var rows=IMP.rows,w=rows[0].length,from=IMP.hdr?1:0,nrow=rows.length-from;
 var hasProd=IMP.map.indexOf('prod')>=0;
 var th='';
 for(var c=0;c<w;c++){
  var smp=[];for(var r=from;r<rows.length&&smp.length<3;r++)if(rows[r][c]!=='')smp.push(rows[r][c]);
  var opts=MI_IMPORT.FIELDS.map(function(f){return '<option value="'+f[0]+'"'+(IMP.map[c]===f[0]?' selected':'')+'>'+esc(f[1])+'</option>';}).join('');
  th+='<tr><td style="width:28%;font-weight:600;white-space:nowrap;max-width:150px;overflow:hidden;text-overflow:ellipsis">'+esc(IMP.hdr?(rows[0][c]||'(열 '+(c+1)+')'):'열 '+(c+1))+'</td><td class="t3 ell" style="max-width:260px;font-size:11.5px">'+esc(smp.join(' · '))+'</td><td style="width:200px"><select class="in" data-col="'+c+'"'+(IMP.map[c]==='skip'?' style="opacity:.55"':'')+'>'+opts+'</select></td></tr>';
 }
 openModal(mh('열 확인',(PLAIN?IMP.source+' · ':'')+'붙여넣은 '+w+'열 · '+nrow+'줄 · 오른쪽 칸에서 고칠 수 있어요',tile('case'))+
  '<div class="m-b" style="padding-top:2px"><div class="row-f" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;align-items:center">'+
  '<button class="chip"'+A('imphdr')+' aria-pressed="'+IMP.hdr+'">첫 줄은 머리글</button>'+
  (IMP.saved?'<span class="chip c-green">저장된 열 짝 맞춤 적용</span>':'')+
  '<span class="sp"></span><div class="seg" role="group" aria-label="같은 스텝이 이미 있을 때"><button'+A('impmode:merge')+' aria-pressed="'+(IMP.mode==='merge')+'" title="같은 코드는 갱신, 없는 건 추가, 이번에 없는 건 그대로 둠">합치기</button><button'+A('impmode:replace')+' aria-pressed="'+(IMP.mode==='replace')+'" title="붙여넣은 제품은 이번 표에 없는 스텝을 지움">교체</button></div></div>'+
  (hasProd?'':'<div class="row-f" style="gap:8px;margin-bottom:8px;align-items:center"><span style="font-size:12.5px;font-weight:600">제품 이름</span><input id="mi-imp-dp" class="in" style="max-width:220px" placeholder="제품 열이 없어서 직접 입력" value="'+esc(IMP.defProd)+'"><span class="t3" style="font-size:11.5px">표 전체가 한 제품일 때</span></div>')+
  '<div style="max-height:190px;overflow:auto;border:1px solid var(--sep);border-radius:10px"><table class="tbl" style="--tdp:4px 10px"><tbody>'+th+'</tbody></table></div>'+
  '<div id="mi-imp-pv" style="margin-top:12px"></div></div>'+
  '<div class="m-f"><button class="btn ghost"'+A('impback')+'>← 다시 붙여넣기</button><span class="sp"></span><button class="btn pri" id="mi-imp-go"'+A('impgo')+'>가져오기</button></div>',function(m){m.style.width='min(860px,95%)';});
 impPreview();
}
function impPreview(){
 var box=host.querySelector('#mi-imp-pv');if(!box)return;
 var dp=host.querySelector('#mi-imp-dp');if(dp)IMP.defProd=dp.value.trim();
 var b=MI_IMPORT.build(IMP.rows,IMP.hdr,IMP.map,{defProd:IMP.defProd,source:IMP.source});IMP.res=b;
 var m=MI_IMPORT.merge(impCurData(),b.items,IMP.mode);IMP.stat=m.stat;
 var dupMap={},dups=[];IMP.map.forEach(function(f){if(f!=='skip'&&f!=='ppid'){if(dupMap[f]&&dups.indexOf(f)<0)dups.push(f);dupMap[f]=1;}});
 var st=m.stat,pn={};b.items.forEach(function(x){pn[x.p]=1;});
 var h='<div class="row-f" style="flex-wrap:wrap;gap:5px;align-items:center;margin-bottom:8px">'+chip('제품 '+Object.keys(pn).length+(st.prods?' (새 '+st.prods+')':''),'c-blue')+chip('스텝 '+b.items.length,'c-blue')+
  (st.added?chip('새로 '+st.added,'c-green'):'')+(st.changed?chip('바뀜 '+st.changed,'c-orange'):'')+(st.same?chip('그대로 '+st.same,'c-gray'):'')+(st.removed?chip('지움 '+st.removed,'c-red'):'')+
  (b.warn.length?'<span class="chip c-orange" title="'+esc(b.warn.slice(0,12).join('\n'))+'">건너뜀 '+b.warn.length+'줄</span>':'')+
  (dups.length?'<span class="chip c-red">같은 항목을 두 열에 고름: '+dups.map(function(f){return esc(MI_IMPORT.LABEL[f]);}).join(', ')+' (왼쪽 열만 씀)</span>':'')+'</div>';
 if(!b.items.length)h+='<div class="t3" style="font-size:12.5px;padding:10px 0">가져올 줄이 없어요 · 제품 열(또는 위의 제품 이름)과 STEP 또는 STEP DESC 열을 골라 주세요'+(b.warn.length?'<br>'+esc(b.warn.slice(0,3).join(' / ')):'')+'</div>';
 else{
  h+='<div style="overflow:auto;max-height:200px;border:1px solid var(--sep);border-radius:10px"><table class="tbl" style="--tdp:3px 8px;font-size:12px"><thead><tr><th>제품</th><th>상세</th><th>PLAN</th><th>STEP</th><th>STEP DESC</th><th>EQP TYPE</th><th>PPID</th><th>한도견본</th><th>MI 포인트</th><th>모듈</th><th>단계</th><th>담당</th><th>Lot</th><th>PRP</th><th></th></tr></thead><tbody>'+
   b.items.slice(0,40).map(function(x){return '<tr><td>'+esc(x.p)+'</td><td>'+esc(x.detail)+'</td><td>'+esc(x.detailPlan)+'</td><td class="num">'+esc(x.code)+'</td><td>'+esc(x.name)+'</td><td>'+esc(x.eqp)+'</td><td>'+esc(x.ppid.join(', '))+'</td><td>'+esc([x.detailLink,x.link].filter(Boolean).join(' · '))+'</td><td>'+esc(x.m)+'</td><td>'+esc(x.mod)+'</td><td>'+stg(x.stage)+' <span class="t3">'+esc(D.STAGES[x.stage])+'</span></td><td>'+esc(x.who)+'</td><td class="num t2">'+esc(x.lotLabel||'—')+'</td><td>'+esc(x.ver)+'</td><td>'+(x.warn.length?'<span class="chip c-orange" title="'+esc(x.warn.join(' · '))+'">확인</span>':x.st?chip(x.st==='red'?'위험':'주의',x.st==='red'?'c-red':'c-orange'):'')+'</td></tr>';}).join('')+
   '</tbody></table></div>'+(b.items.length>40?'<div class="t3" style="font-size:11.5px;margin-top:4px">앞 40줄만 보여요 · 나머지 '+(b.items.length-40)+'줄도 같은 규칙으로 가져와요</div>':'');
 }
 var fields=MI_STEP_CARD.fields(impCurData().prods.flatMap(p=>p.steps),b.items.map(x=>x.who),esc);
 box.innerHTML=h+(fields?'<details><summary>담당 계정 맞추기</summary>'+fields+'</details>':'');
 var g=host.querySelector('#mi-imp-go');if(g)g.disabled=!b.items.length;
}
async function impGo(){
 var button=host.querySelector('#mi-imp-go');if(!button||button.disabled)return;
 button.disabled=true;
 var bindings;
 try{bindings=await MI_STEP_CARD.readFields(el.modal,MI_STORE);}
 catch(e){toast('담당 계정 확인 실패 · '+e.message);button.disabled=false;return;}
 if(!button.isConnected||!el.modal.classList.contains('on'))return;
 if(!IMP.res||!IMP.res.items.length)return;
 var m=MI_IMPORT.merge(impCurData(),IMP.res.items,IMP.mode,bindings);
 DATA=m.data;
 MI_IMPORT.apply(D,DATA);impAfterApply();
 MI_IMPORT.mapSet(IMP.rows,IMP.hdr,IMP.map,IMP.defProd,IMP.source);MI_STORE.queue('impmap');
 var st=m.stat,msg='가져왔어요 · 스텝 '+(st.added+st.changed+st.same)+'개 (새 '+st.added+' · 바뀜 '+st.changed+(st.removed?' · 지움 '+st.removed:'')+')';
 closeModal();S.view==='product'&&!prod(S.arg)?go('overview'):render(true);
 persistProduct();toast(msg);
}
function impAfterApply(){
 pointCache.clear();rateCache.clear();statusCache.clear();productViews.clear();detailGroups=new WeakMap();
 if(D.products.length){LENS.setup.start=LENS.pl.start='product/'+D.products[0].id;}
 S.stageAdj={};
}
function impClear(){
 if(!confirm('가져온 제품·스텝을 모두 지우고 '+(PLAIN?'빈 상태로':'합성 데모로')+' 돌아갈까요? (Confluence에 저장된 가져온 데이터도 지워져요)'))return;
 saveChain.then(function(){return MI_IMPORT.clear(MI_STORE);}).then(function(){localStorage.removeItem(draftKey());DATA=null;location.reload();}).catch(function(e){toast('지우지 못했어요 · '+e.message);});
}
el.modal.addEventListener('change',function(e){var t=e.target;if(t&&t.getAttribute&&t.getAttribute('data-col')!=null){IMP.map[+t.getAttribute('data-col')]=t.value;IMP.saved=false;impPreview();var tr=t.closest('select');if(tr)tr.style.opacity=t.value==='skip'?'.55':'';}});
el.modal.addEventListener('input',function(e){if(e.target&&e.target.id==='mi-imp-dp'){clearTimeout(impT);impT=setTimeout(impPreview,200);}});
var impT=0;
el.modal.addEventListener('paste',function(e){var t=e.target;if(t&&t.id==='mi-imp-ta')setTimeout(function(){if(t.value.trim())impParse(t.value);},0);});
/* ══════════════ 사내판: 실제 데이터 편집 (제품·스텝·요청) ══════════════ */
var PLAIN_VIEWS=['today','overview','notes','product','requests'];
function dataEnsure(){if(!DATA)DATA={v:1,seq:0,mods:[],prods:[]};return DATA;}
function dataKey(){DATA.seq++;return 'i'+DATA.seq.toString(36);}
var saveChain=Promise.resolve(),productRevision=0,productError='',gridEdit=null,productReady=root.getAttribute('data-host')!=='confluence';
function canEditProduct(){
 if(MI_STORE.s.mode==='online'&&MI_STORE.s.canUpdate===false){toast('이 페이지 편집 권한이 없어 제품·스텝은 읽기만 돼요');return false;}
 if(productReady)return true;toast(productError||'제품 데이터를 불러오는 중이에요');return false;}
function productMessage(message){
 var changed=productError!==message;productError=message;
 if(changed&&S.view==='product'&&!gridEdit)render(true);
 var m=host.querySelector('.mode');if(m)m.innerHTML=modeHTML();
 if(message)toast(message);
}
function draftKey(){return 'mi4.productDraft.'+(MI_STORE.s.pid||MI_STORE.pageId())+'.'+encodeURIComponent(MI_STORE.s.user||MI_CACHE.hostUser());}
function persistProduct(){
 var snapshot=JSON.parse(JSON.stringify(DATA)),revision=++productRevision;
 var online=MI_STORE.s.mode==='online',key=draftKey();
 try{
  if(online||(hostedCache&&MI_CACHE.owner()))localStorage.setItem(key,JSON.stringify({draft:snapshot,base:MI_IMPORT.draftBase()}));
  else MI_IMPORT.localEdit(snapshot);
 }catch(e){productMessage('기기 저장 실패 · '+e.message);}
 saveChain=saveChain.then(async function(){
  if(revision!==productRevision)return;
  snapshot=JSON.parse(JSON.stringify(DATA));
  var saved=await MI_IMPORT.save(MI_STORE,snapshot);
  if(saved&&typeof saved==='object'){
   DATA=revision===productRevision?saved:MI_STEP_PAGES.merge(snapshot,DATA,saved);
   snapshot=saved;MI_IMPORT.apply(D,DATA);impAfterApply();
  }
  if(revision!==productRevision)return;
  if(online){MI_IMPORT.localSet(snapshot);localStorage.removeItem(key);}
  productMessage('');
 }).catch(function(e){productMessage('제품 저장 실패 · '+e.message);});
}
function dataPersist(){MI_IMPORT.apply(D,DATA);impAfterApply();persistProduct();}
function pdata(pid){return dataEnsure().prods.find(function(p){return MI_IMPORT.routeId(p)===pid;});}
var stepCards=MI_STEP_CARD.mount({products:()=>impCurData().prods,lookup:key=>D.byUid?.[key]&&pdata(D.byUid[key].p),
 modal:el.modal,canEditProduct,meOf,dataPersist,closeModal,render,mh,A,esc,openModal,openSheet,toast,seVal,requestSteps,
 request(target,s){
  closeSheet();S.ask={step:target.label,sk:s.key,lot:'',why:'',desc:s.r[0]+' '+s.r[1]+' 스텝의 검사 목적과 방법을 설명해 주세요.'};
  S.askType='스텝 설명 부탁';S.askDue=null;askModal(2,true);
 }});
function prodRemove(pid){dataEnsure().prods=DATA.prods.filter(function(p){return MI_IMPORT.routeId(p)!==pid;});dataPersist();}
function fld(label,html){return '<dt>'+esc(label)+'</dt><dd>'+html+'</dd>';}
function seVal(id){var e=host.querySelector('#'+id);return e?e.value.trim():'';}
function prodEditModal(pid){
 if(!canEditProduct())return;
 var p=pdata(pid);if(!p)return;
 openModal(mh('제품 정보',esc(productLabel(pid)),tile('set'))+'<div class="m-b"><dl class="fl">'+fld('종류','<input class="in" id="pe-type" value="'+esc(p.type||'')+'" autofocus>')+fld('TD','<input class="in" id="pe-td" list="mi-names-TD" value="'+esc(p.td||'')+'">')+fld('제품 PL','<input class="in" id="pe-pl" value="'+esc(p.pl||'')+'">')+fld('계획 준비율 %','<input class="in" id="pe-plan" type="number" min="0" max="100" value="'+(p.plan==null?'':p.plan)+'" style="max-width:120px" placeholder="비우면 계획 없음">')+'</dl></div>'+
  '<div class="m-f"><button class="btn ghost" style="color:var(--red-t)"'+A('proddel:'+pid)+'>제품 삭제</button><span class="sp"></span><button class="btn"'+A('closemodal')+'>취소</button><button class="btn pri"'+A('prodsave:'+pid)+'>저장</button></div>');
 el.modal.style.width='min(480px,94%)';
}
function productPlain(pid){
 var p=prod(pid);
 if(!p)return hd('제품을 찾지 못했어요','왼쪽에서 제품을 골라 주세요');
 var st=pstat(pid),r=rate(pid),all=pts(pid),me=meOf()[0];
 var cnt=[0,0,0,0,0,0];all.forEach(function(x){cnt[x.stage]++;});
 var h=hd(esc(p.name||pid)+' '+productBadge(p)+' <span style="vertical-align:middle;margin-left:6px">'+stChip(st)+'</span>',[p.type,p.td&&p.td!=='—'?'TD '+p.td:'',p.pl&&p.pl!=='—'?'PL '+p.pl:'','MI 포인트 '+all.length+'개'].filter(function(x){return x&&x!=='—';}).map(esc).join(' · '),
  (productError?'<button class="btn"'+A('productretry')+'>저장 재시도</button>':'')+'<button class="btn"'+A('detailadd')+'>'+I('plus')+'상세 추가</button><button class="btn"'+A('imp')+'>'+I('upload')+'붙여넣어 갱신</button><button class="btn"'+A('prodedit:'+pid)+'>제품 정보</button><button class="btn"'+A('copylink:product/'+pid)+'>'+I('link')+'링크 복사</button>');
 var plan=p.imported&&pdata(pid)&&pdata(pid).plan!=null?pdata(pid).plan:null,gap=plan==null?null:r.pct-plan;
 var cols=['var(--text-4)','var(--gray)','var(--indigo)','var(--teal)','var(--blue)','var(--green)'];
 h+='<div class="grid g-21" style="margin-bottom:var(--gap)"><div class="card"><div class="h2">셋업률<span class="t3">· PRP 연동 이상 ÷ MI 포인트</span></div><div class="row-f" style="align-items:flex-end;gap:16px;margin:2px 0 8px"><span class="num" style="font-size:40px;font-weight:700;letter-spacing:-.03em;line-height:1">'+r.pct+'%</span><span class="t2" style="font-size:12.5px;padding-bottom:5px">'+r.n+' / '+r.t+(gap==null?' · 계획 미설정(제품 정보에서)':' · 계획 '+plan+'% '+(gap>=0?'+':'')+gap+'%p')+'</span></div>'+bar(r.pct,st,plan)+
  '<div class="t3" style="font-size:11.5px;margin-top:10px">셋업 6단계: 계획 → 샘플 대기 → 레시피 작성 → 검증 → PRP 연동 → 안정</div></div>'+
  '<div class="card"><div class="h2">단계 분포</div><div style="display:flex;height:12px;border-radius:6px;overflow:hidden;gap:2px;margin:6px 0 12px">'+cnt.map(function(c,i){return c?'<span title="'+D.STAGES[i]+' '+c+'" style="flex:'+c+';background:'+cols[i]+'"></span>':'';}).join('')+'</div>'+
  cnt.map(function(c,i){return '<div class="row-f" style="padding:4px 0;font-size:12.5px"><span class="dot" style="background:'+cols[i]+'"></span><span class="t2">'+i+' '+D.STAGES[i]+'</span><span class="sp"></span><b class="num">'+c+'</b></div>';}).join('')+'</div></div>';
 var F=[['all','전체'],['risk','위험·주의'],['mine','내 담당']];
 h+='<div class="card flush"><div class="h2 fh">공정 흐름<div class="acts"><div class="seg">'+F.map(function(f){return '<button'+A('prodf:'+f[0])+' aria-pressed="'+(S.prodF===f[0])+'">'+f[1]+'</button>';}).join('')+'</div></div></div>';
 var product=pdata(pid);
 product.details.forEach(function(detail){h+=detailTable(product,detail,me);});
 return h+'</div>';
}
var gridFields=[['code','STEP',0],['name','STEP DESC',1],['eqp','EQP TYPE'],['ppid','PPID'],['link','한도견본'],['stage','단계',4],['who','담당',5],['lot','Lot 도착일'],['ver','PRP',7],['st','상태',8],['note','메모',9],['m','MI 포인트',2],['mod','모듈',3]];
function gridValue(o,field){
 var f=gridFields.find(function(c){return c[0]===field;});
 var v=o.r&&f&&f.length===3?o.r[f[2]]:o[field];
 return field==='ppid'?(v||[]).join(', '):String(v==null||v==='—'?'':v);
}
function gridCell(o,field,label){
 var v=gridValue(o,field),body=esc(v),url=field==='link'&&MI_IMPORT.linkUrl(v);
 if(field==='stage')body=esc(D.STAGES[+v]);
 if(o.r&&field==='m'&&v)body=MI_NEWHIRE.term(v,v,false);
 if(o.r&&field==='lot'&&v)body=MI_NEWHIRE.term('Lot',v,false);
 if(field==='st')body={red:'위험',orange:'주의'}[v]||'정상';
 if(field==='ppid')body=MI_IMPORT.recipes(v).map(function(x){return '<span class="chip c-gray">'+MI_NEWHIRE.term('PPID',x,false)+'</span>';}).join(' ');
 var attr=' data-grid="'+esc(o.key)+'" data-field="'+field+'" aria-label="'+esc(label)+' 편집"';
 return (url?'<a class="chip c-blue" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">한도견본 ↗</a> '+MI_LANDING.external(url,A):'')+
  '<button class="grid-cell"'+attr+(field==='stage'&&o.r?MI_NEWHIRE.scope(o.r[2],o.key,o.r[7],o.r[1])+' data-nh-stage="'+(+v)+'"':'')+'>'+(field==='link'?(url?'수정':'+ 링크'):body||'—')+'</button>';
}
function gridRow(p,s,at,total){
 return '<tr data-step="'+esc(s.key)+'">'+gridFields.map(function(f){return '<td>'+gridCell(s,f[0],f[1])+'</td>';}).join('')+
  '<td><button title="단계 올리기"'+A('rowstage:'+s.key)+(s.r[4]>=5?' disabled':'')+'>단계 ↑</button><button title="행 위로"'+A('rowup:'+s.key)+(at<=0?' disabled':'')+'>↑</button><button title="행 아래로"'+A('rowdown:'+s.key)+(at>=total-1?' disabled':'')+'>↓</button>'+
  '<select aria-label="다른 상세로 이동" data-move="'+esc(s.key)+'"><option value="">상세 이동</option>'+p.details.filter(function(d){return d.key!==s.detail;}).map(function(d){return '<option value="'+esc(d.key)+'">'+esc(d.name)+'</option>';}).join('')+'</select>'+
  '<button title="스텝 카드 열기"'+A('stepcard:'+s.key)+'>카드</button><button title="스텝 이슈 보기"'+A('go:mod-issues/'+s.key)+'>이슈</button><button title="스텝 활동 이력"'+A('go:mod-history/'+s.key)+'>이력</button><button title="행 삭제"'+A('rowdel:'+s.key)+'>삭제</button></td></tr>';
}
function visibleStep(s,me){return S.prodF==='all'||(S.prodF==='risk'?s.r[8]:MI_STEP_CARD.matches(s.r[5],s.owners,MI_STORE.s.user,me));}
var rowHeight=32,windowRows=14;
var detailGroups=new WeakMap();
function groupedRows(p){
 if(!detailGroups.has(p)){
  var groups=new Map();
  p.steps.forEach(function(s){if(!groups.has(s.detail))groups.set(s.detail,[]);groups.get(s.detail).push(s);});
  detailGroups.set(p,groups);
 }
 return detailGroups.get(p);
}
var gridObserver=new IntersectionObserver(function(entries){
 entries.forEach(function(entry){var box=entry.target;if(entry.isIntersecting&&box.isConnected){
  scrollWindow(box);gridObserver.unobserve(box);
 }});
},{root:el.content,rootMargin:'96px'});
function detailTable(p,d,me){
 var rows=groupedRows(p).get(d.key)||[];
 var virtual=rows.length>0&&p.steps.length>32;
 return '<section class="detail-grid"><div class="mod-h">'+gridCell(d,'name','상세 이름')+'<span class="t3">PLAN</span>'+gridCell(d,'plan','상세 PLAN')+gridCell(d,'link','상세 한도견본')+
  '<span class="sp"></span><button class="btn sm ghost"'+A('detaildel:'+d.key)+'>상세 삭제</button></div><div class="grid-scroll"'+(virtual?' data-window="'+esc(d.key)+'"':'')+'><table class="tbl"><thead><tr>'+
  gridFields.map(function(f){return '<th>'+(['code','name','eqp','ppid','link','m','lot','ver'].includes(f[0])?MI_NEWHIRE.term(f[0]==='lot'?'Lot':f[1],f[1]):f[1])+'</th>';}).join('')+'<th>행 관리</th></tr></thead><tbody>'+(virtual?'':rows.map(function(s,i){return visibleStep(s,me)?gridRow(p,s,i,rows.length):'';}).join(''))+
  '</tbody><tfoot><tr><td colspan="'+(gridFields.length+1)+'"><button class="btn sm ghost"'+A('rowadd:'+d.key)+'>＋ 행 추가</button></td></tr></tfoot></table></div></section>';
}
function initVirtualGrids(view){
 var p=pdata(S.arg),me=meOf()[0];
 view.querySelectorAll('[data-window]').forEach(function(box){
  var all=groupedRows(p).get(box.dataset.window);
  box.model={p:p,total:all.length,rows:all.map((s,i)=>({s:s,at:i})).filter(x=>visibleStep(x.s,me)),start:-1};
  box.querySelector('tbody').innerHTML=gridSpacer(box.model.rows.length);
 });
}
function gridSpacer(count){
 return '<tr aria-hidden="true"><td colspan="'+(gridFields.length+1)+'" style="padding:0;border:0;height:'+(count*rowHeight)+'px"></td></tr>';
}
function drawWindow(box,start){
 var model=box.model,rows=model.rows,body=box.querySelector('tbody');
 start=Math.min(Math.max(0,rows.length-windowRows),Math.max(0,start));
 var pinned=gridEdit&&box.contains(gridEdit.input)?gridEdit.key:null;
 if(start===model.start&&model.pinned===pinned)return;
 model.start=start;model.pinned=pinned;
 var indices=Array.from({length:Math.min(windowRows,rows.length)},(_,i)=>start+i);
 var pin=pinned?rows.findIndex(x=>x.s.key===pinned):-1;
 if(pin>=0&&!indices.includes(pin))indices.splice(pin<start?0:indices.length,0,pin);
 // 기존 편집 행은 DOM에서 떼지 않는다. 한글 조합과 선택 영역을 브라우저가 유지한다.
 var cursor=body.firstElementChild,at=0;
 function place(id,html){
  while(cursor&&cursor.dataset.slot!==id&&!wanted.has(cursor.dataset.slot)){
   var old=cursor;cursor=cursor.nextElementSibling;old.remove();
  }
  if(cursor&&cursor.dataset.slot===id){cursor=cursor.nextElementSibling;return;}
  if(cursor)cursor.insertAdjacentHTML('beforebegin',html());else body.insertAdjacentHTML('beforeend',html());
  (cursor?cursor.previousElementSibling:body.lastElementChild).dataset.slot=id;
 }
 var wanted=new Set(indices.map(i=>String(i)));
 function gap(end){if(end>at)place('gap-'+at+'-'+end,()=>gridSpacer(end-at));}
 indices.forEach(function(i){gap(i);place(String(i),()=>gridRow(model.p,rows[i].s,rows[i].at,model.total));at=i+1;});
 gap(rows.length);
 while(cursor){var old=cursor;cursor=cursor.nextElementSibling;old.remove();}
}
function scrollWindow(box){drawWindow(box,Math.floor(box.scrollTop/rowHeight)-1);}
el.content.addEventListener('scroll',function(e){
 var box=e.target;if(box.model)scrollWindow(box);
},true);
function gridButton(key,field){
 var selector='[data-grid="'+CSS.escape(key)+'"][data-field="'+field+'"]',button=el.content.querySelector(selector);
 if(!button){
  for(var box of el.content.querySelectorAll('[data-window]')){
   var i=box.model.rows.findIndex(x=>x.s.key===key);
   if(i<0)continue;
   box.scrollTop=i*rowHeight;drawWindow(box,i-1);
   return box.querySelector(selector);
  }
 }
 return button;
}
function openGridRow(key){
 var p=dataEnsure().prods.find(function(p){return p.steps.some(function(s){return s.key===key;});});
 if(!p){toast('연결된 스텝을 찾지 못했어요');return;}
 S.view='product';S.arg=MI_IMPORT.routeId(p);S.prodF='all';history.replaceState(null,'','#/product/'+encodeURIComponent(S.arg));render(true);
 beginGrid(gridButton(key,'code'));
}
function beginGrid(button,draft){
 if(!button||!canEditProduct())return;
 var p=pdata(S.arg),key=button.dataset.grid,field=button.dataset.field;
 var o=draft||p.steps.find(function(s){return s.key===key;})||p.details.find(function(d){return d.key===key;});
 var choices=field==='stage'?D.STAGES.map(function(v,i){return [i,v];}):field==='st'?[['','정상'],['orange','주의'],['red','위험']]:null;
 var input=document.createElement(choices?'select':field==='ppid'?'textarea':'input');
 if(choices)choices.forEach(function(c){input.add(new Option(c[1],c[0]));});
 if(field==='who')input.setAttribute('list','mi-names-MI');
 if(field==='lot')input.type='date';
 if(field==='ppid'){input.rows=2;input.placeholder='쉼표 또는 줄바꿈';}
 input.className='grid-input';input.setAttribute('aria-label',button.getAttribute('aria-label'));input.value=gridValue(o,field);
 gridEdit={pid:MI_IMPORT.routeId(p),key:key,field:field,input:input,draft:draft,button:button};
 button.hidden=true;button.after(input);input.focus();if(input.select&&input.type!=='date')input.select();
}
function finishGrid(cancel){
 var e=gridEdit;if(!e)return true;
 var p=pdata(e.pid),field=e.field,v=e.input.value.trim(),o=e.draft||p&&p.steps.concat(p.details).find(function(x){return x.key===e.key;});
 if(!cancel){
  var error='';
  if(!o)error='다른 변경으로 이 행이 없어졌어요 · 입력을 복사한 뒤 Esc를 누르세요';
  else if(field==='link'&&v&&!MI_IMPORT.linkUrl(v))error='http 또는 https 문서 주소를 입력해 주세요';
  else if(field==='code'&&(!v||p.steps.some(function(x){return x!==o&&x.detail===o.detail&&x.r[0]===v;})))error='이 상세에서 쓸 고유한 STEP을 입력해 주세요';
  else if(!o.r&&field==='name'&&(!v||p.details.some(function(d){return d!==o&&d.name===v;})))error='고유한 상세 이름을 입력해 주세요';
  if(error){toast(error);e.input.focus();return false;}
  if(e.draft||gridValue(o,field)!==v){
   var f=gridFields.find(function(c){return c[0]===field;});
   if(o.r&&f&&f.length===3)o.r[f[2]]=field==='stage'?+v:v;
   else o[field]=field==='ppid'?MI_IMPORT.recipes(v):field==='link'?MI_IMPORT.linkUrl(v):v;
   if(field==='who'&&o.owners)MI_STEP_CARD.assign(o,new Map());
   if(e.draft)(o.r?p.steps:p.details).push(o);
   if(field==='mod'&&v&&!DATA.mods.includes(v))DATA.mods.push(v);
   dataPersist();
  }
 }
 gridEdit=null;e.input.remove();e.button.hidden=false;
 if(e.draft&&cancel){e.button.closest(o.r?'tr':'.detail-grid').remove();return true;}
 if(o&&!cancel){
  var oldLink=field==='link'&&e.button.previousElementSibling;
  if(oldLink&&oldLink.tagName==='A')oldLink.remove();
  e.button.outerHTML=gridCell(o,field,e.button.getAttribute('aria-label').replace(/ 편집$/,''));
 }
 return true;
}
function nextGridField(edit,dir){
 var p=pdata(edit.pid),me=meOf()[0],order=[],detailFields=['name','plan','link'],stepFields=gridFields.map(f=>f[0]);
 p.details.forEach(function(d){
  order.push({key:d.key,fields:detailFields});
  (groupedRows(p).get(d.key)||[]).forEach(s=>{if(visibleStep(s,me))order.push({key:s.key,fields:stepFields});});
 });
 var i=order.findIndex(o=>o.key===edit.key),row=order[i];
 if(!row)return null;
 var field=row.fields[row.fields.indexOf(edit.field)+dir];
 if(field)return {key:row.key,field:field};
 row=order[i+dir];
 return row&&{key:row.key,field:dir>0?row.fields[0]:row.fields[row.fields.length-1]};
}
function gridKey(event){
 if(event.isComposing||event.keyCode===229)return false;
 if(!['Enter','Tab','Escape'].includes(event.key)||event.key==='Enter'&&event.shiftKey&&gridEdit.field==='ppid')return false;
 event.preventDefault();
 var e=gridEdit,dir=event.shiftKey?-1:1,next=event.key==='Tab'&&!e.draft&&nextGridField(e,dir);
 if(!finishGrid(event.key==='Escape'))return true;
 if(e.draft&&event.key==='Tab')next=nextGridField(e,dir);
 render(true);
 var target=next?gridButton(next.key,next.field):gridButton(e.key,e.field);
 if(event.key==='Tab')beginGrid(target);else if(target)target.focus();
 return true;
}
function gridAction(action,key){
 if(!canEditProduct())return;
 var p=pdata(S.arg),d=p.details.find(function(x){return x.key===key;}),s=p.steps.find(function(x){return x.key===key;});
 if(action==='rowadd'||action==='detailadd'){
  if(action==='rowadd'&&S.prodF!=='all'){S.prodF='all';render(true);}
  var o=action==='rowadd'?{key:dataKey(),detail:key,r:['','','—','기타',0,'—',null,'—','',''],lot:''}:{key:dataKey(),name:'',plan:'',link:''};
  var holder=el.content.querySelector('[data-a="'+(d?'rowadd:'+key:'detailadd')+'"]');
  if(d){
   holder.closest('tr').insertAdjacentHTML('beforebegin',gridRow(p,o,0,1));
  }else{el.content.querySelector('.card.flush').insertAdjacentHTML('beforeend',detailTable(p,o,meOf()[0]));}
  beginGrid(gridButton(o.key,d?'code':'name'),o);return;
 }
 if(action==='detaildel'){
  if(!confirm(d.name+' 상세와 소속 스텝을 삭제할까요?'))return;
  p.details=p.details.filter(function(x){return x!==d;});p.steps=p.steps.filter(function(x){return x.detail!==key;});
 }else if(action==='rowstage'){
  s.r[4]=Math.min(5,s.r[4]+1);
 }else if(action==='rowdel'){
  var at=p.steps.indexOf(s);p.steps.splice(at,1);dataPersist();render(true);
  toast('스텝을 삭제했어요',function(){p.steps.splice(at,0,s);dataPersist();render(true);});return;
 }else{
  var rows=p.steps.filter(function(x){return x.detail===s.detail;}),other=rows[rows.indexOf(s)+(action==='rowup'?-1:1)];
  if(!other)return;
  var i=p.steps.indexOf(s),j=p.steps.indexOf(other);p.steps[i]=other;p.steps[j]=s;
 }
 dataPersist();render(true);
 if(action==='rowstage')MI_NEWHIRE.advanced(s.r[2],s.key,s.r[4]-1,'[data-a="'+CSS.escape('rowstage:'+s.key)+'"]');
}
el.content.addEventListener('change',function(e){
 var select=e.target;if(!select.dataset.move||!select.value)return;
 var p=pdata(S.arg),s=p.steps.find(function(x){return x.key===select.dataset.move;});
 if(p.steps.some(function(x){return x.detail===select.value&&x.r[0]===s.r[0];})){toast('대상 상세에 같은 STEP이 있어요');select.value='';return;}
 s.detail=select.value;dataPersist();render(true);
});
host.addEventListener('click',function(event){
 if(gridEdit&&event.target===gridEdit.input)return;
 var wasEditing=!!gridEdit;
 if(gridEdit&&!finishGrid(false)){event.preventDefault();event.stopImmediatePropagation();return;}
 var button=event.target.closest('[data-grid]');
 if(button)beginGrid(button);
 else if(wasEditing&&!event.target.closest('select,[data-a]'))render(true);
},true);
function overviewPlain(){
 var allP=0,badP=0,okP=0;D.products.forEach(function(p){pts(p.id).forEach(function(x){allP++;if(x.st)badP++;if(x.stage>=4)okP++;});});
 var h=hd('개요',D.NOW.date+' 기준 · 제품 '+D.products.length+'개 · MI 포인트 '+allP+'개','<button class="btn"'+A('imp')+'>'+I('upload')+'엑셀에서 가져오기</button>');
 h+='<div class="card" style="margin-bottom:var(--gap);padding:14px 18px"><div class="row-f" style="gap:24px;flex-wrap:wrap"><span><b class="num" style="font-size:24px">'+(allP?Math.round(okP*100/allP):0)+'%</b> <span class="t3">전체 셋업률 ('+okP+'/'+allP+')</span></span><span><b class="num" style="font-size:24px;color:var(--'+(badP?'orange':'green')+'-t)">'+badP+'</b> <span class="t3">위험·주의 스텝</span></span></div></div>';
 h+='<div class="card flush" style="margin-bottom:var(--gap)"><div class="h2 fh">제품 준비<span class="t3">· 위험이 있는 제품 먼저</span></div>';
 D.products.slice().sort(function(a,b){var o={red:0,orange:1,green:2};return o[pstat(a.id)]-o[pstat(b.id)];}).forEach(function(p){var st=pstat(p.id),r=rate(p.id),risk=pts(p.id).filter(function(x){return x.st;}).length;
  h+='<div class="rw"'+A('go:product/'+p.id)+'><span class="dot d-'+st+'"></span><div class="mn"><div class="tt"><b>'+esc(p.name||p.id)+'</b>'+productBadge(p)+'<span class="t3" style="margin-left:8px">'+esc(p.type==='—'?'':p.type)+'</span></div><div class="mt">다음 Lot '+(p.dday===99?'—':esc(p.d)+' (D-'+p.dday+')')+'</div></div><div style="width:200px;flex:none">'+bar(r.pct,st,null)+'</div><span class="num" style="width:90px;text-align:right">'+r.pct+'% · '+r.n+'/'+r.t+'</span>'+(risk?chip('위험·주의 '+risk,'c-orange'):'')+'</div>';});
 h+='</div>';
 var hm='<div class="card"><div class="h2">제품 × 공정 모듈<span class="t3">· 칸 숫자 = MI 포인트 수</span></div><div class="hm" style="grid-template-columns:110px repeat('+Math.max(1,D.MODS.length)+',1fr)"><span></span>'+D.MODS.map(function(m){return '<span class="hh">'+esc(m)+'</span>';}).join('');
 D.products.forEach(function(p){var ht=heat(p.id);hm+='<span class="hp">'+esc(productLabel(p.id))+'</span>';D.MODS.forEach(function(m){var c=ht[m]||{n:0,st:'none'};hm+='<span class="cell '+c.st+'"'+(c.st==='none'?'':A('go:product/'+p.id))+'>'+(c.n||'')+'</span>';});});
 return h+hm+'</div></div>';
}
function reqSheetPlain(it){
 var stg5=['접수','담당 배정','진행','회신','완료'];
 openSheet('<div class="sh-h">'+shTop('요청','item/'+it.id,'item/'+it.id)+'<div class="sh-t">'+esc(it.t)+'</div><div class="sh-m"><span class="mono">'+esc(it.id)+'</span> · '+esc(it.type||'')+' · '+esc(it.from||'')+' → '+esc(it.who&&it.who!=='—'?it.who:'배정 전')+' · 기한 '+esc(it.due||'')+'</div>'+
  '<div class="seg" style="margin:14px 0 4px;flex-wrap:wrap">'+stg5.map(function(s,i){return '<button'+A('reqstage:'+it.id+':'+i)+' aria-pressed="'+(it.stage===i)+'">'+s+'</button>';}).join('')+'</div></div>'+
  '<div class="sh-b"><dl class="fl" style="margin:12px 0 16px">'+fieldRow('스텝',it.p?'<button class="chip"'+A(it.sk?'gridrow:'+it.sk:'step:'+it.p+'/'+it.s)+'>'+esc(productLabel(it.p))+' '+esc(it.s||'')+'</button>':'—')+fieldRow('Lot',esc(it.lot||'—'))+fieldRow('설명',esc(it.desc||it.t).replace(/\n/g,'<br>'))+fieldRow('급한 이유',esc(it.why||'—'))+
  MI_WRITING.question(it,esc,A)+fieldRow('담당','<input class="in" id="rq-who" list="mi-names-MI" value="'+esc(it.who&&it.who!=='—'?it.who:'')+'" placeholder="담당자 이름" style="max-width:200px"> <button class="btn sm"'+A('reqwho:'+it.id)+'>저장</button>')+'</dl></div>'+
  '<div class="sh-f"><button class="btn"'+A('copylink:item/'+it.id)+'>'+I('link')+'링크 복사</button></div>');
}
async function reqUpdate(id,patch){
 var it=S.extraReq.filter(function(r){return r.id===id;})[0];if(!it)return;
 try{await updateRequest(it,patch);}
 catch(e){toast('요청을 저장하지 못했어요 · '+e.message);return;}
 if(S.sheet&&el.sheet.querySelector('[data-a="reqwho:'+CSS.escape(id)+'"]')){
  const input=el.sheet.querySelector('#rq-who'),draft=input.value,focused=input===document.activeElement;
  const start=input.selectionStart,end=input.selectionEnd;
  render(true);reqSheetPlain(it);
  const next=el.sheet.querySelector('#rq-who');
  if(!Object.hasOwn(patch,'who')||draft!==(patch.who==='—'?'':patch.who))next.value=draft;
  if(focused){next.focus();next.setSelectionRange(start,end);}
 }
}
function connModal(){
 var m=MI_STORE.s;
 openModal(mh('저장소 연결 확인','처음 한 번, 위에서부터 눌러 보세요',tile('req'))+'<div class="m-b"><dl class="fl"><dt>상태</dt><dd>'+chip(MI_LANDING.status(m,root.dataset.host==='confluence'),m.writeDenied?.prop||m.writeDenied?.page?'c-orange':m.mode==='online'?'c-green':'c-gray',true)+' <span class="t3" style="font-size:12px">'+esc(m.mode==='online'?(m.name||m.user)+' · 공간 '+m.space+' · 페이지 '+m.pid:(m.err||'아직 확인 전'))+'</span></dd></dl>'+audienceForm()+groupsForm()+dgHTML()+
  '<button class="btn sm"'+A('clearCopies')+'>이 PC의 사본 지우기</button>'+
  '<div class="row-f" style="flex-wrap:wrap;gap:6px;margin-top:6px"><button class="btn pri"'+A('dg:basic')+'>1 기본 연결</button><button class="btn"'+A('dg:prop')+'>2 속성 저장</button><button class="btn"'+A('dg:comment')+'>3 댓글 쓰기</button><button class="btn"'+A('dg:page')+'>4 하위 페이지</button></div>'+
  '<div class="t3" style="font-size:11.5px;margin-top:10px">3·4번은 댓글/페이지가 실제로 하나씩 생겨요 (지워도 됩니다). 이 페이지의 속성 mi.* 와 하위 페이지 외에는 건드리지 않아요.</div></div><div class="m-f"><button class="btn ghost"'+A('dgcopy')+'>결과 복사</button><button class="btn sm"'+A('adminCopy')+'>관리자에게 보낼 문장 복사</button><button class="btn"'+A('go:mod-data-admin')+'>저장 데이터</button>'+(m.mode==='online'?'<button class="btn"'+A('entitytools')+'>모듈 저장 전환</button>':'')+'<span class="sp"></span><button class="btn"'+A('closemodal')+'>닫기</button></div>');
}
function entityTools(){
 openModal(mh('모듈 저장 전환')+'<div class="m-b"><label>유형 <select class="in" data-entity-type>'+
  Object.entries({...MI_ENTITY.types,requests:'요청',products:'제품·스텝'}).map(([id,label])=>'<option value="'+id+'">'+esc(label)+'</option>').join('')+
  '</select></label><p>기존 값을 항목 페이지(제품·스텝은 제품마다 페이지 1개)에 복사하고 검증한 뒤 전환합니다. 중단되면 다시 눌러 이어갈 수 있습니다.</p>'+
  '<button class="btn pri" data-entity-op="run">전환 · 이어서</button> <button class="btn" data-entity-op="rollback">전환 전 원본 사용</button>'+
  '<p><label>항목 키 <input class="in" data-entity-key></label> <button class="btn" data-entity-op="restore">항목 직전 값 복원</button></p>'+
  '<p><button class="btn" data-entity-op="purge">보관 페이지 정리</button> <span class="t3">제품 페이지 전환 2주 뒤, 옛 스텝 항목·활동 이력 페이지를 휴지통으로 보냅니다.</span></p>'+
  '<output role="status" aria-live="polite"></output></div>',dialog=>{
   const select=dialog.querySelector("select"),status=dialog.querySelector("output");
   dialog.querySelectorAll('[data-entity-op]').forEach(button=>button.onclick=async()=>{
    const op=button.dataset.entityOp,key=dialog.querySelector('[data-entity-key]').value;
    if(op==='purge'){
     status.textContent='보관 페이지 확인 중…';
     try{
      const info=await MI_PRODUCT_PAGES.archived(MI_STORE);
      if(!info.count){status.textContent='정리할 보관 페이지가 없어요.';return;}
      if(info.waitDays>0){status.textContent='보관 페이지 '+info.count+'개 · '+info.waitDays+'일 뒤(전환 2주 후) 정리할 수 있어요.';return;}
      if(!confirm('보관 페이지 '+info.count+'개('+info.groups.map(g=>g.label+' '+g.pages.length).join(', ')+')를 휴지통으로 보낼까요? 공간 휴지통에서 되살릴 수 있어요.'))return;
      const n=await MI_PRODUCT_PAGES.purge(MI_STORE,(d,t)=>{status.textContent='휴지통으로 '+d+' / '+t;});
      status.textContent='보관 페이지 '+n+'개를 휴지통으로 보냈어요.';
     }catch(e){status.textContent=e.message;}
     return;
    }
    if(op==='rollback'&&!confirm(select.value==='products'?'제품·스텝의 지금 값을 앱 페이지 속성에 다시 써서 그 방식으로 고정합니다. 제품 페이지는 남습니다. 계속할까요?':'전환 당시의 기존 속성을 다시 사용합니다. 전환 후 변경은 항목 페이지에 보관됩니다. 계속할까요?'))return;
    if(op==='restore'&&(!key||!confirm('이 항목을 직전 값으로 복원할까요?')))return;
    const controls=dialog.querySelectorAll('input,select,[data-entity-op]');
    controls.forEach(el=>el.disabled=true);
    const migration=select.value==='products'?MI_IMPORT.migration(MI_STORE):select.value==='requests'?requestStore.migration:miModuleStore(select.value,{hosted:true,toast},MI_STORE).migration;
    status.textContent='저장소 확인 중…';
    try{
     if(op==='run'){
      const count=await migration.run((done,total)=>{status.textContent='값 검증 '+done+' / '+total;});
      status.textContent='전환 완료 · '+count+'건';
     }else if(op==='rollback'){await migration.rollback();status.textContent='기존 속성을 사용합니다.';}
     else {await migration.restore(key);status.textContent='직전 값을 복원했습니다.';}
     status.textContent+=' 열려 있는 업무 화면은 새로고침해 주세요.';
    }catch(e){status.textContent=e.message;}
    finally{controls.forEach(el=>el.disabled=false);}
   });
  });
}
function diagRun(step){
 if(!S.dg)S.dg=[];if(step==='basic')S.dg=[];
 MI_STORE.diagnose(step,function(l,ok,d){S.dg.push({l:l,ok:ok,d:d||''});}).then(function(){
  S.dgText=S.dg.map(function(r){return (r.ok?'OK  ':'FAIL')+' '+r.l+(r.d?' — '+r.d:'');}).join('\n')+'\n(UA '+navigator.userAgent.replace(/\s+/g,' ').slice(0,80)+' )';
  connModal();render(true);
 });
}

function askModal(step,prefilled){
 step=step||1;if(!prefilled)askRead();var types=[['결과 확인','검사 결과가 이상한지 봐 주세요','iss'],['측정 의뢰','이 웨이퍼를 재 주세요','set'],['셋업 요청','새 스텝에 검사를 걸어 주세요','layers'],['평가 의뢰','새 조건·설비를 비교해 주세요','evl'],['질문','지정한 선배에게 질문하기','msg']];
 var top=mh('문의하기','3단계면 끝나요',tile('req'))+'<div class="row-f" style="padding:0 18px 6px;gap:6px">'+['종류','내용','기한'].map(function(s,i){return chip((i+1)+' '+s,i+1===step?'c-blue':i+1<step?'c-green':'c-gray');}).join('')+'</div>';
 if(step===1)return openModal(top+'<div class="m-b"><div class="grid g-2" style="gap:10px">'+types.map(function(t){return '<button class="card click" style="text-align:left"'+A('askt:'+t[0])+'><div class="row-f"><span class="tile sm t-req">'+I(t[2])+'</span><b>'+t[0]+'</b></div><div class="t3'+(t[0]==='질문'?' landing-guide':'')+'" style="font-size:12px;margin-top:6px">'+t[1]+'</div></button>';}).join('')+'</div></div>');
 if(step===2)return openModal(top+'<div class="m-b"><dl class="fl"><dt>종류</dt><dd>'+chip(S.askType||'결과 확인','c-blue')+'</dd>'+(S.askType==='질문'?'<dt>받는 선배</dt><dd><input class="in" aria-label="받는 선배" id="mi-ask-mentor" value="'+esc(S.ask.mentor??LS.get('questionMentor.'+(PLAIN?'plain':'demo'),''))+'"></dd>':'')+'<dt>스텝</dt><dd><input class="in" id="mi-ask-step" list="request-steps"'+(S.askType==='질문'?'':' autofocus')+' placeholder="예: HBM4-A 3210 범프 높이" value="'+esc(S.ask.step)+'"><datalist id="request-steps">'+requestSteps().map(function(x){return '<option value="'+esc(x.label)+'">';}).join('')+'</datalist></dd><dt>Lot</dt><dd><input class="in" id="mi-ask-lot" placeholder="예: LOT-T016 W01~W05" value="'+esc(S.ask.lot)+'"></dd><dt>'+(S.askType==='공정 변경'?'변경 내용·적용일':'설명')+'</dt><dd><textarea class="ta" id="mi-ask-desc" style="min-height:80px" placeholder="무엇이 궁금한지 한두 줄로">'+esc(S.ask.desc)+'</textarea></dd><dt>필요한 것</dt><dd><div class="row-f" style="flex-wrap:wrap;gap:4px">'+(PLAIN?'관련 자료가 있으면 설명에 적어 주세요':chip('측정 맵 ✓','c-green')+chip('기준값 ✓','c-green')+chip('비교 Lot (선택)','c-gray'))+'</div></dd></dl></div><div class="m-f"><button class="btn ghost"'+A('askstep:1')+'>이전</button><span class="sp"></span><button class="btn pri"'+A('askstep:3')+'>다음</button></div>');
 openModal(top+'<div class="m-b"><dl class="fl"><dt>기한</dt><dd><div class="seg">'+['오늘','내일','이번 주'].map(function(d){return '<button'+A('askdue:'+d)+' aria-pressed="'+((S.askDue||'내일')===d)+'">'+d+'</button>';}).join('')+'</div></dd><dt>예상 착수</dt><dd><div style="padding:9px 12px;border-radius:9px;background:var(--fill);font-size:12.5px">'+(PLAIN?'담당 배정 후 확인할 수 있어요':'합성 예시 · 내일 오전 착수 예정')+'</div></dd><dt>급한 이유</dt><dd><input class="in" id="mi-ask-why" value="'+esc(S.ask.why)+'" placeholder="(선택) 바쁠 때 순서를 정하는 근거가 돼요"></dd></dl></div><div class="m-f"><button class="btn ghost"'+A('askstep:2')+'>이전</button><span class="sp"></span><button class="btn pri"'+A('asksend')+'>'+I('send')+'보내기</button></div>');
}
function evCloseModal(id){
 openModal(mh('결론 쓰고 종료 · '+id,'결론 한 줄과 "이어서 하려면"이 있어야 닫혀요',tile('evl'))+'<div class="m-b"><dl class="fl"><dt>결과</dt><dd><div class="seg" id="mi-evres"><button'+A('evres:채택')+' aria-pressed="false">채택</button><button'+A('evres:기각')+' aria-pressed="false">기각</button><button'+A('evres:보류')+' aria-pressed="true">보류</button><button'+A('evres:중단')+' aria-pressed="false">중단</button></div></dd><dt>결론</dt><dd><textarea class="ta" rows="2" id="mi-evc" autofocus placeholder="예: 측정 2차까지 A·B 반복성 차이 없음(±0.3µm)"></textarea>'+MI_WRITING.tpl('evaluation')+'</dd><dt>이어서</dt><dd><input class="in" id="mi-evn" placeholder="예: 샘플 3장 확보 시 측정 3차부터 재개"></dd></dl></div><div class="m-f"><span class="t3" style="font-size:11.5px" id="mi-evhint">결론을 쓰면 종료할 수 있어요</span><span class="sp"></span><button class="btn pri" id="mi-evok" disabled style="opacity:.5"'+A('evdone:'+id)+'>종료</button></div>',function(m){var c=m.querySelector('#mi-evc'),ok=m.querySelector('#mi-evok');c.addEventListener('input',function(){var on=c.value.trim().length>3;ok.disabled=!on;ok.style.opacity=on?1:.5;});});S.evPick='보류';}
function interviewModal(){
 openModal(mh('매뉴얼 인터뷰','AI가 질문 10개를 하나씩 해요 · 말하듯 짧게 답하면 SOP 초안이 돼요',tile('ai'))+'<div class="m-b"><dl class="fl"><dt>주제</dt><dd><input class="in" value="OVL-02 오버레이 레시피 셋업" autofocus></dd><dt>전문가</dt><dd><div class="row-f">'+av('최계측')+'최계측 <span class="t3">· 스킬 수준 3</span></div></dd></dl><div class="aib" style="margin-top:14px"><div class="ai-t">'+I('spark')+'질문 1 / 10</div><p style="font-size:13px;margin-top:6px">셋업을 시작하기 전에 꼭 챙겨야 하는 준비물과 확인할 것은 무엇인가요?</p><textarea class="ta" style="min-height:70px;margin-top:8px;background:var(--surface)" placeholder="예: 기준 웨이퍼, 마크 좌표 파일, 이전 PRP…"></textarea></div><div class="t3" style="font-size:11.5px;margin-top:10px">약 30분 · 끝나면 목적·범위·준비물·절차·판정 기준·자주 하는 실수 틀로 정리해요</div></div><div class="m-f"><span class="sp"></span><button class="btn pri"'+A('toast:인터뷰를 저장했어요 · 이어서 답하면 SOP 초안이 만들어져요')+'>다음 질문</button></div>');}
function shortcutsModal(){openModal(mh('키보드 단축키')+'<div class="m-b"><dl class="fl" style="grid-template-columns:96px 1fr">'+[['Ctrl K  또는  /','무엇이든 찾기 · 실행'],['Ctrl ⇧ K','딸깍 캡처'],['Alt ⇧ P','빠른 메모 · 오늘 일지에 한 줄 저장'],['N',PLAIN?'새로 만들기':'새로 만들기 (요청자 화면은 문의하기)'],['1~7','사이드바 메뉴 순서대로 이동 · 입력 중에는 무시'],['Ctrl ⇧ .','밀도 바꾸기 (촘촘 · 보통 · 여유)'],['Esc','시트·창 닫기'],['?','이 목록'],['일지','Enter 새 줄 · Tab / ⇧Tab 들여·내어쓰기 · Ctrl+. 글머리 · Ctrl+1 표시 · Ctrl+Enter 완료 · Alt+↑↓ 줄 옮기기 · Ctrl+⇧+Enter 할일로'],['구조','↑↓ 이동 · ←→ 접기·펼치기 · Enter 열기 · 끌어 놓아 값 바꾸기'],['이미지','← → 넘기기 · Esc 닫기']].filter(function(s){return PLAIN?!['구조','이미지'].includes(s[0]):s[0]!=='1~7';}).map(function(s){return '<dt><span class="kbd" style="height:auto;padding:3px 6px">'+s[0]+'</span></dt><dd style="padding-top:3px">'+s[1]+'</dd>';}).join('')+'</dl></div>');}

/* ══════════════ 팔레트 ══════════════ */
var palSel=0,palItems=[];
function palIndex(forSearch){var L=[];
 [['today','오늘','today'],['overview','개요','overview'],['notes','노트 · 오늘 일지','note'],['structure','구조','tree'],['cases','결함 사례','target'],['issues','이슈','iss'],['vendor','설비사','ven'],['evals','평가','evl'],['requests','요청','req'],['know','지식','know'],['learn','공부','learn'],['td','요청자 화면','user']].filter(function(v){return !PLAIN||PLAIN_ALLOWED.indexOf(v[0])>=0;}).forEach(function(v){L.push({g:'이동',t:v[1],s:'',ic:v[2],a:'go:'+v[0]});});
 D.products.forEach(function(p){L.push({g:'제품·스텝',t:productLabel(p.id),s:(p.type==='—'?'':p.type+' · ')+'셋업 '+rate(p.id).pct+'%',ic:'layers',a:'go:product/'+p.id});});
 D.products.forEach(function(pp){var pid=pp.id;pts(pid).forEach(function(x){L.push({g:'제품·스텝',t:productLabel(pid)+' '+x.code+' '+x.name,keywords:forSearch?MI_STEP_CARD.keywords(x):'',s:x.m+' · '+D.STAGES[x.stage]+' · '+x.who,ic:'layers',a:PLAIN?'gridrow:'+x.uid:'step:'+pid+'/'+x.code+'/his'});});});
 D.issues.forEach(function(i){L.push({g:'일',t:i.id+' '+i.t,s:i.p+' '+i.s+' · '+i.sev,ic:'iss',a:'item:'+i.id});});
 S.extraReq.concat(D.requests).forEach(function(i){L.push({g:'일',t:i.id+' '+i.t,s:[i.p,i.s,i.from,i.who,i.desc].filter(Boolean).join(' · '),ic:'req',a:'item:'+i.id});});
 D.vendors.forEach(function(i){L.push({g:'일',t:i.id+' '+i.t,s:i.v+' · '+i.tool,ic:'ven',a:'item:'+i.id});});
 D.evals.forEach(function(i){L.push({g:'일',t:i.id+' '+i.t,s:i.res,ic:'evl',a:'item:'+i.id});});
 D.know.concat(S.extraKnow).forEach(function(k){L.push({g:'지식',t:k.id+' '+k.t,s:k.ty,ic:'know',a:'kc:'+k.id});});
 D.cases.forEach(function(c){L.push({g:'결함 사례',t:c.id+' '+c.t,s:c.p+' '+c.s+' · '+c.doi+' '+doiN(c.doi)+' · '+c.cause[0],ic:'target',a:'case:'+c.id});});
 D.notes.forEach(function(n){L.push({g:'노트',t:n.t,s:n.sp,ic:'note',a:'go:notes/'+n.id});});
 Object.keys(LENS).forEach(function(id){L.push({g:'실행',t:'렌즈: '+LENS[id].n,s:'',ic:'lens',a:'lens:'+id});});
 [['딸깍 캡처','capture','know'],['새 이슈 기록','newissue','iss'],['문의하기','ask','req'],['공정 변경 알리기','change','chg'],['주간보고 초안','weekly','doc'],['시작 가이드','guide','spark'],['엑셀에서 제품·스텝 가져오기','imp','upload'],['라이트·다크 바꾸기','theme','moon'],['밀도: 촘촘','density:compact','rows'],['밀도: 보통','density:normal','rows'],['밀도: 여유','density:cozy','rows'],['화면 편집 (위젯)','wedit','widget'],['결함 사례 등록','csnew','target'],['새 노트','newnote','note'],['키보드 단축키','shortcuts','kbd'],['목업 처음 상태로 (내가 쓴 일지·배치 지우기)','demoreset','reset']].filter(function(x){return !PLAIN||['capture','ask','guide','imp','theme','density:compact','density:normal','density:cozy','wedit','shortcuts'].indexOf(x[1])>=0;}).forEach(function(x){L.push({g:'실행',t:x[0],s:'',ic:x[2],a:x[1]});});
 L.push({g:'실행',t:'내 화면 만들기',s:'화면 설정',ic:'widget',a:'ui:open'});
 L.push({g:'실행',t:'통합 검색',s:'Ctrl/Cmd F · 앱과 Confluence',ic:'search',a:'search'});
 return L.concat(modules.search());}
var searchSession;
function openSearch(){
 if(el.pal.classList.contains('on'))closePal();
 var previous=document.activeElement;
 el.pal.classList.add('on');el.mscrim.classList.add('on');
 searchSession=miSearch({panel:el.pal,store:MI_STORE,index:palIndex,extra:S.extraReq,notes:orderedNotes(),journal:S.jr,todos:S.todos,byUid:D.byUid,
  esc:esc,act:act,close:closePal,previous:previous,resolveRequest:requestStore.search,openRequest:function(row){
   var i=S.extraReq.findIndex(r=>r.id===row.id);
   if(i<0)S.extraReq.push(row);else S.extraReq[i]=row;
   openItem(row.id);
  }});
}
function openPal(){if(searchSession)closePal();el.pal.innerHTML='<div class="pi">'+I('search')+'<input id="mi-pq" placeholder="제품, 스텝 코드, 일 번호, 지식, 명령…" autocomplete="off"><span class="kbd">Esc</span></div><div class="pl"></div><div class="pf"><span>↑↓ 이동</span><span>Enter 열기</span><span>예: 3150, I-0409, 오버레이, 다크</span></div>';
 el.pal.classList.add('on');el.mscrim.classList.add('on');var q=el.pal.querySelector('#mi-pq');palSel=0;palList('');q.addEventListener('input',function(){palSel=0;palList(q.value);});
 q.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){palSel=Math.min(palItems.length-1,palSel+1);palList(q.value,1);e.preventDefault();}else if(e.key==='ArrowUp'){palSel=Math.max(0,palSel-1);palList(q.value,1);e.preventDefault();}else if(e.key==='Enter'&&palItems[palSel]){var a=palItems[palSel].a;closePal();act(a);}});q.focus();}
function palList(q,keep){var all=palIndex(),t=q.trim().toLowerCase();var res=t?all.filter(function(x){return (x.t+' '+x.s).toLowerCase().indexOf(t)>=0;}):all.filter(function(x){return x.g==='이동'||x.a==='capture'||x.a==='ask'||x.a==='step:HBM4-A/3150/his'||x.a==='weekly';});
 var groups={},order=[];res.forEach(function(x){if(!groups[x.g]){groups[x.g]=[];order.push(x.g);}if(groups[x.g].length<6)groups[x.g].push(x);});palItems=[];order.forEach(function(g){palItems=palItems.concat(groups[g]);});
 var i=0,h='';order.forEach(function(g){h+='<div class="pg">'+g+'</div>';groups[g].forEach(function(x){h+='<button class="po"'+A('pal:'+i)+' aria-selected="'+(i===palSel)+'"><span class="ic">'+I(x.ic)+'</span><span class="ell" style="flex:1">'+esc(x.t)+'</span><span class="t3 ell" style="font-size:12px;max-width:45%">'+esc(x.s)+'</span></button>';i++;});});
 el.pal.querySelector('.pl').innerHTML=h||'<div class="t3" style="padding:18px;text-align:center">"'+esc(q)+'"에 맞는 결과가 없어요</div>';var s=el.pal.querySelector('[aria-selected="true"]');if(s&&keep)s.scrollIntoView({block:'nearest'});}
function closePal(){
 var previous=searchSession?.previous;
 if(searchSession){searchSession.dispose();searchSession=null;}
 el.pal.classList.remove('on');if(!el.modal.classList.contains('on'))el.mscrim.classList.remove('on');
 if(previous?.isConnected)previous.focus({preventScroll:true});else if(inConf)root.focus({preventScroll:true});
}

/* ══════════════ 팝오버 · 토스트 · 풍선 ══════════════ */
function openPop(anchor,html){var r=anchor.getBoundingClientRect(),hr=host.getBoundingClientRect();el.pop.innerHTML=html;var left=r.left-hr.left,top=r.bottom-hr.top+6;if(left+300>hr.width)left=hr.width-306;el.pop.style.left=left+'px';el.pop.style.top=top+'px';el.pop.classList.add('on');}
function closePop(){el.pop.classList.remove('on');}
var tT;function toast(msg,undo){el.toast.innerHTML=I('check')+'<span>'+esc(msg)+'</span>'+(undo?'<button'+A('undo')+'>되돌리기</button>':'');S.undo=undo||null;el.toast.classList.add('on');clearTimeout(tT);tT=setTimeout(function(){el.toast.classList.remove('on');},undo?5200:3200);}
/* ══════════════ 동작 ══════════════ */
/* 앱 창 주소: Confluence 주소의 기존 쿼리(pageId 등)는 두고 mih=app만 더한다 */
function appUrl(hash){var u=new URL(location.href);u.searchParams.set('mih','app');['demo'].forEach(function(k){u.searchParams.delete(k);});u.hash=hash||'';return u.toString();}
function copyText(t){function fb(){var ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');}catch(e){}document.body.removeChild(ta);}
 try{if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t).catch(fb);else fb();}catch(e){fb();}}
function act(a,node){
 var i=a.indexOf(':'),k=i<0?a:a.slice(0,i),v=i<0?'':a.slice(i+1);
 if(k!=='lensmenu'&&k!=='newmenu'&&k!=='pass'&&k!=='sgmenu'&&k!=='sgadd'&&k!=='handoff')closePop();
 if(k==='mod'||k==='modsheet'){modules.dispatch(k,v,node);return;}
 if(k==='ui'){screenUI.action(v);return;}
 switch(k){
 case 'nh':MI_NEWHIRE.action(v,node);break;
 case 'go':closeModal();closePal();go(v);break;
 case 'step':var sp=v.split('/');closeModal();if(S.view!=='product'||S.arg!==sp[0]){S.view='product';S.arg=sp[0];history.replaceState(null,'','#/product/'+sp[0]);render();}openStep(sp[0],sp[1],sp[2]||'his');break;
 case 'steptab':S.stepTab=v;var sr=S.stepRef.split('/');openStepTabOnly(sr[0],sr[1]);break;
 case 'prpto':S.prpTo=+v;openStepTabOnly('HBM4-A','3150');break;
 case 'prponly':S.prpOnly=v==='1';openStepTabOnly('HBM4-A','3150');break;
 case 'prpverify':toast('v4 검증을 시작했어요 · DF-03 셋업 슬롯 09:30에 연결');break;
 case 'item':closeModal();if(/^K-/.test(v))openKnow(v);else if(/^DC-/.test(v))openCase(v);else if(/^T-/.test(v))openTodo(v);else openItem(v);break;
 case 'kc':closeModal();openKnow(v);break;
 case 'closesheet':closeSheet();break;
 case 'closemodal':closeModal();break;
 case 'theme':S.theme=S.theme==='dark'?'light':'dark';LS.set('theme',S.theme);render(true);break;
 case 'collapse':LS.set('sideClosed',root.classList.toggle('collapsed'));updateToolbar();requestListIfVisible();break;
 case 'appwin':var w=window.open(appUrl(location.hash),'mi-app','width=1440,height=900');if(!w)toast('팝업이 막혔어요 · 주소창 오른쪽에서 허용해 주세요');break;
 case 'popout':window.open(appUrl('#/'+v),'_blank','width=900,height=900');break;
 case 'palette':openPal();break;
 case 'search':openSearch();break;
 case 'pal':var it=palItems[+v];closePal();if(it)act(it.a);break;
 case 'lensmenu':openPop(node,Object.keys(LENS).map(function(l){var L=LENS[l];return '<button class="po"'+A('lens:'+l)+' aria-checked="'+(S.lens===l)+'"><span class="dot" style="background:'+L.c+';margin-top:5px"></span><div><b>'+L.n+'</b><span>'+(PLAIN?plainLens[l].description:L.d)+'</span></div><span class="chk">'+I('check')+'</span></button>';}).join('')+ '<div data-team-lenses></div><div class="t3" style="font-size:11px;padding:6px 10px 4px;border-top:1px solid var(--sep);margin-top:4px">렌즈는 보는 순서만 바꿔요. 권한은 그대로예요.</div>');screenUI.fillTeam(el.pop.querySelector('[data-team-lenses]'));break;
 case 'lens':manualLens=true;S.lens=v;LS.set('lens',v);closePop();go(lensStart());if(inConf)root.focus({preventScroll:true});toast('렌즈: '+LENS[v].n);break;
 case 'landingNew':history.pushState(null,'','#/mod-'+v);route();modules.dispatch('mod',v+':new',node);break;
 case 'landingCopy':copyText(v);toast('복사했어요');break;
 case 'clearCopies':MI_CACHE.clear().then(()=>toast('이 PC의 사본을 지웠어요'),e=>toast('사본 삭제 실패 · '+e.message));break;
 case 'adminCopy':copyText(MI_LANDING.request(MI_STORE.s));toast('권한 확인 문장을 복사했어요');break;
 case 'newmenu':openPop(node,MI_LANDING.newRow(A)+(PLAIN?[['ask','요청 (문의하기)','req'],['imp','엑셀에서 제품·스텝 가져오기','upload']]:[['ask','요청 (문의하기)','req'],['newissue','이슈 기록','iss'],['newven','설비사 건','ven'],['change','공정 변경 알리기','chg'],['capture','딸깍 캡처 (지식)','spark'],['csnew','결함 사례 등록','target'],['imp','엑셀에서 제품·스텝 가져오기','upload'],['newnote','노트 (Confluence 페이지)','note']]).map(function(x){return '<button class="po"'+A(x[0])+'><span class="t3" style="margin-top:1px">'+I(x[2]).replace('<svg','<svg style="width:16px;height:16px"')+'</span><div><b>'+x[1]+'</b></div></button>';}).join(''));break;
 case 'snooze':S.snooze[v]=1;render(true);toast(v+' 내일 09:00에 다시 보여요',function(){delete S.snooze[v];render(true);});break;
 case 'pass':openPop(node,['정광학','이검사','홍길동'].map(function(p){return '<button class="po"'+A('passto:'+v+':'+p)+'>'+av(p)+'<div><b>'+p+'</b><span>광학검사 · 이번 주 부하 '+(p==='정광학'?'82':p==='이검사'?'74':'65')+'%</span></div></button>';}).join(''));break;
 case 'passto':var pp=v.split(':');S.done[pp[0]]=1;closePop();render(true);toast(josa(pp[0],'을','를')+' '+pp[1]+'에게 넘겼어요',function(){delete S.done[pp[0]];render(true);});break;
 case 'copylink':var cu=new URL(location.href);['demo','mih'].forEach(function(k){cu.searchParams.delete(k);});cu.hash='#/'+(v.indexOf('/')>0?v:'item/'+v);copyText(cu.toString());toast('링크를 복사했어요 · 메신저에 붙이면 같은 화면이 열려요');break;
 case 'stall':S.stallOpen=!S.stallOpen;if(S.view!=='today')go('today');else render(true);break;
 case 'bump':if(PLAIN)break;var key=v;S.stageAdj[key]=(S.stageAdj[key]||0)+1;var bp=key.split('/'),bx=pt(bp[0],bp[1]);MI_HISTORY.stage(key,bx.stage-1,bx.stage);if(key==='HBM4-A/3150')S.done['S-0218']=bx.stage>=3?1:0;render(true);if(S.sheet&&S.stepRef===key)openStep(bp[0],bp[1],S.stepTab);
  if(S.sheet&&S.stepRef===key)MI_NEWHIRE.advanced(bx.m,bx.uid||bx.key,bx.stage-1,'.sh-f .btn');
  toast(bp[0]+' '+bp[1]+' → '+D.STAGES[bx.stage],function(){S.stageAdj[key]--;MI_HISTORY.stage(key,bx.stage,pt(bp[0],bp[1]).stage);if(key==='HBM4-A/3150')delete S.done['S-0218'];render(true);if(S.sheet&&S.stepRef===key)openStep(bp[0],bp[1],S.stepTab);});break;
 case 'reply':case 'nudge':modules.dispatch('mod','drafts:'+k+'/'+v);break;
 case 'esc':mailModal(v);break;
 case 'mlang':var ml=v.split(':');S.mailLang=ml[0];mailModal(ml[1]);break;
 case 'sent':closeModal();S.vWait[v]=0;if(v==='V-0116')S.done['V-0116']=1;render(true);toast(v+' 보냄으로 표시 · 다음 확인 12/14');break;
 case 'copyta':var ta=host.querySelector('#'+v);if(ta){copyText(ta.value);}toast('복사했어요');break;
 case 'chg':openModal(mh('공정 변경 확인 · C-0057','정공정 · 12/09 08:10 등록 · HBM4-A 2160 CMP 슬러리 A → B (LOT-T020부터)',tile('chg'))+'<div class="m-b"><div class="h2">영향받는 MI 포인트</div>'+[['2160','TSV CMP 후 · 광학 BF','김MI','PRP v4 · 표면 밝기 변화 가능'],['2170','TSV CMP 후 · 디싱 계측','최계측','측정값 기준선 변화 가능']].map(function(x){return '<div class="row-f" style="padding:8px 0;border-top:1px solid var(--sep);font-size:12.5px"><span class="mono t3">'+x[0]+'</span><span style="flex:1">'+x[1]+'</span>'+av(x[2])+'<span class="t3">'+x[3]+'</span></div>';}).join('')+'<div class="aib" style="margin-top:12px"><div class="ai-t">'+I('spark')+'비슷한 과거 사례</div><p style="font-size:12.5px;margin-top:4px">C-0052(3150 식각량 변경) 뒤 DF 오경보가 3.1배 늘었어요(I-0409). BF는 덜 민감하지만 첫 Lot은 리뷰로 확인을 권해요.</p></div></div><div class="m-f"><span class="t3" style="font-size:11.5px">결과는 스텝 이력에 남아요</span><span class="sp"></span><button class="btn"'+A('chgres:영향 없음')+'>영향 없음</button><button class="btn pri"'+A('chgres:첫 Lot 재검증')+'>첫 Lot 재검증</button></div>');break;
 case 'chgres':closeModal();S.done['C-0057']=1;S.resolved['C-0057']=1;render(true);toast('C-0057 확인: '+v+' · 정공정에게 알림');break;
 case 'digest':S.digest[v]=1;if(v==='d3'){openKnow('K-0158');}else{render(true);toast(v==='d1'?'공정 변경 C-0058로 등록했어요 · 김MI·최계측에게 확인 요청':'V-0115 이력에 메일을 붙였어요');}break;
 case 'knowreview':closeModal();S.knTy='검토 대기';go('know');break;
 case 'knty':S.knTy=v;render(true);break;
 case 'approve':S.knApproved=S.knApproved||{};D.know.concat(S.extraKnow).forEach(function(k){if(k.id===v){k.st='게시';k.ok='12/10';}});closeSheet();if(!D.know.concat(S.extraKnow).some(function(k){return k.st==='초안';}))S.done['K-REVIEW']=1;render(true);toast(v+' 게시했어요 · 연결된 스텝 카드에 보여요');break;
 case 'reconfirm':D.know.forEach(function(k){if(k.id===v){k.st='게시';k.ok='12/10';}});closeSheet();render(true);toast(v+' 확인일을 오늘로 갱신했어요');break;
 case 'helpful':D.know.forEach(function(k){if(k.id===v)k.help++;});openKnow(v);toast('도움 1을 더했어요');break;
 case 'capture':closePal();modules.dispatch('mod','drafts:capture');break;
 case 'interview':interviewModal();break;
 case 'change':closePal();changeModal();break;
 case 'chsave':closeModal();toast('C-0058 등록 · 김MI·최계측에게 24시간 안에 확인 요청');break;
 case 'answer':case 'keepanswer':writing.respond(k,findItem(v)?.[1],node);break;
 case 'ask':closePal();S.ask=null;askModal(1);break;
 case 'askt':if(v==='공정 변경')S.ask=null;S.askType=v;askModal(2);break;
 case 'askstep':askModal(+v);break;
 case 'asksend':askSend();break;
 case 'newissue':toast('이슈 기록: 스텝을 고르면 비슷한 과거 이슈 3건을 먼저 보여 줘요 (2단계 구현)');break;
 case 'newven':toast('설비사 건: 설비·유형·다음 확인일만 넣으면 돼요 (2단계 구현)');break;
 case 'issp':S.issP=v;render(true);break;case 'issc':S.issC=v;render(true);break;case 'isss':S.issS=v;render(true);break;
 case 'issph':var pp=v.split(':'),pi=D.issues.filter(function(x){return x.id===pp[0];})[0];if(pi){var pn=+pp[1],cur=issPh(pi);S.issPh[pp[0]]=pn;if(pn>cur){var sn2=S.issSn[pp[0]]||(S.issSn[pp[0]]={});sn2[pn-1]='근거 v'+(10+(pi.id.charCodeAt(4)*7+pn)%9);}S.issSt[pp[0]]=pn>=3?'모니터링':pn>=1?'조치 중':'열림';render(true);openItem(pp[0]);toast(pp[0]+' · '+PHN[Math.min(pn,3)]+(pn>cur?' 단계로 · 그때 본 근거(페이지 버전)를 남겼어요':' 단계로 되돌렸어요'));}break;
 case 'issst':var ip=v.split(':');if(ip[1]==='종결'){var ci=D.issues.filter(function(x){return x.id===ip[0];})[0];if(ci&&issPh(ci)<3){toast(ip[0]+'은 아직 '+PHN[issPh(ci)]+' 단계예요 · 임시 조치만으로는 종결할 수 없어요 · 위 조치 단계를 먼저 마쳐 주세요');break;}}S.issSt[ip[0]]=ip[1];render(true);openItem(ip[0]);if(ip[1]==='종결')toast(ip[0]+' 종결 · 지식 카드로 남길까요?',null);else toast(ip[0]+' → '+ip[1]);break;
 case 'vresp':S.vWait[v]=0;render(true);openItem(v);toast(v+' 설비사 응답을 기록했어요 · 대기일 초기화');break;
 case 'evf':S.evF=v;render(true);break;
 case 'evclose':evCloseModal(v);break;
 case 'evres':S.evPick=v;var sg=host.querySelectorAll('#mi-evres button');for(var j=0;j<sg.length;j++)sg[j].setAttribute('aria-pressed',sg[j].textContent===v);break;
 case 'evdone':var c=host.querySelector('#mi-evc').value.trim(),n=host.querySelector('#mi-evn').value.trim();S.evRes[v]={res:S.evPick||'보류',note:c};if(n)D.evals.forEach(function(e){if(e.id===v)e.next=n;});S.resolved[v]=1;closeModal();closeSheet();render(true);toast(v+' 종료 · 결과 '+(S.evPick||'보류'));break;
 case 'scope':S.ovScope=v;render(true);if(v!=='그룹 전체')toast(v+' 파트 기준으로 보기 (목업은 그룹 데이터를 그대로 보여요)');break;
 case 'weekly':weeklyModal();break;
 case 'handoff':openPop(node,[['박리뷰','분석·리뷰 · 부하 74%'],['최계측','계측 · 부하 81%']].map(function(p){return '<button class="po"'+A('handto:'+p[0])+'>'+av(p[0])+'<div><b>윤본딩 → '+p[0]+'</b><span>'+p[1]+' · I-0398, V-0112 넘기기</span></div></button>';}).join(''));break;
 case 'handto':S.resolved.handoff=1;closePop();render(true);toast('윤본딩의 일 2건을 '+v+'에게 넘겼어요 · 비파괴 부하 112%');break;
 case 'alt':S.resolved.alt=1;render(true);toast('윤본딩에게 IR 임시 판정 적용을 요청했어요 (K-0130 기준)');break;
 case 'ping':S.resolved.ping=1;render(true);toast('김MI에게 C-0057 확인 알림을 보냈어요');break;
 case 'prodf':S.prodF=v;render(true);break;
 case 'path':S.openPath=S.openPath===v?'':v;if(S.view!=='learn')go('learn');else render(true);break;
 case 'lesson':var ls=v.split(':');S.lessonDone[ls[0]+ls[1]]=!S.lessonDone[ls[0]+ls[1]];render(true);toast('단원 '+(+ls[1]+1)+' '+(S.lessonDone[ls[0]+ls[1]]?'완료로 표시':'완료 취소'));break;
 case 'chk':S.chk[v]=!S.chk[v];render(true);break;
 case 'focusask':var q=host.querySelector('#mi-ask');if(q){q.focus();q.scrollIntoView({block:'center'});}break;
 case 'askq':var qa=host.querySelector('#mi-ask');if(qa&&qa.value.trim()){S.asked=qa.value.trim();render(true);}else if(qa){qa.focus();toast('질문을 먼저 적어 주세요 · 예: 디싱이 크면 왜 본딩이 안 되나요?');}break;
 case 'feedback':openModal(mh('의견 남기기','지금 화면·렌즈·창 크기가 자동으로 붙어요',tile('req'))+'<div class="m-b"><div class="seg" style="margin-bottom:10px">'+['불편해요','이런 게 있으면','고장','좋아요'].map(function(k,i){return '<button data-fbk="'+k+'"'+A('fbk')+' aria-pressed="'+(i===0)+'">'+k+'</button>';}).join('')+'</div><textarea class="ta" id="mi-fbt" autofocus style="min-height:90px" placeholder="한 줄이면 충분해요"></textarea><div class="t3" style="font-size:11.5px;margin-top:8px">붙는 정보: 화면 '+esc(S.view)+' · 렌즈 '+esc(LENS[S.lens].n)+'</div></div><div class="m-f"><span class="sp"></span><button class="btn pri"'+A('fbsend')+'>보내기</button></div>');break;
 case 'fbk':host.querySelectorAll('[data-fbk]').forEach(function(b){b.setAttribute('aria-pressed',String(b===node));});break;
 case 'fbsend':fbSend();break;
 case 'audiencesave':saveAudience();break;
 case 'groupssave':saveGroups();break;
 case 'conn':connModal();loadGroups().then(refreshGroupForm).catch(e=>toast('그룹 읽기 실패 · '+e.message));loadAudience().then(()=>{if(host.querySelector('.modal.on #mi-audience:disabled')&&audience){const input=el.modal.querySelector('#mi-audience');input.value=audience.v.join(', ');input.disabled=false;el.modal.querySelector('[data-a="audiencesave"]').disabled=false;}}).catch(e=>toast('버전 대상 읽기 실패 · '+e.message));break;
 case 'productretry':if(canEditProduct())persistProduct();break;
 case 'gridrow':closeSheet(true);closeModal();openGridRow(v);break;
 case 'detailadd':case 'detaildel':case 'rowadd':case 'rowdel':case 'rowup':case 'rowdown':case 'rowstage':gridAction(k,v);break;

 case 'prodedit':prodEditModal(v);break;
 case 'prodsave':var pp0=pdata(v);if(pp0){pp0.type=seVal('pe-type');pp0.td=seVal('pe-td');pp0.pl=seVal('pe-pl');var pl0=seVal('pe-plan');pp0.plan=pl0===''?null:Math.max(0,Math.min(100,Math.round(+pl0)));closeModal();dataPersist();render(true);toast('제품 정보를 저장했어요');}break;
 case 'proddel':if(confirm(productLabel(v)+' 제품과 스텝 전부를 삭제할까요? 되돌릴 수 없어요.')){closeModal();prodRemove(v);go('overview');toast(v+' 삭제했어요');}break;
 case 'reqstage':var rs=v.split(':');reqUpdate(rs[0],{stage:+rs[1]});break;
 case 'reqwho':reqUpdate(v,{who:seVal('rq-who')||'—'});break;
 case 'guideoff':LS.set('guideoff',1);render(true);toast('시작 가이드를 닫았어요 · 검색(Ctrl+K)에서 "시작 가이드"로 다시 볼 수 있어요');break;
 case 'guide':LS.set('guideoff',0);if(S.view!=='today')go('today');else render(true);break;
 case 'guidechk':var gg=LS.get('guide',{})||{};gg[v]=!gg[v];LS.set('guide',gg);render(true);break;
 case 'imp':closePop();impOpen();break;
 case 'impsource':IMP.source=v;LS.set('impSource',v);el.modal.querySelectorAll('[data-a^="impsource:"]').forEach(function(b){b.setAttribute('aria-pressed',b===node);});break;
 case 'impnext':impParse(host.querySelector('#mi-imp-ta').value);break;
 case 'impsample':impSample();break;
 case 'impback':IMP.step=1;impRender();break;
 case 'imphdr':IMP.hdr=!IMP.hdr;impRegess();break;
 case 'impmode':IMP.mode=v;impRender(true);break;
 case 'ownermap':stepCards.ownerMap();break;
 case 'ownersave':stepCards.ownerSave(node);break;
 case 'stepcard':case 'stepwrite':case 'stepsave':case 'stepexplain':stepCards.stepCardAction(k,v);break;
 case 'impgo':impGo();break;
 case 'impclear':impClear();break;
 case 'dg':diagRun(v);break;
 case 'entitytools':entityTools();break;
 case 'dgcopy':copyText(S.dgText||'');toast('결과를 복사했어요 · 그대로 붙여 넣어 주세요');break;
 case 'askdue':S.askDue=v;askModal(3);break;
 case 'shortcuts':shortcutsModal();break;
 case 'undo':if(S.undo){var u=S.undo;S.undo=null;u();el.toast.classList.remove('on');}break;
 case 'demoreset':try{Object.keys(localStorage).filter(function(k){return k.indexOf('mi4.')===0&&k!=='mi4.owner';}).forEach(function(k){localStorage.removeItem(k);});}catch(x){}location.reload();break;
 case 'density':var DS=['compact','normal','cozy'];S.density=DS.indexOf(v)>=0?v:DS[(DS.indexOf(S.density)+1)%3];LS.set('density',S.density);render(true);toast('밀도: '+DN[S.density]+' · Ctrl+Shift+. 로 바꿔요');break;
 case 'wedit':S.wEdit=!S.wEdit;closePal();if(S.view!=='today')go('today');else render(true);if(!S.wEdit)toast('오늘 화면 배치를 저장했어요 · 렌즈 「'+LENS[S.lens].n+'」');break;
 case 'wgallery':if(!S.wEdit){S.wEdit=true;if(S.view!=='today')go('today');else render(true);}wGallery(v);break;
 case 'wput':var wp=v.split(':'),LY=lay();if(!LY.some(function(x){return x[0]===wp[0];}))LY.push([wp[0],wp[1]||WG[wp[0]].col]);saveLay();closeModal();render(true);toast(WG[wp[0]].t+' 위젯을 넣었어요',function(){S.layout[S.lens]=lay().filter(function(x){return x[0]!==wp[0];});saveLay();render(true);});break;
 case 'whide':var LH=lay(),hi=-1;LH.forEach(function(x,j){if(x[0]===v)hi=j;});if(hi<0)break;var hx=LH.splice(hi,1)[0];saveLay();render(true);toast(WG[v].t+' 위젯을 숨겼어요',function(){lay().splice(hi,0,hx);saveLay();render(true);});break;
 case 'wmove':var mv=v.split(':'),LM=lay(),mi=-1;LM.forEach(function(x,j){if(x[0]===mv[0])mi=j;});if(mi<0)break;var col=LM[mi][1],dir=+mv[1],j2=mi+dir;while(j2>=0&&j2<LM.length&&LM[j2][1]!==col)j2+=dir;if(j2<0||j2>=LM.length){toast('더 옮길 곳이 없어요');break;}var tmp=LM[mi];LM[mi]=LM[j2];LM[j2]=tmp;saveLay();render(true);break;
 case 'wcol':var LC=lay();LC.forEach(function(x){if(x[0]===v)x[1]=x[1]==='full'?'main':x[1]==='main'?'side':'full';});saveLay();render(true);break;
 case 'wreset':var old0=lay().slice();S.layout[S.lens]=defaultLayout().map(function(x){return [x[0],x[1]];});saveLay();render(true);toast('기본 배치로 돌렸어요',function(){S.layout[S.lens]=old0;saveLay();render(true);});break;
 case 'todo':openTodo(v);break;
 case 'tdone':jSave();S.todos.forEach(function(t){if(t.id===v)t.done=true;});Object.keys(S.jr).forEach(function(d){S.jr[d].forEach(function(l){if(l.t.indexOf(v)>=0)l.m='done';});});render(true);toast(v+' 완료 · 일지 줄도 ☑로 바뀌었어요',function(){jSave();S.todos.forEach(function(t){if(t.id===v)t.done=false;});Object.keys(S.jr).forEach(function(d){S.jr[d].forEach(function(l){if(l.t.indexOf(v)>=0)l.m='todo';});});render(true);});break;
 case 'wl':wlGo(v);break;
 case 'newnote':noteNameDialog(null);break;
 case 'noterename':noteNameDialog(noteTree.find(n=>n.id===S.arg));break;
 case 'notesave':{
  var name=host.querySelector('#mi-nt').value.trim();if(!name)return toast('노트 이름을 입력하세요');
  var node=v&&noteTree.find(n=>n.id===v);
  if(node)node.title=name;
  else{node={id:'note-'+Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-'),title:name,parent:'',month:new Date().toLocaleDateString('sv-SE').slice(0,7)};noteTree.push(node);S.jr[node.id]=[];}
  closeModal();jSave();go('notes/'+node.id);break;}
 case 'treefold':noteTree=orderedNotes();var folder=noteTree.find(n=>n.id===v);folder.fold=!folder.fold;jSave();render(true);break;
 case 'notedelete':{if(localNote(S.arg))break;
  var index=noteTree.findIndex(n=>n.id===S.arg);if(index<0)break;
  var removed=noteTree.splice(index,1)[0],content=S.jr[removed.id],kids=noteTree.filter(n=>n.parent===removed.id);
  kids.forEach(n=>n.parent=removed.parent);delete S.jr[removed.id];jSave();go('notes');
  toast('노트를 삭제했어요',function(){noteTree.splice(index,0,removed);S.jr[removed.id]=content;kids.forEach(n=>n.parent=removed.id);jSave();go('notes/'+removed.id);});break;}
 case 'sfold':if(v==='*all'||v==='*none'){var all0=sTree(stItems(),S.stG,[]),walk=function(ns){(ns||[]).forEach(function(n){if(v==='*all')S.stFold[n.key]=1;else delete S.stFold[n.key];walk(n.kids);});};walk(all0);S.sFocus=null;render(true);}else{if(S.stFold[v])delete S.stFold[v];else S.stFold[v]=1;S.sFocus={k:v};render(true);sFocus();}break;
 case 'sgset':S.stG=v.split(',');LS.set('stG',S.stG);S.stFold={};render(true);break;
 case 'sgmenu':var gi=S.stG.indexOf(v);openPop(node,'<div class="t3" style="font-size:11px;padding:4px 10px 2px">'+esc(SF[v].n)+' 묶음</div>'+(gi>0?'<button class="po"'+A('sgmv:'+v+':-1')+'><span class="t3">'+I('left')+'</span><div><b>앞으로</b><span>더 큰 묶음으로</span></div></button>':'')+(gi<S.stG.length-1?'<button class="po"'+A('sgmv:'+v+':1')+'><span class="t3">'+I('chev')+'</span><div><b>뒤로</b><span>더 작은 묶음으로</span></div></button>':'')+(S.stG.length>1?'<button class="po"'+A('sgdel:'+v)+'><span class="t3">'+I('x')+'</span><div><b>빼기</b><span>값은 그대로 두고 보기에서만 빼요</span></div></button>':''));break;
 case 'sgmv':var mp=v.split(':'),a0=S.stG.indexOf(mp[0]),b0=a0+(+mp[1]);if(a0>=0&&b0>=0&&b0<S.stG.length){S.stG[a0]=S.stG[b0];S.stG[b0]=mp[0];}closePop();LS.set('stG',S.stG);S.stFold={};render(true);break;
 case 'sgdel':S.stG=S.stG.filter(function(f){return f!==v;});closePop();LS.set('stG',S.stG);S.stFold={};render(true);toast(SF[v].n+' 묶음을 뺐어요 · 일의 값은 그대로예요');break;
 case 'sgadd':openPop(node,Object.keys(SF).filter(function(f){return S.stG.indexOf(f)<0;}).map(function(f){return '<button class="po"'+A('sgput:'+f)+'>'+lvIc(f)+'<div><b>'+SF[f].n+'</b><span>'+(SF[f].lock?'끌어서 바꿀 수 없는 값':'끌어 놓아 바꿀 수 있는 값')+'</span></div></button>';}).join(''));break;
 case 'sgput':S.stG.push(v);closePop();LS.set('stG',S.stG);render(true);break;
 case 'stmine':S.stMine=!S.stMine;render(true);break;
 case 'stdone':S.stDone=!S.stDone;render(true);break;
 case 'case':closeModal();closePal();openCase(v);break;
 case 'lb':openLB(v.split(':')[0],v.split(':')[1]);break;
 case 'lbn':if(S.lb)openLB(S.lb.id,S.lb.i+(+v));break;
 case 'lbx':closeLB();break;
 case 'csv':S.cs.v=v;render(true);break;
 case 'csf':var cf=v.split(':');S.cs[cf[0]]=cf.slice(1).join(':');render(true);break;
 case 'csclear':S.cs.p=S.cs.d=S.cs.a=S.cs.c='전체';S.cs.q='';render(true);break;
 case 'csmx':var mx=v.split(':');S.cs.p=mx[0];S.cs.d=mx[1];S.cs.v='gal';render(true);break;
 case 'csdoi':S.cs.p='전체';S.cs.d=v;S.cs.a=S.cs.c='전체';S.cs.q='';S.cs.v='gal';closeSheet();go('cases');break;
 case 'csgo':var cg=v.split(':');S.cs.p=cg[0];S.cs.d=S.cs.a=S.cs.c='전체';S.cs.q=cg[1]||'';S.cs.v='gal';closeSheet();go('cases');break;
 case 'csnew':closePal();csNewModal();break;
 case 'csai':csNewModal('ai');break;
 case 'csimport':csNewModal('pkg');break;
 case 'cssave':closeModal();toast('DC-0243 초안을 저장했어요 · 이미지를 붙이고 원인을 채우면 검토로 넘어가요');break;
 case 'csok':D.cases.forEach(function(c){if(c.id===v){c.st=c.st==='초안'?'검토':'확정';if(c.st==='확정'&&c.rev==='—')c.rev='이파트장';}});render(true);openCase(v);toast(v+' → '+csById(v).st);break;
 case 'cs2k':closeSheet();S.extraKnow.unshift({id:'K-0161',ty:'디펙 노하우',t:doiN(csById(v).doi)+' 원인별 구분법 (사례 '+D.cases.filter(function(c){return c.doi===csById(v).doi;}).length+'건에서)',s:'같은 DOI 사례의 원인·조치를 묶은 AI 초안이에요. 공정·소재·설비 원인을 이미지 특징과 분석 결과로 나눠 정리했어요.',links:[csById(v).p+' '+csById(v).s,v],who:'김MI',ok:'—',help:0,st:'초안',src:'결함 사례',ai:true});S.knTy='검토 대기';go('know');toast('K-0161 노하우 초안을 만들었어요 · 근거 사례가 연결돼요');break;
 case 'toast':toast(v);break;
 default:break;}
}
function openStepTabOnly(pid,code){var x=pt(pid,code),box=host.querySelector('#mi-steptab');if(!box){openStep(pid,code,S.stepTab);return;}box.innerHTML=stepTab(x,x.key==='HBM4-A/3150');var sg=el.sheet.querySelectorAll('.sh-b > .seg button');for(var i=0;i<sg.length;i++){var a=sg[i].getAttribute('data-a');sg[i].setAttribute('aria-pressed',a==='steptab:'+S.stepTab);}fillBars(box,false);}

host.addEventListener('click',function(e){var t=e.target.closest('[data-a]');
 if(!t||!host.contains(t)){var sb=e.target.closest('.seg button');if(sb&&host.contains(sb)){var sib=sb.parentNode.children;for(var i=0;i<sib.length;i++)sib[i].setAttribute('aria-pressed',sib[i]===sb?'true':'false');}return;}
 if(t.disabled)return;e.preventDefault();act(t.getAttribute('data-a'),t);});
el.scrim.addEventListener('click',function(){closeSheet();});
el.mscrim.addEventListener('click',function(){if(!searchSession)closeModal();closePal();});
document.addEventListener('click',function(e){if(!el.pop.contains(e.target)&&!(e.target.closest&&e.target.closest('[data-a="lensmenu"],[data-a="newmenu"],[data-a^="pass:"],[data-a="handoff"],[data-a^="sgmenu:"],[data-a="sgadd"]')))closePop();});
/* ── 일지 편집기 이벤트 ── */
var jNav=null,composingNote=false;
var noteTools=installNoteTools(host,S,{refresh:jRefresh,read:readEditable,op:jOp,sync:jSync,toast:toast,upload:jImgSync,composing:()=>composingNote});
var journalCapture=installJournalCapture(host,S,{day:TD,plain:PLAIN,toast,
 ready:()=>!localNote(TD)&&!MI_STORE.s.reloading&&(root.dataset.host!=='confluence'||MI_STORE.journalVersion()!==undefined),
 save:days=>{if(days)noteTools.forget(days);jSave();},
 refresh:()=>{var jr=host.querySelector('.jr');if(jr?.dataset.day===TD){
  var editor=document.activeElement.closest('.jt'),i=editor?+editor.closest('.jl').dataset.i:null;
  jRefresh(jr,i,editor?caretOff(editor):0);
 }}
});
MI_STORE.noteEditing=()=>composingNote||!!host.querySelector('.note-photo[open]');
MI_STORE.applyNotes=function(data,background){
 var active=document.activeElement.closest('.jt'),day=active?.closest('.jr').dataset.day;
 var index=active?+active.closest('.jl').dataset.i:0,uid=day&&S.jr[day]?.[index]?.uid,off=active?caretOff(active):0;
 if(data.jr)S.jr=Object.fromEntries(Object.entries(JSON.parse(data.jr)).map(([day,lines])=>[day,lines.map(MI_NOTE.legacy)]));
 if(data.noteTree)noteTree=JSON.parse(data.noteTree);
 if(sharedNotes)sharedNotes.loaded();
 if(data.todos)S.todos=JSON.parse(data.todos);
 if(data.tseq)S.tseq=Number(data.tseq);
 noteTools.reset();if(background&&!['today','notes'].includes(S.view))return;
 jSkip++;try{render(true);}finally{jSkip--;}
 if(active&&day&&S.jr[day]){
  var pos=S.jr[day].findIndex(line=>line.uid===uid),jr=host.querySelector('.jr');
  if(jr?.dataset.day===day)setCaret(jr.querySelector('.jl[data-i="'+(pos<0?Math.min(index,S.jr[day].length-1):pos)+'"] .jt'),off);
 }
};
var obsidian=MI_OBSIDIAN.bind({host,toast,close:closeModal,tree:()=>noteTree,journal:()=>S.jr,todos:()=>S.todos,pref:LS,day:TD,
 shareMenu:id=>sharedNotes.menu(id),
 ready:()=>root.dataset.host!=='confluence'||(MI_STORE.s.mode==='online'&&MI_STORE.journalVersion()!==undefined&&!MI_STORE.s.reloading),
 editing:()=>composingNote||!!document.activeElement.closest('.jr'),
 modal:(title,body)=>openModal(mh(title,'',tile('note'))+body),
 save:async()=>{jSave();if(MI_STORE.s.draftError)throw Error(MI_STORE.s.draftError);
  if(MI_STORE.s.mode==='online'&&!await MI_STORE.push())throw Error(MI_STORE.s.saved);},
 refresh:()=>render(true)
});
var sharedNotes=MI_SHARED.bind({host,hosted:hostedCache,plain:PLAIN,store:MI_STORE,tree:()=>noteTree,
 ordered:orderedNotes,journal:()=>S.jr,save:jSave,close:closeModal,render:()=>render(true),body:readOnlyBody,
 ready:()=>!hostedCache||(MI_STORE.s.mode==='online'&&personalVisible()&&MI_STORE.journalVersion()!==undefined&&!MI_STORE.s.reloading),
 saved:id=>{noteTools.forget([id]);jSave();closeModal();go('notes/'+id);render(true);},toast,
 modal:(title,body)=>openModal(mh(title,'',tile('note'))+body),vault:obsidian.sharedFile,
 error:e=>toast('노트 공유 · '+e.message)});
MI_STORE.notesSaved=obsidian.schedule;
if(root.dataset.host!=='confluence')obsidian.start();
MI_NOTEFMT.bind({host,toast,tree:()=>noteTree,journal:()=>S.jr,
 modal:(title,body)=>openModal(mh(title,'',tile('note'))+body),
 saved:key=>{jSave();closeModal();render(true);if(key)go('notes/'+key.replace('/','-'));},
 pasted:(jr,i)=>{jSave();if(jr.isConnected)jRefresh(jr,i,0);}
});
host.addEventListener('compositionstart',function(e){if(e.target.closest('.jr'))composingNote=true;});
host.addEventListener('compositionend',function(e){composingNote=false;noteTools.endComposition(e);});
host.addEventListener('click',function(e){
 var fold=e.target.closest('button.jfold');if(fold){jOp(fold.closest('.jr'),+fold.closest('.jl').dataset.i,'fold',0);return;}
 var link=e.target.closest('.jt a[href]');if(link){e.preventDefault();if(e.ctrlKey||e.metaKey)window.open(MI_RICH.url(link.href),'_blank','noopener');}
});
host.addEventListener('mousedown',function(e){var t=e.target;if(!t.closest)return;
 var a=t.closest('.jt a.wl');if(a){var jt=a.closest('.jt');if(document.activeElement!==jt||e.ctrlKey||e.metaKey){e.preventDefault();jNav=a;}return;}
 if(t.closest('.jm,.jp,.jtb .jb'))e.preventDefault();});
host.addEventListener('click',function(e){var t=e.target;if(!t.closest)return;
 var a=t.closest('.jt a.wl');if(a){if(jNav===a){jNav=null;wlGo(a.getAttribute('data-v'));}return;}
 var b=t.closest('.jm,.jp');if(b){var jl=b.closest('.jl'),jr=b.closest('.jr');jOp(jr,+jl.getAttribute('data-i'),b.classList.contains('jm')?'mark':'promote',0);return;}
 var c=t.closest('.jtb .jb');if(c){var f=S.jFocus,jr2=host.querySelector('.jr');if(!jr2)return;var i=f&&f.day===jr2.getAttribute('data-day')?f.i:0,jt=jr2.querySelector('.jl[data-i="'+i+'"] .jt');jOp(jr2,i,c.getAttribute('data-jcmd'),f&&f.off||0,c.dataset.color);}});
host.addEventListener('focusin',function(e){var jt=e.target.closest&&e.target.closest('.jt');if(!jt)return;var jl=jt.closest('.jl');S.jFocus={day:jt.closest('.jr').getAttribute('data-day'),i:+jl.getAttribute('data-i'),off:0};jl.classList.add('ed');});
host.addEventListener('focusout',function(e){var jt=e.target.closest&&e.target.closest('.jt');if(jSkip||!jt||!jt.isConnected)return;var jl=jt.closest('.jl'),jr=jt.closest('.jr');jl.classList.remove('ed');
 var L=S.jr[jr.getAttribute('data-day')],l=L&&L[+jl.getAttribute('data-i')];if(!l)return;if(S.jFocus)S.jFocus.off=caretOff(jt);readEditable(l,jt);var html=l.rich||jFmt(l.t);if(jt.innerHTML!==html)jt.innerHTML=html;jAfter(jr.getAttribute('data-day'));});
host.addEventListener('input',function(e){var t=e.target;if(t.classList&&t.classList.contains('jt')){if(!e.isComposing&&!composingNote&&/^#\s/.test(t.textContent)&&!t.closest('.jl').classList.contains('hd')){var hl=t.closest('.jl'),HL=S.jr[t.closest('.jr').getAttribute('data-day')],hh=HL&&HL[+hl.getAttribute('data-i')];if(hh){hh.h=1;hl.classList.add('hd');t.textContent=t.textContent.replace(/^#\s+/,'');setCaret(t,0);}}var jl=t.closest('.jl'),L=S.jr[t.closest('.jr').getAttribute('data-day')];if(L&&L[+jl.getAttribute('data-i')])readEditable(L[+jl.getAttribute('data-i')],t);jSave();return;}
 if(t.id==='mi-csq'){S.cs.q=t.value;var pos=t.selectionStart;render(true);var q=host.querySelector('#mi-csq');if(q){q.focus();try{q.setSelectionRange(pos,pos);}catch(x){}}}});
host.addEventListener('keydown',function(e){var jx=e.target.closest&&e.target.closest('.jx');if(jx){jxKey(e,jx);return;}var jt=e.target.closest&&e.target.closest('.jt');if(jt){if(S.jFocus)S.jFocus.off=caretOff(jt);jKey(e,jt);}});
installContextMenu(host,noteTools.contextItems,toast,()=>composingNote);
host.addEventListener('keyup',function(e){var jt=e.target.closest&&e.target.closest('.jt');if(jt&&S.jFocus)S.jFocus.off=caretOff(jt);});
/* 일지 블록: 엑셀 표(탭 구분) · 이미지 붙여넣기. 블록 줄은 {tb:[[셀]]} 또는 {img:{...}} 로 같은 줄 목록에 들어가요 */
function jInsert(jr,i,obj){if(localNote(jr.dataset.day))return;var L=S.jr[jr.getAttribute('data-day')],l=L[i],at=(l.t||l.tb||l.img)?i+1:i;if(at===i)L.splice(i,1);L.splice(at,0,Object.assign({d:l.d,b:0,m:'',t:''},obj));if(!L[at+1]||L[at+1].tb||L[at+1].img)L.splice(at+1,0,{d:l.d,b:0,m:'',t:''});jSave();jRefresh(jr,at+1,0);}
MI_TABLE.install(host,S,jSave,toast,esc,()=>composingNote);
host.addEventListener('drop',function(e){if(e.target.closest('.jt,.jtab'))e.preventDefault();});
function jxKey(e,jx){if(composingNote||e.isComposing||e.keyCode===229||e.target.closest('td,th,.jtable-op'))return;var jl=jx.closest('.jl'),jr=jx.closest('.jr'),L=S.jr[jr.getAttribute('data-day')],i=+jl.getAttribute('data-i');
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();L.splice(i,1);if(!L.length)L.push({d:0,b:0,m:'',t:''});jSave();jRefresh(jr,Math.max(0,i-1),99999);toast('블록을 지웠어요');}
 else if(e.key==='Enter'){e.preventDefault();L.splice(i+1,0,{d:L[i].d,b:0,m:'',t:''});jSave();jRefresh(jr,i+1,0);}
 else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();var n=host.querySelector('.jl[data-i="'+(i+(e.key==='ArrowUp'?-1:1))+'"] .jt');if(n)setCaret(n,e.key==='ArrowUp'?99999:0);}}
function jImgPaste(jr,i,file){var im=new Image(),u=URL.createObjectURL(file);im.onload=function(){var w=Math.min(720,im.width),h=Math.round(im.height*w/im.width),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);URL.revokeObjectURL(u);
  var url=c.toDataURL('image/jpeg',.78),name='jr-'+Date.now()+'.jpg';
  var local=function(err){var k=String(Date.now());try{localStorage.setItem('mi4img.'+k,url);}catch(x){toast('이 브라우저 저장 공간이 부족해 이미지를 못 넣었어요');return;}jInsert(jr,i,{img:err?{k:k,err:String(err).slice(0,120)}:{k:k}});};
  if(MI_STORE.s.mode==='online'&&c.toBlob)c.toBlob(function(b){MI_STORE.attach(b,name).then(function(real){jInsert(jr,i,{img:{n:real}});toast('이미지를 페이지 첨부파일로 올렸어요 · '+real);}).catch(function(er){toast('첨부 실패('+er.message+') · 이 브라우저에만 넣었어요 · 연결되면 다시 올려요');local(er.message);});},'image/jpeg',.78);
  else local();};im.onerror=function(){URL.revokeObjectURL(u);toast('이미지를 읽지 못했어요');};im.src=u;}
host.addEventListener('paste',function(e){var jt=e.target.closest&&e.target.closest('.jt');if(!jt)return;var cd=e.clipboardData||window.clipboardData;
 var fl=Array.prototype.filter.call(cd.files||[],function(f){return /^image\//.test(f.type);})[0];
 if(fl){e.preventDefault();jImgPaste(jt.closest('.jr'),+jt.closest('.jl').getAttribute('data-i'),fl);return;}
 var tx=cd.getData('text');
 if(tx&&/\t/.test(tx)&&/\n/.test(tx.replace(/\n+$/,''))){var rows=tx.replace(/\r/g,'').replace(/\n+$/,'').split('\n').map(function(r){return r.split('\t').map(function(c){return c.replace(/^"|"$/g,'').trim();});});
  if(rows.length>1&&rows.length<=200&&rows.some(function(r){return r.length>1;})){e.preventDefault();var l0=S.jr[jt.closest('.jr').getAttribute('data-day')][+jt.closest('.jl').getAttribute('data-i')];l0.t=jt.textContent;jInsert(jt.closest('.jr'),+jt.closest('.jl').getAttribute('data-i'),{tb:rows});toast('표 '+rows.length+'행을 넣었어요 · 지우려면 표를 눌러 Delete');return;}}
 var html=cd.getData('text/html');
 if(html){e.preventDefault();var t=document.createElement('template');t.innerHTML=html;
  var tbl=t.content.querySelector('table');if(tbl){var cells=Array.from(tbl.rows,r=>Array.from(r.cells,c=>c.textContent));if(cells.length)jInsert(jt.closest('.jr'),+jt.closest('.jl').dataset.i,{tb:cells});return;}
  pasteRich(jt,html);return;}
 if(!tx||tx.indexOf('\n')<0){e.preventDefault();if(tx)document.execCommand('insertText',false,tx);return;}e.preventDefault();
 var jl=jt.closest('.jl'),jr=jt.closest('.jr'),L=S.jr[jr.getAttribute('data-day')],i=+jl.getAttribute('data-i'),l=L[i],off=caretOff(jt);l.t=jt.textContent;
 var suffix=splitEditable(jt,l);var parts=tx.replace(/\r/g,'').split('\n'),tail=suffix.t;if(l.rich)l.rich+=MI_RICH.escape(parts[0]);l.t+=parts[0];
 var add=parts.slice(1).map(function(p){var m=p.match(/^(\s*)([-*•]\s+)?(.*)$/);return {d:Math.min(4,l.d+Math.floor(m[1].replace(/\t/g,'  ').length/2)),b:m[2]?1:l.b,m:'',t:m[3]};});
 if(suffix.rich)add[add.length-1].rich=inlineBody(add[add.length-1])+suffix.rich;add[add.length-1].t+=tail;Array.prototype.splice.apply(L,[i+1,0].concat(add));jRefresh(jr,i+add.length,add[add.length-1].t.length-tail.length);});
/* 서버에 못 올린 이미지는 연결되면 다시 올리고, 올라가면 일지 줄을 첨부 참조로 바꿈 */
var imageUploads=new Set();
async function jImgSync(){
 if(MI_STORE.s.mode!=='online')return;
 var files=new Map();
 for(var line of Object.values(S.jr).flat()){
  var img=line.img;if(img?.k&&!img.n)files.set(img.k,img.name||files.get(img.k));
 }
 for(var [k,fileName] of files){
  if(imageUploads.has(k))continue;
  var u=localStorage.getItem('mi4img.'+k);if(!u)continue;imageUploads.add(k);
  try{
   var blob=await (await fetch(u)).blob(),name=await MI_STORE.attach(blob,fileName||'jr-'+k+'.jpg');
   noteTools.uploaded(k,name);
   for(var l of Object.values(S.jr).flat())if(l.img?.k===k){l.img.n=name;delete l.img.k;delete l.img.err;}
   jSave();if(!MI_STORE.s.draftError)localStorage.removeItem('mi4img.'+k);
   if(!composingNote&&!document.activeElement.closest('.jr'))render(true);
  }catch(error){
   for(var row of Object.values(S.jr).flat())if(row.img?.k===k)row.img.err=String(error.message||error).slice(0,120);
   jSave();
  }finally{imageUploads.delete(k);}
 }
}
host.addEventListener('error',function(e){var im=e.target;if(!im||im.tagName!=='IMG'||!im.classList.contains('jimg'))return;var sp=document.createElement('span');sp.className='t3';sp.textContent='첨부 이미지를 불러오지 못했어요 · '+(im.getAttribute('data-n')||'');im.replaceWith(sp);},true);
/* ── 끌어 놓기: 위젯 배치 · 구조의 일 · 묶기 칩 ── */
var dragK=null,dragV=null;
function dClear(){var xs=host.querySelectorAll('.drop-b,.drop-a,.drop-in,.drop-bad,.dragging');for(var i=0;i<xs.length;i++)xs[i].classList.remove('drop-b','drop-a','drop-in','drop-bad','dragging');}
var movingNote='';
function noteDropZone(e,row){var r=row.getBoundingClientRect(),y=(e.clientY-r.top)/r.height;return y<.28?'before':y>.72?'after':'in';}
host.addEventListener('keydown',function(e){
 if(e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey)return;
 var row=e.target.closest('[data-node]');if(!row)return;
 var rows=Array.from(el.side.querySelectorAll('[data-node]')),index=rows.indexOf(row),target,fold=row.querySelector('.tree-fold');
 if(e.key==='F2'&&!row.dataset.node.includes('/')){e.preventDefault();noteNameDialog(noteTree.find(n=>n.id===row.dataset.node));return;}
 if(e.key==='ArrowDown')target=rows[index+1];else if(e.key==='ArrowUp')target=rows[index-1];
 else if(e.key==='Home')target=rows[0];else if(e.key==='End')target=rows.at(-1);
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  var open=e.key==='ArrowRight';
  if(fold&&open===(fold.getAttribute('aria-expanded')==='false')){
   var id=row.dataset.node;fold.click();target=Array.from(el.side.querySelectorAll('[data-node]')).find(r=>r.dataset.node===id);
  }else if(open&&fold)target=rows[index+1];
  else if(!open){var node=noteTree.find(n=>n.id===row.dataset.node);target=node&&rows.find(r=>r.dataset.node===node.parent);}
 }else return;
 e.preventDefault();if(target)target.querySelector('.tn').focus();
});
host.addEventListener('dragstart',function(e){var row=e.target.closest('[data-node]');if(row){movingNote=row.dataset.node;e.dataTransfer.setData('text/plain',movingNote);}});
host.addEventListener('dragover',function(e){var row=e.target.closest('[data-node]');if(!movingNote||!row)return;e.preventDefault();dClear();row.classList.add({before:'drop-b',after:'drop-a',in:'drop-in'}[noteDropZone(e,row)]);});
host.addEventListener('drop',function(e){
 var row=e.target.closest('[data-node]');if(!row||!movingNote)return;e.preventDefault();
 var rows=orderedNotes(),source=rows.find(n=>n.id===movingNote),target=rows.find(n=>n.id===row.dataset.node);
 for(var p=target;p;p=rows.find(n=>n.id===p.parent))if(p===source)return;
 var zone=noteDropZone(e,row);source.parent=zone==='in'?target.id:target.parent;
 rows.splice(rows.indexOf(source),1);rows.splice(rows.indexOf(target)+(zone==='before'?0:1),0,source);
 if(zone==='in')target.fold=false;noteTree=rows;jSave();render(true);
});
host.addEventListener('dragend',function(){movingNote='';});
host.addEventListener('dragstart',function(e){var t=e.target;if(!t.closest)return;var w=t.closest('.wg.ed'),r=t.closest('.srw.it'),c=t.closest('.lvc');
 if(w){dragK='w';dragV=w.getAttribute('data-wid');}else if(r){dragK='s';dragV=r.getAttribute('data-id');}else if(c){dragK='g';dragV=c.getAttribute('data-sf');}else return;
 (w||r||c).classList.add('dragging');try{e.dataTransfer.setData('text/plain',dragV);e.dataTransfer.effectAllowed='move';}catch(x){}});
host.addEventListener('dragover',function(e){if(!dragK)return;var t=e.target.closest?e.target:e.target.parentElement;if(!t)return;
 if(dragK==='w'){var w=t.closest('.wg.ed'),z=t.closest('.wadd,.wcol');if(!w&&!z)return;e.preventDefault();dClear();host.querySelector('.wg[data-wid="'+dragV+'"]').classList.add('dragging');if(w&&w.getAttribute('data-wid')!==dragV){var r=w.getBoundingClientRect();w.classList.add(e.clientY<r.top+r.height/2?'drop-b':'drop-a');}else if(!w&&z.classList.contains('wadd'))z.classList.add('drop-in');}
 else if(dragK==='s'){var row=t.closest('.srw');if(!row)return;e.preventDefault();dClear();var key=row.classList.contains('grp')?row.getAttribute('data-k'):row.getAttribute('data-gk'),it=stItems().filter(function(x){return x.id===dragV;})[0],bad=false;
  if(it&&key)key.split('|').forEach(function(p){var q=p.split('=');if(SF[q[0]].lock&&it[q[0]]!==p.slice(q[0].length+1))bad=true;});var g=row.classList.contains('grp')?row:host.querySelector('.srw.grp[data-k="'+(key||'').replace(/"/g,'\\"')+'"]');if(g)g.classList.add(bad?'drop-bad':'drop-in');}
 else if(dragK==='g'){var c=t.closest('.lvc');if(!c)return;e.preventDefault();dClear();if(c.getAttribute('data-sf')!==dragV){var rc=c.getBoundingClientRect();c.classList.add(e.clientX<rc.left+rc.width/2?'drop-b':'drop-a');}}});
host.addEventListener('drop',function(e){if(!dragK)return;var t=e.target.closest?e.target:e.target.parentElement;e.preventDefault();var k=dragK,v=dragV;dragK=dragV=null;
 if(k==='w'){var w=t.closest('.wg.ed'),z=t.closest('.wadd,.wcol'),L=lay(),from=-1;L.forEach(function(x,j){if(x[0]===v)from=j;});if(from<0){dClear();return;}var it=L.splice(from,1)[0];
  if(w&&w.getAttribute('data-wid')!==v){var r=w.getBoundingClientRect(),before=e.clientY<r.top+r.height/2,to=-1;L.forEach(function(x,j){if(x[0]===w.getAttribute('data-wid'))to=j;});it[1]=L[to][1];L.splice(before?to:to+1,0,it);}
  else if(z){it[1]=z.getAttribute('data-col')||(z.closest('.wcol')&&z.closest('.wcol').getAttribute('data-col'))||it[1];L.push(it);}else L.splice(from,0,it);
  saveLay();render(true);}
 else if(k==='s'){var row=t.closest('.srw');dClear();if(row)sDrop(v,row.classList.contains('grp')?row.getAttribute('data-k'):row.getAttribute('data-gk'));}
 else if(k==='g'){var c=t.closest('.lvc');dClear();if(!c||c.getAttribute('data-sf')===v)return;var rc=c.getBoundingClientRect(),G=S.stG.filter(function(f){return f!==v;}),ti=G.indexOf(c.getAttribute('data-sf'));G.splice(e.clientX<rc.left+rc.width/2?ti:ti+1,0,v);S.stG=G;LS.set('stG',G);S.stFold={};render(true);}});
host.addEventListener('dragend',function(){dragK=dragV=null;dClear();});
/* 앱 창 모드(?mih=app): 창 전체를 덮는다 */
if(qs.get('mih')==='app'){document.documentElement.style.overflow='hidden';root.classList.add('appwin');}
/* 단축키: 처리했으면 true. Confluence 안에서는 앱 영역에 포커스가 있을 때만 받고 Confluence 단축키(/, ? 등)로 새지 않게 막는다 */
function onKey(e){
 if(e.target.closest?.('.mi-context'))return false;
 if(e.isComposing||e.keyCode===229||composingNote)return false;
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='f'){
  if(!searchSession){e.preventDefault();openSearch();}
  return true;
 }
 if(searchSession)return searchSession.key(e);
 if(journalCapture.key(e))return true;
 if(journalCapture.active())return false;
 if(el.modal.classList.contains('on')&&el.modal.querySelector('[data-ui]')){
  if(e.key==='Escape'){e.preventDefault();closeModal();return true;}
  return false;
 }
 if(e.ctrlKey&&e.altKey&&e.code==='KeyS'){e.preventDefault();act('collapse');return true;}
 if(gridEdit&&e.target===gridEdit.input)return gridKey(e);
 var ae=document.activeElement||{},typing=/INPUT|TEXTAREA|SELECT/.test(ae.tagName||'')||ae.isContentEditable;
 if(S.lb){if(e.key==='Escape')closeLB();else if(e.key==='ArrowLeft')openLB(S.lb.id,S.lb.i-1);else if(e.key==='ArrowRight')openLB(S.lb.id,S.lb.i+1);else return false;e.preventDefault();return true;}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.code==='Period'||e.key==='>'||e.key==='.')){e.preventDefault();act('density');return true;}
 if(e.key==='Escape'){if(el.pal.classList.contains('on'))closePal();else if(el.modal.classList.contains('on'))closeModal();else if(el.pop.classList.contains('on'))closePop();else if(S.sheet)closeSheet();else return false;return true;}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='K'||e.key==='k')){e.preventDefault();act('capture');return true;}
 if((e.ctrlKey||e.metaKey)&&(e.key==='k'||e.key==='K')){e.preventDefault();openPal();return true;}
 if(typing||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return false;
 if(PLAIN&&/^[1-7]$/.test(e.key)&&!e.shiftKey&&!S.sheet&&![el.modal,el.pop,el.pal].some(function(x){return x.classList.contains('on');})){
  var item=el.side.querySelectorAll('.nav .ni')[Number(e.key)-1];
  if(!item)return false;
  e.preventDefault();act(item.dataset.a,item);if(inConf)root.focus({preventScroll:true});return true;
 }
 if(S.view==='structure'&&ae.classList&&(ae.classList.contains('srw')||ae.classList.contains('st-tree'))){var rows=[].slice.call(host.querySelectorAll('.st-tree .srw')),ix=rows.indexOf(ae);
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){var nx=rows[ix<0?0:Math.max(0,Math.min(rows.length-1,ix+(e.key==='ArrowDown'?1:-1)))];if(nx)nx.focus();e.preventDefault();return true;}
  if(ix>=0&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){var g=ae.classList.contains('grp');e.preventDefault();
   if(g&&((e.key==='ArrowRight')===(ae.getAttribute('aria-expanded')==='false'))){act('sfold:'+ae.getAttribute('data-k'));return true;}
   if(e.key==='ArrowLeft'){var lv=+ae.getAttribute('aria-level');for(var q=ix-1;q>=0;q--)if(rows[q].classList.contains('grp')&&+rows[q].getAttribute('aria-level')<lv){rows[q].focus();break;}}return true;}
  if(ix>=0&&(e.key==='Enter'||e.key===' ')){e.preventDefault();act(ae.getAttribute('data-a'),ae);return true;}}
 if(e.key==='/'){e.preventDefault();openPal();}else if(e.key==='n'||e.key==='N'){e.preventDefault();if(!PLAIN&&(S.lens==='req'||S.view==='td'))askModal(1);else{var b=host.querySelector('[data-a="newmenu"]');if(b)act('newmenu',b);}}else if(e.key==='?'){shortcutsModal();}
 else if(e.key==='Enter'&&ae.classList&&ae.classList.contains('rw')){act(ae.getAttribute('data-a'),ae);}
 else return false;
 return true;
}
var inConf=root.getAttribute('data-host')==='confluence'&&!root.classList.contains('appwin');
if(inConf){root.setAttribute('tabindex','-1');
 root.addEventListener('keydown',function(e){if(onKey(e))e.stopPropagation();});
 root.addEventListener('mousedown',function(e){var f=e.target.closest('input,textarea,select,button,a,[tabindex]');if(!f||f===root)setTimeout(function(){if(!root.contains(document.activeElement)||document.activeElement===document.body)root.focus({preventScroll:true});},0);});
} else window.addEventListener('keydown',function(e){if(onKey(e))e.stopPropagation();},true);

var writing=MI_WRITING.install({host,plain:PLAIN,hosted:root.dataset.host==='confluence',connection:moduleConnection,toast,update:updateRequest,reopen:openItem,
 appendJournal(jr,body){
  const day=jr.dataset.day,lines=S.jr[day],start=lines.length;
  for(const t of body.split(/\r?\n/))lines.push({uid:MI_NOTE.id(),d:0,b:0,m:'',t});
  jRefresh(jr,start,0);jAfter(day);
 }});
var requestStore=MI_STORE.requests=miRequestStore(MI_STORE,toast);
async function updateRequest(row,patch){
 if(row.ownerKey&&Object.hasOwn(patch,'who')&&patch.who!==row.who)patch={...patch,ownerKey:''};
 if(row.page){
  const saved=await requestStore.update(row,patch);
  Object.assign(row,patch,{page:saved.page});
 }else{
  if(S.extraReq.includes(row))LS.set('req',(LS.get('req',[])||[]).map(r=>r.id===row.id?{...r,...patch}:r));
  else MI_HISTORY.request(row,{...row,...patch});
  Object.assign(row,patch);
 }
}
var modules=MI_MODULES.mount(VIEWS,{
 structureSource:{
  me:function(){return meOf()[0];},prefs:LS,
  requests:function(){return S.extraReq.concat(PLAIN?[]:D.requests);},todos:function(){return S.todos;},
  demos:function(){return PLAIN?[]:stItems().filter(x=>['이슈','설비사','평가'].includes(x.kind));},
  part:function(who){return (D.people[who]||{}).part||'';},
  productKey:function(pid){return D.uid&&D.uid.p[pid]||'';},
  async updateStep(pid,key,patch,expected){
   if(!canEditProduct())throw Error('제품을 불러오는 중이에요');
   await saveChain;
   if(productError)throw Error(productError);
   var online=MI_STORE.s.mode==='online',revision=productRevision;
   var version=online?(await MI_STORE.propGet('mi.data.idx')).n:undefined;
   var data=await MI_IMPORT.load(MI_STORE),p=data&&data.prods.find(p=>MI_IMPORT.routeId(p)===pid);
   var row=p&&p.steps.find(s=>s.key===key);
   if(!row)throw Error('스텝을 찾지 못했어요');
   var fields={name:1,stage:4,who:5};
   if(revision!==productRevision||Object.keys(patch).some(f=>row.r[fields[f]]!==expected[f]))throw Error('스텝이 변경됐어요. 새로고침 후 다시 시도해 주세요');
   Object.keys(patch).forEach(f=>{row.r[fields[f]]=patch[f];});
   if('who' in patch&&row.owners)MI_STEP_CARD.assign(row,new Map());
   const result=await MI_IMPORT.save(MI_STORE,data,version);
   if(result&&typeof result==='object')data=result;
   if(revision===productRevision){DATA=data;MI_IMPORT.apply(D,DATA);impAfterApply();MI_IMPORT.localSet(DATA);}
  },
  updateRequest,
  async updateTodo(row,patch){
   Object.assign(row,patch);
   if('done' in patch)Object.values(S.jr).flat().filter(l=>l.t.includes(row.id)).forEach(l=>{l.m=row.done?'done':'todo';});
   jLocal();
   if(MI_STORE.s.draftError)throw Error(MI_STORE.s.draftError);
   if(MI_STORE.s.mode==='online'&&!await MI_STORE.push())throw Error(MI_STORE.s.saved);
  }
 },
 plain:PLAIN,lens:function(){return S.lens;},esc:esc,icon:I,A:A,go:go,render:render,
 openSheet:openSheet,closeSheet:closeSheet,openModal:openModal,closeModal:closeModal,toast:toast,
 myRequests:function(){return S.extraReq.concat(D.requests).filter(function(r){
  if(r.requesterKey)return r.requesterKey===MI_STORE.s.user;
  return PLAIN?(root.getAttribute('data-host')!=='confluence'&&r.from==='나'):(r.from==='최TD'||r.from==='나');
 });},
 prod:prod,pt:pt,pts:pts,products:function(){return D.products.slice();},
 hosted:root.getAttribute('data-host')==='confluence',connection:moduleConnection
});
var screenUI=miScreenSettings({S,LS,WG,LENS,plainLens,WDEF,modules,plain:PLAIN,connection:moduleConnection,root,esc,render,modal:el.modal,openModal,closeModal,closePop,closePal,toast,mh,go,lay,lensStart,copy:copyText,
 firstProduct:()=>D.products.length?'product/'+D.products[0].id:'today'});
/* 가져온 데이터(엑셀) 먼저 얹기 */
try{var d0=!hostedCache&&MI_IMPORT.localGet();if(d0&&d0.prods&&d0.prods.length){DATA=d0;MI_IMPORT.apply(D,d0);impAfterApply();}}catch(e){}
var requestListReady=false,requestListStarted=false,narrowNav=matchMedia('(max-width:900px)');
function requestListIfVisible(){
 if(!requestListReady||requestListStarted)return;
 var needsRows=['requests','td','structure','mod-structure','mod-requester'].includes(S.view);
 if(!needsRows&&(root.classList.contains('collapsed')||narrowNav.matches))return;
 requestListStarted=true;
 requestStore.load().then(function(rows){
  for(const r of rows){var u=D.byUid[r.sk]||D.byUid[r.pk];if(u){r.p=u.p;if(u.s)r.s=u.s;}}
  var ids=new Set(rows.map(r=>r.id));
  S.extraReq=rows.sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))).concat(S.extraReq.filter(r=>!ids.has(r.id)&&/^R-L/.test(r.id)));
  if(['requests','td','structure','mod-structure','mod-requester'].includes(S.view))render(true);
  else {
   var count=el.side.querySelector('[data-a="go:requests"] .cn');
   if(count)count.textContent=D.requests.concat(S.extraReq).filter(r=>r.stage<4).length;
  }
  const linked=/^#\/(?:item|k)\/(R-\d+)$/.exec(location.hash);
  if(linked&&!S.sheet&&S.view==='requests'&&ids.has(linked[1]))openItem(linked[1]);
 }).catch(function(e){requestListStarted=false;MI_STORE.s.saved='요청 불러오기 실패 · '+e.message;var badge=host.querySelector('.mode');if(badge)badge.innerHTML=modeHTML();});
}
narrowNav.addEventListener('change',requestListIfVisible);
/* 시작 */
route();
/* 저장소 연결: Confluence 페이지 안에서만 (단독 목업은 로컬 모드) */
(function(){
 var ST=MI_STORE;
 try{var rq=LS.get('req',null);if(rq&&rq.length){S.extraReq=rq.filter(r=>!r.questionMode||r.questionMode===(PLAIN?'plain':'demo')).concat(S.extraReq);render(true);}}catch(e){}
 ST.on(function(){var m=host.querySelector('.mode');if(m)m.innerHTML=modeHTML();});
 if(root.getAttribute('data-host')!=='confluence')return;
 let hydrated=false;
 const initial=initialCopy;
 const editing=()=>gridEdit||composingNote||el.modal.classList.contains('on')||
  !!document.activeElement?.closest('.content input,.content textarea,.content [contenteditable="true"]');
 function showProduct(value){
  DATA=value;MI_IMPORT.apply(D,impCurData());impAfterApply();
  if(editing())return;
  if(!gridEdit&&(!location.hash||/^#\/(product|step)\//.test(location.hash)))route();else render(true);
 }
 const warm=productCopy.then(data=>{
  if(!data||!MI_CACHE.current(initial,'products')||productRevision||gridEdit)return;
  const user=MI_CACHE.hostUser(),key='mi4.productDraft.'+ST.pageId()+'.'+encodeURIComponent(user);
  const pending=JSON.parse(localStorage.getItem(key));
  hydrated=true;showProduct(pending?.draft||pending||data);
 }).catch(()=>{});
 connecting.then(async function(ok){
  moduleConnected(ok);
  const groupLoad=ok&&loadGroups(ST.s.userGroups).then(refreshGroupForm).catch(e=>console.warn('사용자 그룹 읽기 실패',e.message));
  var prop=ST.s.versionAudience;
  if(ok&&Array.isArray(prop?.value)&&prop.version){
   audienceOwner=viewer();audience={n:prop.version.number,v:prop.value.filter(v=>typeof v==='string')};
   var mode=host.querySelector('.mode');if(mode)mode.innerHTML=modeHTML();
  }else if(ok&&prop!=null){
   loadAudience().catch(e=>console.warn('버전 대상 읽기 실패',e.status));
  }
  await warm;
  if(!ok){
   if(ST.s.cacheDenied&&hydrated){MI_IMPORT.forget();showProduct(null);}
   productReady=!ST.s.cacheDenied&&!!MI_CACHE.owner();
   if(productReady){
    const draft=JSON.parse(localStorage.getItem(draftKey()));
    const edit=draft?.draft||draft||MI_IMPORT.localGet(true);if(edit)showProduct(edit);
   }
   return;
  }
  if(!initial.owner||initial.owner!==MI_CACHE.owner()){
   if(hydrated){MI_IMPORT.forget();showProduct(null);}
   await MI_IMPORT.warm(MI_CACHE.ticket());
  }
  var draft=JSON.parse(localStorage.getItem(draftKey()));
  return MI_IMPORT.load(ST,true,draft).then(function(remote){
   if(productRevision)return;
   productReady=true;
   var previous=DATA;
   DATA=draft?(draft.draft||draft):remote;
   if(DATA||PLAIN){
    if(DATA!==previous){MI_IMPORT.apply(D,impCurData());impAfterApply();}
    if(draft)productMessage('서버에 반영되지 않은 제품 편집을 복원했어요 · 제품 화면에서 저장 재시도');
    if(!editing()){if(!location.hash||/^#\/(product|step)\//.test(location.hash))route();else render(true);}
   }
   if(!remote&&!draft)MI_IMPORT.localSet(null);
  }).catch(function(e){
   if(hydrated&&!draft&&!productRevision&&(MI_CACHE.denied(e.status)||!MI_CACHE.current(initial,'products'))){MI_IMPORT.forget();showProduct(null);}
   productMessage('제품 불러오기 실패 · '+e.message);
  }).then(function(){return ST.pull();}).then(function(ch){
   if(ch&&!editing()&&!journalTouched&&!productRevision&&!sessionStorage.getItem('mi4.rl')){sessionStorage.setItem('mi4.rl','1');MI_STORE.s.reloading=true;location.reload();return;}
   sessionStorage.removeItem('mi4.rl');
   if(waitingPreferences){
    waitingPreferences=false;
    if(!editing()){
     S.lens=qs.get('lens')||LS.get('lens',S.lens);S.theme=qs.get('theme')||LS.get('theme',S.theme);
     S.density=qs.get('density')||LS.get('density',S.density);S.stG=LS.get('stG',S.stG);
    }
   }
   if(!hadPersonal&&!journalTouched&&!editing()&&personalVisible())ST.applyNotes(Object.fromEntries(['jr','todos','tseq','noteTree'].map(k=>[k,localStorage.getItem('mi4.'+k)])),true);
   groupLoad.then(applyGroupLens);
   obsidian.start();requestListReady=true;requestListIfVisible();jImgSync();MI_IMPORT.scheduleMigration(ST);
   if(ST.s.canUpdate)miAutoMigrate(ST,requestStore);
  });
 }).catch(function(e){ST.s.saved='불러오기 실패 · '+e.message;var badge=host.querySelector('.mode');if(badge)badge.innerHTML=modeHTML();});
})();

var demo=qs.get('demo');
if(demo){setTimeout(function(){
 if(demo==='palette'){openPal();var q=host.querySelector('#mi-pq');q.value='3150';palList('3150');}
 else if(demo==='capture')act('capture');
 else if(demo==='tip'){var t=host.querySelector('.term[data-t="DF"]');if(t)t.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));}
 else if(demo==='lens'){var b=host.querySelector('[data-a="lensmenu"]');act('lensmenu',b);}
 else if(demo==='weekly')weeklyModal();
 else if(demo==='nudge')act('nudge:V-0116');
 else if(demo==='wedit')act('wedit');
 else if(demo==='case')openCase('DC-0231');
 else if(demo==='lb'){openCase('DC-0219');openLB('DC-0219',3);}
},450);}
})();
