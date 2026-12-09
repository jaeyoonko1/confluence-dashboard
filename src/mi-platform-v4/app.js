/* MI 플랫폼 v4 목업 · 화면과 상호작용 (합성 데이터, 저장하지 않음) */
(function(){
'use strict';
var root=document.getElementById('mi'); if(!root||root.getAttribute('data-ready')) return; root.setAttribute('data-ready','1');
var D=MI_DATA;
var LS={get:function(k,d){try{var v=localStorage.getItem('mi4.'+k);return v==null?d:JSON.parse(v);}catch(e){return d;}},set:function(k,v){try{localStorage.setItem('mi4.'+k,JSON.stringify(v));}catch(e){}}};
var qs=new URLSearchParams(location.search);
var prefersDark=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches;
var S={view:'today',arg:null,lens:qs.get('lens')||LS.get('lens','work'),theme:qs.get('theme')||LS.get('theme',prefersDark?'dark':'light'),
  done:{},snooze:{},resolved:{},stageAdj:{},prodF:'all',stepTab:'his',prpTo:3,prpOnly:false,issP:'전체',issC:'전체',issS:'열림',
  evF:'전체',knTy:'전체',ovScope:'그룹 전체',openPath:'optics',stallOpen:false,extraKnow:[],extraReq:[],digest:{},lessonDone:{},chk:{0:1,1:1},vWait:{},issSt:{},evRes:{},asked:false,sheet:null};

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
 kbd:'<rect x="2.8" y="6" width="18.4" height="12" rx="2.4"/><path d="M6.5 10h.01M10 10h.01M13.8 10h.01M17.5 10h.01M8 14h8"/>'
};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function I(n){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(IC[n]||'')+'</svg>';}
function A(a){return ' data-a="'+esc(a)+'"';}
function av(n,lg){var p=D.people[n]||{c:'#8e8e93'};return '<span class="av'+(lg?' lg':'')+'" style="background:'+p.c+'" title="'+esc(n)+'">'+esc(String(n).charAt(0))+'</span>';}
var KT={req:['t-req','req'],set:['t-set','set'],iss:['t-iss','iss'],ven:['t-ven','ven'],evl:['t-evl','evl'],know:['t-know','know'],chg:['t-chg','chg'],data:['t-data','data'],learn:['t-learn','learn'],ai:['t-evl','spark'],tool:['t-ven','tool']};
function tile(k,sm){var t=KT[k]||KT.req;return '<span class="tile '+t[0]+(sm?' sm':'')+'">'+I(t[1])+'</span>';}
function chip(t,c,dot){return '<span class="chip '+(c||'')+'">'+(dot?'<i></i>':'')+esc(t)+'</span>';}
var STN={red:['위험','c-red'],orange:['주의','c-orange'],green:['정상','c-green']};
function stChip(st){var s=STN[st]||STN.green;return chip(s[0],s[1],true);}
function term(k,label){return '<span class="term" data-t="'+esc(k)+'">'+esc(label||k)+'</span>';}
function bar(pct,cls,plan){return '<div class="bar '+(cls||'')+'"><i data-w="'+pct+'"></i>'+(plan!=null?'<b style="left:'+plan+'%" title="계획 '+plan+'%"></b>':'')+'</div>';}
function stg(n,cls){var h='<span class="stg '+(cls||'')+'">';for(var i=0;i<6;i++)h+='<i class="'+(i<=n?'on':'')+'"></i>';return h+'</span>';}

/* ── 지도 계산 ── */
function ptObj(pid,r){var key=pid+'/'+r[0];var stage=Math.min(5,r[4]+(S.stageAdj[key]||0));var st=r[8]||'';if(key==='HBM4-A/2160'&&S.resolved['C-0057'])st='';
  if(st==='orange'&&key==='HBM4-A/3150'&&stage>=4)st='';return {pid:pid,code:r[0],name:r[1],m:r[2],mod:r[3],stage:stage,who:r[5],dd:r[6],ver:r[7],st:st,note:r[9]||'',key:key};}
function pts(pid){return D.P[pid].map(function(r){return ptObj(pid,r);});}
function pt(pid,code){var r=D.P[pid]&&D.P[pid].filter(function(x){return x[0]===code;})[0];return r?ptObj(pid,r):null;}
function prod(pid){return D.products.filter(function(p){return p.id===pid;})[0];}
function rate(pid){var a=pts(pid);var n=a.filter(function(p){return p.stage>=4;}).length;return {n:n,t:a.length,pct:Math.round(n*100/a.length)};}
function pstat(pid){var a=pts(pid),p=prod(pid),r=rate(pid),gap=p.plan-r.pct;
  if(a.some(function(x){return x.st==='red';})||gap>=20)return 'red';if(a.some(function(x){return x.st==='orange';})||gap>=10)return 'orange';return 'green';}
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

/* ── 오늘 큐 ── */
D.requests.push({id:'R-2401',p:'3DI-C',s:'2110',t:'3DI-C 초기 셋업 샘플 요청 회신',type:'기타',from:'한TD',who:'김MI',due:'12/06',stage:2,eta:'회신 대기'});
var Q=[
 {k:'iss',id:'I-0409',t:'3150 오경보 급증 · PRP v4 검증',m:['HBM4-A','3150 광학 DF','공정 변경 뒤'],due:['오늘','c-orange'],act:['검증 시작','step:HBM4-A/3150/prp'],open:'step:HBM4-A/3150/his'},
 {k:'req',id:'R-2431',t:'W05 엣지 결함 증가 원인 회신',m:['HBM4-A','3150','최TD'],due:['12:00까지','c-red'],act:['회신 초안','reply:R-2431',1],open:'item:R-2431'},
 {k:'chg',id:'C-0057',t:'공정 변경 확인 · 2160 CMP 슬러리 변경',m:['HBM4-A','2160 광학 BF','정공정'],due:['26시간 지남','c-orange'],act:['영향 확인','chg:C-0057'],open:'chg:C-0057'},
 {k:'ven',id:'V-0116',t:'초점 맵 재생성 문의 · 응답 없음',m:['설비사 A','DF-02','레시피 지원'],due:['6일 대기','c-orange'],act:['독촉 메일','nudge:V-0116',1],open:'item:V-0116'},
 {k:'set',id:'S-0218',t:'3150 광학 DF 셋업 · 작성 → 검증',m:['HBM4-A','Lot 도착 12/13'],due:['D-3','c-orange'],act:['단계 올리기','bump:HBM4-A/3150'],open:'step:HBM4-A/3150/his'},
 {k:'evl',id:'E-0031',t:'신규 IR 검사기 데모 · 데이터 분석',m:['설비사 D','측정 2차 완료'],due:['금 마감','c-gray'],act:['열기','item:E-0031'],open:'item:E-0031'},
 {k:'know',id:'K-REVIEW',t:'지식 초안 검토 2건',m:['메신저 1','메일 1','AI 정리'],due:['AI','c-purple'],act:['검토','knowreview'],open:'knowreview'}
];
var STALL=[
 {k:'req',id:'R-2401',t:'3DI-C 초기 셋업 샘플 요청 회신',m:['3DI-C','2110','한TD'],due:['4일 멈춤','c-gray'],act:['열기','item:R-2401'],open:'item:R-2401'},
 {k:'know',id:'K-0141',t:'IR 보이드 SOP 재확인',m:['K-0141','연결된 PRP가 바뀜'],due:['5일 멈춤','c-gray'],act:['열기','kc:K-0141'],open:'kc:K-0141'}
];
function qLive(){return Q.filter(function(q){return !S.done[q.id]&&!S.snooze[q.id];});}

/* ── 리더 예외 ── */
function exceptions(){var x=[
 {id:'x1',lv:'red',t:'HB-TEST 1310 오버레이 · Lot D-2인데 레시피 작성 중',s:'설비사 B 패치(V-0118) 응답 8일 없음 · 담당 최계측',acts:[['에스컬레이션 초안','esc:V-0118','ai'],['스텝 보기','step:HB-TEST/1310/his']]},
 {id:'x2',lv:'red',t:'HB-TEST 1320 SAT · 설비 다운 3일째',s:'부품 12/11 입고 예정 · 대안: IR 보이드로 임시 판정 (K-0130 기준)',acts:[[S.resolved.alt?'대안 요청함':'대안 적용 요청','alt',S.resolved.alt?'done':''],['설비사 건','item:V-0121']]},
 {id:'x3',lv:'orange',t:'HBM4-A 3150 광학 DF · Lot D-3, 검증 전',s:'공정 변경 뒤 오경보 급증(I-0409) · PRP v4 초안 · 담당 김MI',acts:[['스텝 보기','step:HBM4-A/3150/his']]},
 {id:'x4',lv:'orange',t:'비파괴 파트 부하 128%',s:'윤본딩 열린 일 11건 (셋업 4 · 이슈 2 · 설비사 2 · 평가 1 · 요청 2)',acts:[['일 넘기기','handoff']]},
 {id:'x5',lv:'orange',t:'E-0024 평가 56일 멈춤 · 결론 없음',s:'범프 3D 반복성 비교 · 샘플 부족으로 측정 2/3에서 멈춤',acts:[['종료 요청','evclose:E-0024'],['평가 보기','item:E-0024']]},
 {id:'x6',lv:'orange',t:'공정 변경 C-0057 · MI 확인 26시간 지남',s:'HBM4-A 2160 CMP 슬러리 변경 · 담당 김MI',acts:[[S.resolved.ping?'알림 보냄':'담당에게 알림','ping',S.resolved.ping?'done':'']]}
];
 return x.filter(function(e){if(e.id==='x6'&&S.resolved['C-0057'])return false;if(e.id==='x4'&&S.resolved.handoff)return false;if(e.id==='x5'&&S.resolved['E-0024'])return false;if(e.id==='x3'&&(pt('HBM4-A','3150').stage>=4))return false;return true;});}

/* ── 셸 ── */
var host=document.createElement('div');host.className='host';host.style.cssText='height:100%;position:relative';
host.innerHTML='<div class="app"><aside class="side" aria-label="탐색"></aside><main class="main"><div class="tb"></div><div class="content"></div></main></div>'+
 '<div class="scrim"></div><section class="sheet" role="dialog" aria-modal="true"></section><div class="mscrim"></div><div class="modal" role="dialog" aria-modal="true"></div>'+
 '<div class="pal" role="dialog"></div><div class="toast" role="status"></div><div class="tip"></div><div class="pop"></div>';
root.appendChild(host);
var $=function(s){return host.querySelector(s);};
var el={side:$('.side'),tb:$('.tb'),content:$('.content'),scrim:$('.scrim'),sheet:$('.sheet'),mscrim:$('.mscrim'),modal:$('.modal'),pal:$('.pal'),toast:$('.toast'),tip:$('.tip'),pop:$('.pop')};

function navItem(view,label,icon,cnt,hot){var cur=(S.view===view&&!S.arg)||(view.indexOf('/')>0&&S.view+'/'+S.arg===view);
  return '<button class="ni"'+A('go:'+view)+(cur?' aria-current="page"':'')+' title="'+esc(label)+'"><span class="ic">'+I(icon)+'</span><span class="lb ell">'+esc(label)+'</span>'+(cnt!==''&&cnt!=null?'<span class="cn'+(hot?' hot':'')+'">'+esc(cnt)+'</span>':'')+'</button>';}
function sideHTML(){
 var L=LENS[S.lens],h='';
 h+='<div class="brand"><span class="logo">'+I('layers')+'</span><div><b>MI 플랫폼</b><small>v4 목업 · 합성 데이터</small></div></div>';
 h+='<button class="lens"'+A('lensmenu')+' title="렌즈 바꾸기"><span class="lz" style="background:'+L.c+'"></span><span>렌즈</span><b class="ell">'+esc(L.n)+'</b><span class="sp"></span>'+I('down').replace('<svg','<svg style="width:13px;height:13px;color:var(--text-3)"')+'</button>';
 h+='<nav class="nav">';
 var drafts=D.know.concat(S.extraKnow).filter(function(k){return k.st==='초안';}).length;
 var it={today:['today','오늘','today',qLive().length],overview:['overview','개요','overview',''],req:['requests','요청','req',D.requests.concat(S.extraReq).filter(function(r){return r.stage<4;}).length],
  iss:['issues','이슈','iss',D.issues.filter(function(i){return (S.issSt[i.id]||i.st)!=='종결';}).length,true],ven:['vendor','설비사','ven',D.vendors.length,true],evl:['evals','평가','evl',3],
  know:['know','지식','know',drafts?'검토 '+drafts:''],learn:['learn','공부','learn','']};
 function sec(hd,keys){var s=hd?'<div class="nh">'+hd+'</div>':'';keys.forEach(function(k){var x=it[k];s+=navItem(x[0],x[1],x[2],x[3],x[4]);});return s;}
 if(S.lens==='req'){
  h+=sec('',[]) + navItem('td','내 제품 준비','layers','')+navItem('requests','내 요청','req',3)+navItem('know','자주 묻는 것','know','')+navItem('learn','공부','learn','');
 } else {
  var top=S.lens==='lead'?['overview','today']:S.lens==='learn'?['learn','today']:['today','overview'];
  var work=S.lens==='eval'?['evl','ven','iss','req']:S.lens==='setup'?['iss','ven','req','evl']:['req','iss','ven','evl'];
  var mem=S.lens==='learn'?['know']:['know','learn'];
  h+=sec('',top);
  h+='<div class="nh">제품</div>';
  D.products.forEach(function(p){var st=pstat(p.id),r=rate(p.id),cur=S.view==='product'&&S.arg===p.id;
   h+='<button class="ni"'+A('go:product/'+p.id)+(cur?' aria-current="page"':'')+' title="'+esc(p.id+' · 셋업률 '+r.pct+'%')+'"><span class="pd d-'+st+'"></span><span class="lb ell">'+esc(p.id)+'</span><span class="cn num">'+r.pct+'%</span></button>';});
  h+=sec('일',work)+sec('기억',mem);
 }
 var ME={learn:['박계측','계측 파트 · 3주차'],req:['최TD','HBM4-A TD'],lead:['이파트장','광학검사 파트장'],pl:['홍길동','HBM4-A MI PL']}[S.lens]||['김MI','광학검사 파트'];
 h+='</nav><div class="side-ft"><div class="me">'+av(ME[0],1)+'<div><b>'+ME[0]+'</b><small>'+ME[1]+'</small></div><span class="sp"></span><button class="ib"'+A('feedback')+' title="의견 남기기">'+I('feedback')+'</button></div>'+
  '<div class="mode"><i></i><span>빠른 모드 · 08:00 색인 · 합성 데이터</span></div></div>';
 return h;
}
function tbHTML(){
 var c='';
 if(S.view==='product')c='<button'+A('go:overview')+'>제품</button>'+I('chev').replace('<svg','<svg style="width:12px;height:12px"')+'<b>'+esc(S.arg)+'</b>';
 return '<button class="ib"'+A('collapse')+' title="사이드바 접기">'+I('side')+'</button><div class="crumb">'+c+'</div><span class="sp"></span>'+
  '<button class="search"'+A('palette')+' title="검색 또는 명령 (Ctrl+K)">'+I('search')+'<span>검색 또는 명령</span><span class="sp"></span><span class="kbd">Ctrl K</span></button>'+
  '<button class="ib"'+A('newmenu')+' title="새로 만들기 (N)">'+I('plus')+'</button>'+
  '<button class="ib"'+A('theme')+' title="라이트 · 다크">'+I(S.theme==='dark'?'sun':'moon')+'</button>'+
  '<button class="ib"'+A('appwin')+' title="앱 창으로 열기">'+I('win')+'</button>';
}
var lastView='';
function render(keep){
 root.setAttribute('data-theme',S.theme);
 var sc=el.content.scrollTop,same=keep||(lastView===S.view+'|'+S.arg);
 el.side.innerHTML=sideHTML();el.tb.innerHTML=tbHTML();
 el.content.innerHTML='<div class="view'+(same?' still':'')+'">'+(VIEWS[S.view]||VIEWS.today)(S.arg)+'</div>';
 if(same)el.content.scrollTop=sc;else el.content.scrollTop=0;
 lastView=S.view+'|'+S.arg;
 fillBars(el.content,same);
}
function fillBars(scope,now){var bs=scope.querySelectorAll('.bar>i[data-w]');var f=function(){for(var i=0;i<bs.length;i++)bs[i].style.width=bs[i].getAttribute('data-w')+'%';};
 if(now){for(var i=0;i<bs.length;i++){bs[i].style.transition='none';}f();requestAnimationFrame(function(){for(var i=0;i<bs.length;i++)bs[i].style.transition='';});}else requestAnimationFrame(function(){requestAnimationFrame(f);});
 var rs=scope.querySelectorAll('.ring .fg[data-o]');requestAnimationFrame(function(){requestAnimationFrame(function(){for(var j=0;j<rs.length;j++)rs[j].style.strokeDashoffset=rs[j].getAttribute('data-o');});});}
el.content.addEventListener('scroll',function(){el.tb.classList.toggle('scrolled',el.content.scrollTop>4);});

/* ── 라우팅 ── */
function go(path){var h='#/'+path;if(location.hash===h)route();else location.hash=h;}
function route(){
 var h=decodeURIComponent((location.hash||'').replace(/^#\/?/,'')).split('/');var v=h[0];
 if(v==='product'&&h[1]&&prod(h[1])){S.view='product';S.arg=h[1];}
 else if(v==='step'&&h[1]&&prod(h[1])){S.view='product';S.arg=h[1];render();openStep(h[1],h[2],h[3]);return;}
 else if((v==='item'||v==='k')&&h[1]){var ik=/^K-/.test(h[1])?'know':/^R-/.test(h[1])?'requests':/^I-/.test(h[1])?'issues':/^V-/.test(h[1])?'vendor':/^E-/.test(h[1])?'evals':null;
  if(ik){S.view=ik;S.arg=null;render();if(ik==='know'){if(D.know.concat(S.extraKnow).some(function(k){return k.id===h[1];}))openKnow(h[1]);}else if(findItem(h[1]))openItem(h[1]);return;}
  var st0=LENS[S.lens].start.split('/');S.view=st0[0];S.arg=st0[1]||null;}
 else if(VIEWS[v]&&v!=='product'){S.view=v;S.arg=null;}
 else {var st=LENS[S.lens].start.split('/');S.view=st[0];S.arg=st[1]||null;}
 closeSheet(true);render();
}
window.addEventListener('hashchange',route);

/* ══════════════ 화면 ══════════════ */
var VIEWS={};
function hd(t,p,acts){return '<div class="hd"><div><h1>'+t+'</h1>'+(p?'<p>'+p+'</p>':'')+'</div>'+(acts?'<div class="acts">'+acts+'</div>':'')+'</div>';}
function rowQ(q){var hv='<div class="hv"><button class="ib"'+A('snooze:'+q.id)+' title="내일로 미루기">'+I('clock')+'</button><button class="ib"'+A('pass:'+q.id)+' title="다른 사람에게 넘기기">'+I('arrow')+'</button><button class="ib"'+A('copylink:'+q.id)+' title="링크 복사">'+I('link')+'</button></div>';
 return '<div class="rw" tabindex="0"'+A(q.open)+'>'+tile(q.k)+'<div class="mn"><div class="tt"><span class="ell">'+esc(q.t)+'</span></div><div class="mt"><span class="mono">'+esc(q.id)+'</span>'+q.m.map(function(x){return '<span class="sep"></span><span>'+esc(x)+'</span>';}).join('')+'</div></div>'+
  hv+chip(q.due[0],q.due[1])+'<button class="btn sm'+(q.act[2]?' ai':'')+'"'+A(q.act[1])+'>'+(q.act[2]?I('spark'):'')+esc(q.act[0])+'</button></div>';}

VIEWS.today=function(){
 var live=qLive(),ov=4;
 var h=hd('오늘',esc(D.NOW.date)+' · 김MI · 광학검사 파트','<span class="chip c-blue">내 큐 '+live.length+'</span><span class="chip">밤사이 '+ov+'</span><button class="chip"'+A('stall')+'>멈춘 것 2</button>');
 // 일정
 var ev=[[8.5,9.25,'파트 회의','개요 화면으로 진행','gray','go:overview'],[9.5,11.5,'DF-03 셋업 슬롯','3150 PRP v4 검증','indigo','step:HBM4-A/3150/prp'],[13,14,'설비사 A 방문','V-0115 패치 v7.2.1','teal','item:V-0115'],[14.5,15.5,'E-0031 정리','IR 데모 데이터','purple','item:E-0031'],[16,17.5,'HBM4-A 주간 점검','TD 공동 · 셋업률 68%','gray','go:product/HBM4-A']];
 var x=function(t){return ((t-8)/10*100).toFixed(2)+'%';};
 var tl='<div class="tl">';for(var t=8;t<=18;t+=2)tl+='<div class="gl" style="left:'+x(t)+'"></div>';
 tl+='<div class="ax">';for(t=8;t<=18;t+=2)tl+='<span style="left:'+x(t)+'">'+(t<10?'0':'')+t+':00</span>';tl+='</div>';
 ev.forEach(function(e){var c=e[4]==='gray'?'var(--text-3)':'var(--'+e[4]+')',ct=e[4]==='gray'?'var(--text-2)':'var(--'+e[4]+'-t)';
  tl+='<div class="ev'+(e[1]<=D.NOW.h?' past':'')+'"'+(e[5]?A(e[5]):'')+' title="'+esc(e[2]+' · '+e[3])+'" style="left:calc('+x(e[0])+' + 2px);width:calc('+((e[1]-e[0])/10*100).toFixed(2)+'% - 4px);background:color-mix(in srgb,'+c+' 13%,var(--surface));color:'+ct+';box-shadow:inset 3px 0 0 '+c+'"><b>'+esc(e[2])+'</b><span>'+esc(e[3])+'</span></div>';});
 tl+='<div class="mk" style="left:'+x(12)+';background:var(--orange)"><span style="color:var(--orange-t)">12:00 R-2431 회신</span></div>';
 tl+='<div class="mk now" style="left:'+x(D.NOW.h)+'"><span>'+D.NOW.label+'</span></div></div>';
 h+='<div class="card" style="padding:14px 16px 10px;margin-bottom:16px"><div class="h2" style="padding-bottom:4px">오늘 일정<span class="t3">· 셋업 슬롯·방문·기한이 한 줄에</span><div class="acts"><button class="btn ghost sm"'+A('toast:개인 일정은 메일 캘린더와 연동됩니다 (3단계)')+'>캘린더 연결</button></div></div>'+tl+'</div>';
 // 내 큐
 var qh='<div class="card flush"><div class="h2" style="padding:10px 10px 4px">내 큐<span class="t3">· 급한 순: 기한 지남 → 오늘 기한 → 위험 스텝 → 상대가 기다림</span></div>';
 qh+=live.length?live.map(rowQ).join(''):'<div style="padding:28px;text-align:center" class="t3">오늘 큐를 다 비웠어요. 내일 할 일을 미리 볼까요?</div>';
 qh+='<button class="rw" style="min-height:40px;width:100%"'+A('stall')+'><span class="tile sm t-chg">'+I('clock')+'</span><div class="mn"><div class="tt" style="font-weight:500">3일 넘게 멈춘 것 2</div></div><span class="chev">'+I(S.stallOpen?'down':'chev')+'</span></button>';
 if(S.stallOpen)qh+=STALL.map(rowQ).join('');
 qh+='</div>';
 // 오른쪽
 var on=[['data','DATAS 경보 · DF-03','3150 결함 수 상한(120) 초과 3 Lot · 21:40','step:HBM4-A/3150/his'],['req','R-2431 답변 추가','최TD: 비교 Lot W03 추가 · 08:12','item:R-2431'],['know','새 지식 K-0156','Cu 돌출 높이와 DF 신호 상관 · 정광학','kc:K-0156'],['ai','AI 초안 2건','메신저 1 · 메일 1 → 검토 대기','knowreview']];
 var r='<div class="card flush"><div class="h2" style="padding:10px 10px 4px">밤사이 바뀐 것<span class="t3">· 어제 18:00 이후</span></div>'+on.map(function(o){return '<div class="rw"'+A(o[3])+' style="min-height:46px">'+tile(o[0],1)+'<div class="mn"><div class="tt" style="font-size:12.5px">'+esc(o[1])+'</div><div class="mt">'+esc(o[2])+'</div></div><span class="chev">'+I('chev')+'</span></div>';}).join('')+'</div>';
 var dg=[['msg','HBM4-A 공정방','정공정: 12/12 LOT-T018부터 CMP 시간 +5초','공정 변경으로','d1','✓ 공정 변경 C-0058로 등록 · 영향 2160·2170'],['mail','설비사 A 메일','V-0115 패치 v7.2.1 설치 13:00 확정','설비사 건에 붙이기','d2','✓ V-0115 이력에 붙였어요'],['msg','MI 광학방','이검사: 파장대 바꾼 뒤 초점 맵 다시 잡는 법','초안 보기','d3','']];
 r+='<div class="aib"><div class="ai-t">'+I('spark')+'소식 요약<span class="sp"></span><span class="t3" style="font-weight:500">단톡방 4 · 메일 12</span></div><p style="font-size:12.5px;margin:6px 0 8px;color:var(--text-2)">57건을 일 1 · 공정 변경 1 · 지식 1로 정리했어요. 나머지 54건은 공유·인사라 뺐어요.</p>'+
  dg.map(function(d){var done=S.digest[d[4]];return '<div class="row-f" style="padding:7px 0;border-top:1px solid var(--sep)"><span class="t3">'+I(d[0]).replace('<svg','<svg style="width:15px;height:15px"')+'</span><div style="flex:1;min-width:0"><div class="t3" style="font-size:11px">'+esc(d[1])+'</div><div class="ell" style="font-size:12.5px">'+esc(done&&d[5]?d[5]:d[2])+'</div></div>'+(done&&d[5]?'':'<button class="btn sm"'+A('digest:'+d[4])+'>'+esc(d[3])+'</button>')+'</div>';}).join('')+'</div>';
 r+='<div class="card"><div class="h2" style="padding-bottom:6px">오늘의 한 장<span class="sp"></span>'+chip('3분','c-green')+'</div>'+dfArt(120)+'<div style="font-size:13.5px;font-weight:650;margin:8px 0 4px">'+term('DF','암시야(DF)')+'는 왜 작은 돌기에 강할까?</div><p class="t2" style="font-size:12.5px">빛을 비스듬히 비추면 평평한 면에서 반사된 빛은 렌즈를 비켜 가고, 튀어나온 곳에서 흩어진 빛만 렌즈로 들어온다. 그래서 배경은 어둡고 작은 돌기는 별처럼 빛난다.</p><div class="row-f" style="margin-top:10px"><button class="btn sm"'+A('go:learn')+'>광학 첫걸음 4단원 이어서</button><button class="btn ghost sm"'+A('step:HBM4-A/3150/his')+'>우리 스텝에서 보기</button></div></div>';
 h+='<div class="grid g-21">'+qh+'<div class="stack">'+r+'</div></div>';
 return h;
};
function dfArt(hgt){return '<svg viewBox="0 0 320 '+hgt+'" style="width:100%;height:auto;stroke-width:1.6"><rect x="0" y="0" width="320" height="'+hgt+'" rx="10" fill="var(--fill)" stroke="none"/>'+
 '<path d="M20 '+(hgt-24)+'H300" stroke="var(--text-3)"/><path d="M150 '+(hgt-24)+'q6 -12 12 0" stroke="var(--text-2)" stroke-width="2"/>'+
 '<path d="M40 22 L146 '+(hgt-30)+'" stroke="var(--orange)" stroke-dasharray="4 4"/><path d="M178 '+(hgt-30)+' L282 22" stroke="var(--text-4)" stroke-dasharray="2 5"/>'+
 '<path d="M156 '+(hgt-36)+' L156 34M156 '+(hgt-36)+' L134 40M156 '+(hgt-36)+' L178 40" stroke="var(--purple)"/>'+
 '<rect x="130" y="16" width="52" height="14" rx="7" fill="var(--surface)" stroke="var(--sep-2)"/><text x="156" y="26.5" style="font-size:8.5px" text-anchor="middle" fill="var(--text-2)" stroke="none">렌즈</text>'+
 '<text x="36" y="16" style="font-size:9px" fill="var(--orange-t)" stroke="none">비스듬한 조명</text><text x="244" y="16" style="font-size:9px" fill="var(--text-3)" stroke="none">반사광은 비켜 감</text>'+
 '<text x="156" y="'+(hgt-9)+'" style="font-size:9px" text-anchor="middle" fill="var(--purple-t)" stroke="none">돌기에서 흩어진 빛만 렌즈로 들어옴</text><text x="22" y="'+(hgt-29)+'" style="font-size:8.5px" fill="var(--text-4)" stroke="none">웨이퍼 표면</text></svg>';}

VIEWS.overview=function(){
 var ex=exceptions(),nr=ex.filter(function(e){return e.lv==='red';}).length,no=ex.length-nr;
 var allP=0,badP=0;D.products.forEach(function(p){pts(p.id).forEach(function(x){allP++;if(x.st)badP++;});});
 var scopes=['그룹 전체','광학검사','계측','비파괴','분석·리뷰','설비'];
 var h=hd('개요','12월 10일 08:00 기준 · 색에 마우스를 올리면 판정 규칙이 보여요','<div class="seg">'+scopes.map(function(s){return '<button'+A('scope:'+s)+' aria-pressed="'+(S.ovScope===s)+'">'+s+'</button>';}).join('')+'</div><button class="btn pri"'+A('weekly')+'>'+I('doc')+'주간보고 초안</button>');
 h+='<div class="card" style="margin-bottom:16px;padding:18px 20px"><div class="hero"><span class="r num">위험 '+nr+'</span><span class="o num">주의 '+no+'</span><span class="g">나머지는 정상</span></div>'+
  '<div class="row-f" style="margin-top:8px;font-size:12.5px;color:var(--text-3);flex-wrap:wrap;gap:14px"><span>MI 포인트 <b class="num" style="color:var(--text)">'+allP+'</b>개 중 <b class="num" style="color:var(--text)">'+(allP-badP)+'</b>개 정상</span><span>설비 24대 중 22대 가동 (다운 1 · PM 1)</span><span>열린 이슈 7 (S1 2)</span><span>요청 회신 중앙값 0.8일</span></div></div>';
 // 제품 준비
 h+='<div class="card flush" style="margin-bottom:16px"><div class="h2" style="padding:10px 10px 2px">제품 준비<span class="t3">· 셋업률 대 계획(세로선) · 다음 마일스톤</span><div class="acts"><span class="t3" style="font-size:11.5px">'+chip('위험','c-red',1)+' '+chip('주의','c-orange',1)+' '+chip('정상','c-green',1)+'</span></div></div>';
 D.products.slice().sort(function(a,b){var o={red:0,orange:1,green:2};return o[pstat(a.id)]-o[pstat(b.id)]||a.dday-b.dday;}).forEach(function(p){var st=pstat(p.id),r=rate(p.id),gap=r.pct-p.plan,risk=pts(p.id).filter(function(x){return x.st;}).length;
  h+='<div class="pr"'+A('go:product/'+p.id)+' title="'+esc(st==='red'?'위험: Lot 도착 D-2 이내인데 PRP 연동 전인 스텝이 있음':st==='orange'?'주의: Lot 도착 D-5 이내 미준비 스텝 또는 확인 안 된 공정 변경이 있음':'정상: 위험·주의 조건 없음')+'"><span class="dot d-'+st+'"></span><div class="nm"><b>'+esc(p.id)+'</b><span>'+esc(p.type)+' · TD '+esc(p.td)+'</span></div>'+
   '<div class="ms">'+esc(p.next)+' <b class="num">D-'+p.dday+'</b><div class="t3" style="font-size:11.5px">'+esc(p.d)+'</div></div>'+
   '<div class="rt"><div class="lbl"><span><b class="num">'+r.pct+'%</b> · '+r.n+'/'+r.t+'</span><span class="num" style="color:'+(gap<0?(gap<=-10?'var(--red-t)':'var(--orange-t)'):'var(--green-t)')+'">계획 '+p.plan+'% · '+(gap>=0?'+':'')+gap+'%p</span></div>'+bar(r.pct,st,p.plan)+'</div>'+
   '<div>'+(risk?chip((st==='red'?'위험':'주의')+' 스텝 '+risk,st==='red'?'c-red':'c-orange'):chip('스텝 정상','c-green'))+'</div><span class="chev">'+I('chev')+'</span></div>';});
 h+='</div>';
 // 히트맵 + 예외
 var hm='<div class="card"><div class="h2">제품 × 공정 모듈<span class="t3">· 칸 숫자 = MI 포인트 수</span></div><div class="hm"><span></span>'+D.MODS.map(function(m){return '<span class="hh">'+m+'</span>';}).join('');
 D.products.forEach(function(p){var ht=heat(p.id);hm+='<span class="hp">'+esc(p.id)+'</span>';D.MODS.forEach(function(m){var c=ht[m];hm+='<span class="cell '+c.st+'"'+(c.st==='none'?'':A('go:product/'+p.id))+' title="'+esc(p.id+' · '+m+(c.st==='none'?' · MI 포인트 없음':' · '+c.n+'개 · '+(STN[c.st]||STN.green)[0]))+'">'+(c.n||'')+'</span>';});});
 hm+='</div><div class="row-f t3" style="font-size:11.5px;margin-top:12px;gap:12px"><span class="row-f" style="gap:5px"><span class="dot d-red"></span>위험</span><span class="row-f" style="gap:5px"><span class="dot d-orange"></span>주의</span><span class="row-f" style="gap:5px"><span class="dot d-green"></span>정상</span><span class="row-f" style="gap:5px"><span class="dot" style="background:repeating-linear-gradient(135deg,transparent 0 2px,var(--text-4) 2px 3px)"></span>해당 없음</span></div></div>';
 var exh='<div class="card flush"><div class="h2" style="padding:10px 10px 2px">리더가 볼 것<span class="t3">· 위험 먼저</span></div>'+(ex.length?ex.map(function(e,i){return '<div class="ex"><span class="no" style="background:var(--'+(e.lv==='red'?'red':'orange')+')">'+(i+1)+'</span><div class="tx"><b>'+esc(e.t)+'</b><span>'+esc(e.s)+'</span><div class="ac">'+e.acts.map(function(a){return '<button class="btn sm'+(a[2]==='ai'?' ai':'')+'"'+(a[2]==='done'?' disabled style="opacity:.6"':A(a[1]))+'>'+(a[2]==='ai'?I('spark'):a[2]==='done'?I('check'):'')+esc(a[0])+'</button>';}).join('')+'</div></div></div>';}).join(''):'<div class="t3" style="padding:20px">볼 것이 없어요. 모두 정상이에요.</div>')+'</div>';
 h+='<div class="grid g-2" style="margin-bottom:16px">'+hm+exh+'</div>';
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
 var p=prod(pid)||D.products[1];pid=p.id;var st=pstat(pid),r=rate(pid),all=pts(pid),me='김MI';
 var cnt=[0,0,0,0,0,0];all.forEach(function(x){cnt[x.stage]++;});
 var h=hd(esc(pid)+' <span style="vertical-align:middle;margin-left:6px">'+stChip(st)+'</span>',esc(p.type)+' · TD '+esc(p.td)+' · MI PL '+esc(p.pl)+' · 공정 '+p.steps+'스텝 중 MI 포인트 '+all.length+'개',
  '<button class="btn"'+A('toast:TD 공정 흐름 엑셀을 끌어다 놓으면 스텝이 갱신돼요 (1단계 구현)')+'>'+I('file')+'공정 흐름 가져오기</button><button class="btn"'+A('copylink:product/'+pid)+'>'+I('link')+'링크 복사</button>');
 // 마일스톤
 var ms=p.ms,n=ms.length,mh='<div style="position:relative;height:58px;margin:6px 8px 0"><div style="position:absolute;left:0;right:0;top:15px;height:2px;border-radius:2px;background:var(--fill-2)"></div><div style="position:absolute;left:0;width:'+(p.msAt?50:6)+'%;top:15px;height:2px;border-radius:2px;background:var(--blue)"></div>';
 mh+='<div style="position:absolute;left:'+(p.msAt?50:6)+'%;top:6px;transform:translateX(-50%);text-align:center"><span class="dot" style="width:12px;height:12px;background:var(--red);box-shadow:0 0 0 4px color-mix(in srgb,var(--red) 18%,transparent)"></span><div style="font-size:11px;font-weight:650;color:var(--red-t);margin-top:6px">오늘</div></div>';
 ms.forEach(function(m,i){var left=p.msAt&&i<p.msAt?20:(p.msAt?50:6)+(i-(p.msAt||0)+1)*((100-(p.msAt?50:6))/(n-(p.msAt||0)+0.3));var past=p.msAt&&i<p.msAt,nx=i===(p.msAt||0);
  mh+='<div style="position:absolute;left:'+left+'%;top:9px;transform:translateX(-50%);text-align:center;white-space:nowrap"><span class="dot" style="width:12px;height:12px;background:'+(past?'var(--green)':'var(--surface)')+';box-shadow:inset 0 0 0 2px '+(past?'var(--green)':nx?'var(--blue)':'var(--sep-2)')+'"></span><div style="font-size:12px;font-weight:'+(nx?650:500)+';margin-top:5px">'+esc(m[0])+'</div><div class="t3 num" style="font-size:11px">'+esc(m[1])+(nx?' · D-'+p.dday:'')+'</div></div>';});
 mh+='</div>';
 h+='<div class="card" style="margin-bottom:16px;padding:14px 18px 22px"><div class="h2" style="padding-bottom:6px">마일스톤<span class="t3">· 준비 기한 = 첫 Lot 도착 − 2영업일</span></div>'+mh+'</div>';
 // 셋업률 + 분포
 var gap=r.pct-p.plan;
 h+='<div class="grid g-21" style="margin-bottom:16px"><div class="card"><div class="h2">셋업률<span class="t3">· PRP 연동 이상 ÷ 필요한 MI 포인트</span></div><div class="row-f" style="align-items:flex-end;gap:16px;margin:2px 0 8px"><span class="bigpct">'+r.pct+'%</span><div style="padding-bottom:4px"><div class="num" style="font-weight:650;color:'+(gap<0?'var(--orange-t)':'var(--green-t)')+'">계획 '+p.plan+'% · '+(gap>=0?'+':'')+gap+'%p</div><div class="t3" style="font-size:12px">'+r.n+' / '+r.t+' · 다음 '+esc(p.next)+' 전 준비 예정 '+Math.min(r.t,r.n+Math.round((r.t-r.n)*.75))+'</div></div></div>'+burn(p,r.pct)+'</div>';
 var cols=['var(--text-4)','var(--gray)','var(--indigo)','var(--teal)','var(--blue)','var(--green)'];
 h+='<div class="card"><div class="h2">단계 분포</div><div style="display:flex;height:12px;border-radius:6px;overflow:hidden;gap:2px;margin:6px 0 14px">'+cnt.map(function(c,i){return c?'<span title="'+D.STAGES[i]+' '+c+'" style="flex:'+c+';background:'+cols[i]+'"></span>':'';}).join('')+'</div>'+
  cnt.map(function(c,i){return '<div class="row-f" style="padding:5px 0;font-size:12.5px"><span class="dot" style="background:'+cols[i]+'"></span><span class="t2">'+i+' '+D.STAGES[i]+'</span><span class="sp"></span><b class="num">'+c+'</b></div>';}).join('')+
  '<div class="t3" style="font-size:11.5px;margin-top:8px;padding-top:8px;border-top:1px solid var(--sep)">셋업 6단계: 계획 → 샘플 대기 → 레시피 작성 → 검증 → PRP 연동 → 안정(Lot 3개 무이슈)</div></div></div>';
 // 흐름
 var F=[['all','전체'],['risk','위험·주의'],['mine','내 담당']];
 var list=all.filter(function(x){return S.prodF==='all'||(S.prodF==='risk'&&x.st)||(S.prodF==='mine'&&x.who===me);});
 h+='<div class="card flush"><div class="h2" style="padding:10px 10px 0">공정 흐름<span class="t3">· 스텝을 누르면 스텝 카드</span><div class="acts"><div class="seg">'+F.map(function(f){return '<button'+A('prodf:'+f[0])+' aria-pressed="'+(S.prodF===f[0])+'">'+f[1]+'</button>';}).join('')+'</div></div></div>';
 h+='<div class="sr t3" style="min-height:30px;cursor:default;font-size:11px;font-weight:600;background:none"><span>스텝</span><span>이름</span><span>방식</span><span>단계</span><span>담당</span><span>Lot</span><span>상태</span><span class="pv">PRP</span></div>';
 D.MODS.forEach(function(m){var rows=list.filter(function(x){return x.mod===m;});if(!rows.length)return;var hm=heat(pid)[m];
  h+='<div class="mod"><div class="mod-h"><span class="dot d-'+(hm.st==='none'?'gray':hm.st)+'"></span>'+m+'<span class="t3">'+rows.length+'</span></div>';
  rows.forEach(function(x){var sc=x.st||(x.stage>=4?'green':'');
   h+='<div class="sr"'+A('step:'+pid+'/'+x.code+'/his')+'><span class="code">'+x.code+'</span><span class="nm ell">'+esc(x.name)+'</span><span>'+chip(x.m,'')+'</span><span class="stl">'+stg(x.stage,sc)+'<span class="ell">'+D.STAGES[x.stage]+'</span></span><span class="who">'+av(x.who)+'<span class="ell">'+esc(x.who)+'</span></span><span class="dd num"'+(x.st?' style="color:var(--'+x.st+'-t);font-weight:650"':'')+'>'+ddTxt(x.dd)+'</span><span>'+(x.st?chip(x.note||STN[x.st][0],x.st==='red'?'c-red':'c-orange'):x.note?chip(x.note,'c-gray'):'')+'</span><span class="pv mono t3">'+esc(x.ver)+'</span>'+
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
 h+='<div class="row-f" style="margin-bottom:14px;flex-wrap:wrap;gap:6px">'+ps.map(function(p){return '<button class="chip"'+A('issp:'+p)+' aria-pressed="'+(S.issP===p)+'">'+p+'</button>';}).join('')+'<span class="sp"></span><div class="seg">'+cats.map(function(c){return '<button'+A('issc:'+c)+' aria-pressed="'+(S.issC===c)+'">'+c+'</button>';}).join('')+'</div><div class="seg">'+['열림','전체'].map(function(c){return '<button'+A('isss:'+c)+' aria-pressed="'+(S.issS===c)+'">'+c+'</button>';}).join('')+'</div></div>';
 var items=open.concat(S.issS==='전체'?D.closed.map(function(c){return {id:c.id,p:c.p,s:c.s,t:c.t,cat:c.cat,sev:'—',st:'종결',who:'',age:c.w*7,closed:1};}):[]);
 items=items.filter(function(i){return (S.issP==='전체'||i.p===S.issP)&&(S.issC==='전체'||i.cat===S.issC)&&(S.issS==='전체'||i.st!=='종결');});
 var g={},order=[];items.forEach(function(i){var k=i.p+'/'+i.s;if(!g[k]){g[k]=[];order.push(k);}g[k].push(i);});
 order.sort(function(a,b){var s=function(k){return g[k].some(function(i){return i.sev==='S1';})?0:g[k].some(function(i){return i.sev==='S2';})?1:2;};return s(a)-s(b)||g[b].length-g[a].length;});
 var cc={'레시피':'c','설비':'a','공정 이상':'b','데이터':'d'};
 h+='<div class="row-f t3" style="font-size:11.5px;gap:12px;margin:0 2px 10px"><span>26주 이슈 띠:</span><span class="row-f" style="gap:4px"><span class="strip"><i class="c"></i></span>레시피</span><span class="row-f" style="gap:4px"><span class="strip"><i class="a"></i></span>설비</span><span class="row-f" style="gap:4px"><span class="strip"><i class="b"></i></span>공정 이상</span><span class="row-f" style="gap:4px"><span class="strip"><i class="d"></i></span>데이터</span></div>';
 order.forEach(function(k){var kp=k.split('/'),x=pt(kp[0],kp[1]),hist=D.issues.concat(D.closed).filter(function(i){return i.p===kp[0]&&i.s===kp[1];});
  var cells=[];for(var w=0;w<26;w++)cells.push('');hist.forEach(function(i){var wk=i.w!=null?i.w:Math.floor(i.age/7);var idx=25-Math.min(25,wk);cells[idx]=cc[i.cat]||'c';});
  h+='<div class="card flush" style="margin-bottom:12px"><div class="row-f" style="padding:10px 12px 6px;cursor:pointer"'+A('step:'+k+'/his')+'><span class="mono t3">'+esc(kp[1])+'</span><b style="font-size:13px">'+esc(kp[0])+' · '+esc(x?x.name:'')+'</b>'+(x?chip(x.m,''):'')+'<span class="sp"></span><span class="t3" style="font-size:11.5px">26주 '+hist.length+'건</span><span class="strip">'+cells.map(function(c){return '<i class="'+c+'"></i>';}).join('')+'</span></div>';
  g[k].forEach(function(i){var sevc=i.sev==='S1'?'c-red':i.sev==='S2'?'c-orange':'c-gray';
   h+='<div class="rw"'+A('item:'+i.id)+' style="min-height:44px">'+(i.closed?'<span class="tile sm t-chg">'+I('check')+'</span>':tile('iss',1))+'<div class="mn"><div class="tt" style="font-size:12.5px"><span class="mono t3" style="font-weight:500">'+i.id+'</span><span class="ell">'+esc(i.t)+'</span></div></div>'+(i.closed?'':chip(i.sev,sevc))+chip(i.cat,'')+chip(i.st,i.st==='종결'?'c-green':i.st==='열림'?'c-red':'c-blue')+(i.who?'<span class="row-f" style="gap:5px;font-size:12px;width:76px">'+av(i.who)+esc(i.who)+'</span>':'<span style="width:76px"></span>')+'<span class="t3 num" style="font-size:12px;width:52px;text-align:right">'+(i.closed?Math.round(i.age/7)+'주 전':i.age+'일째')+'</span><span class="chev">'+I('chev')+'</span></div>';});
  h+='</div>';});
 if(!order.length)h+='<div class="card t3" style="text-align:center;padding:30px">조건에 맞는 이슈가 없어요. <button class="btn ghost sm"'+A('issp:전체')+'>필터 지우기</button></div>';
 return h;
};

VIEWS.vendor=function(){
 var h=hd('설비사','열린 건 '+D.vendors.length+' · 5영업일 넘게 응답 대기 2 · 설비 24대 중 22대 가동','<button class="btn pri"'+A('newven')+'>'+I('plus')+'설비사 건</button>');
 h+='<div class="card" style="margin-bottom:16px;padding:12px 14px"><div class="h2" style="padding-bottom:8px">설비 상태<span class="t3">· 다운 설비는 영향받는 MI 포인트를 함께 표시</span></div><div class="row-f" style="flex-wrap:wrap;gap:6px">'+D.tools.map(function(t){var s=t[1];return '<span class="chip '+(s==='down'?'c-red':s==='pm'?'c-orange':'')+'" title="'+esc(t[0]+(s==='down'?' · 다운 · 영향 HB-TEST 1320, 1350':s==='pm'?' · PM 중 (12/12까지)':' · 가동'))+'"><i style="color:var(--'+(s==='down'?'red':s==='pm'?'orange':'green')+')"></i>'+t[0]+(s==='down'?' · 다운 · 영향 2':s==='pm'?' · PM':'')+'</span>';}).join('')+'</div></div>';
 var list='<div class="card flush"><div class="h2" style="padding:10px 10px 2px">열린 설비사 건<span class="t3">· 응답 대기 오래된 순</span></div>';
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
  h+='<div class="card click" style="margin-bottom:12px"'+A('item:'+e.id)+'><div class="row-f" style="gap:10px">'+tile('evl')+'<div style="flex:1;min-width:0"><div class="row-f"><b style="font-size:13.5px" class="ell">'+esc(e.t)+'</b>'+chip(e.res,rc[e.res])+'</div><div class="t3" style="font-size:12px;margin-top:2px"><span class="mono">'+e.id+'</span> · '+esc(e.v)+' · '+esc(e.who)+' · 마지막 활동 '+esc(e.last)+(e.due?' · '+esc(e.due):'')+'</div></div></div>'+
   '<div style="margin:14px 0 6px 38px"><div class="seg5 s6">'+e.stages.map(function(s,i){var c='';if(e.stop&&i===e.at)c='stop';else if(ended&&i<=e.at)c='end';else if(i<e.at||(i===e.at&&!e.stop&&e.res==='진행 중'))c='on';return '<i class="'+c+'"></i>';}).join('')+'</div><div class="seg5-l s6" style="margin-top:5px">'+e.stages.map(function(s,i){return '<span'+(i===e.at?' style="color:var(--'+(e.stop?'red':'text')+'-t,var(--text));font-weight:650"':'')+'>'+s+(i===e.at?(e.stop?' · 멈춤':ended?' · 끝':' · 지금'):'')+'</span>';}).join('')+'</div></div>'+
   '<div style="margin-left:38px;font-size:12.5px" class="t2">'+esc(e.note)+(e.next?'<div style="margin-top:4px"><span class="t3">이어서 하려면 · </span>'+esc(e.next)+'</div>':'')+(e.rep?'<div style="margin-top:4px"><span class="t3">보고서 · </span><span class="mono">'+e.rep+'</span></div>':'')+'</div>'+
   (e.stop?'<div class="row-f" style="margin:10px 0 0 38px"><button class="btn sm"'+A('evclose:'+e.id)+'>결론 쓰고 종료</button><button class="btn sm ghost"'+A('toast:'+e.id+' 이어서 하기: 담당에게 샘플 확보 일정을 물었어요')+'>이어서 하기</button></div>':'')+'</div>';});
 return h;
};

VIEWS.requests=function(){
 var all=S.extraReq.concat(D.requests);
 var h=hd(S.lens==='req'?'내 요청':'요청','열림 '+all.filter(function(r){return r.stage<4;}).length+' · 오늘 기한 1 · 단계: 새 요청 → 담당 배정 → 진행 → 회신 → 완료','<button class="btn pri"'+A('ask')+'>'+I('plus')+'문의하기</button>');
 h+='<div class="card flush">'+all.map(function(r){return '<div class="rw"'+A('item:'+r.id)+'>'+tile('req')+'<div class="mn"><div class="tt"><span class="ell">'+esc(r.t)+'</span></div><div class="mt"><span class="mono">'+r.id+'</span><span class="sep"></span>'+esc(r.p)+' '+esc(r.s)+'<span class="sep"></span>'+esc(r.type)+'<span class="sep"></span>'+esc(r.from)+' → '+esc(r.who)+'</div></div><div style="width:200px;flex:none"><div class="seg5">'+[0,1,2,3,4].map(function(i){return '<i class="'+(i<=r.stage?(r.stage===4?'end':'on'):'')+'"></i>';}).join('')+'</div><div class="t3 ell" style="font-size:11.5px;margin-top:4px">'+esc(r.eta)+'</div></div><span style="width:84px;flex:none;display:flex;justify-content:flex-end">'+chip(r.due,r.due.indexOf('오늘')===0?'c-red':'c-gray')+'</span><span class="chev">'+I('chev')+'</span></div>';}).join('')+'</div>';
 return h;
};

VIEWS.know=function(){
 var tys=['전체','디펙 노하우','트러블슈팅','매뉴얼','FAQ','결정 기록','검토 대기'];
 var all=S.extraKnow.concat(D.know);var dr=all.filter(function(k){return k.st==='초안';}).length;
 var h=hd(S.lens==='req'?'자주 묻는 것':'지식','게시 312 · 이번 주 +14 · 검토 대기 '+dr+' · 모든 카드는 스텝·설비·결함에 연결돼요','<button class="btn"'+A('interview')+'>'+I('msg')+'매뉴얼 인터뷰</button><button class="btn ai"'+A('capture')+'>'+I('spark')+'딸깍 캡처<span class="kbd" style="margin-left:4px">Ctrl ⇧ K</span></button>');
 h+='<div class="row-f" style="margin-bottom:14px"><div class="seg">'+tys.map(function(t){return '<button'+A('knty:'+t)+' aria-pressed="'+(S.knTy===t)+'">'+t+(t==='검토 대기'&&dr?' '+dr:'')+'</button>';}).join('')+'</div></div>';
 var list=all.filter(function(k){return S.knTy==='전체'||(S.knTy==='검토 대기'?k.st==='초안':k.ty===S.knTy);});
 var tc={'디펙 노하우':'c-yellow','트러블슈팅':'c-orange','매뉴얼':'c-blue','FAQ':'c-green','결정 기록':'c-indigo'};
 var cards='<div class="grid g-2">'+list.map(function(k){return '<div class="card click kc"'+A('kc:'+k.id)+'><div class="row-f">'+chip(k.ty,tc[k.ty])+(k.st==='초안'?chip('AI 초안 · 검토 대기','c-purple'):k.st==='재확인 필요'?chip('재확인 필요','c-orange'):'')+'<span class="sp"></span><span class="mono t3" style="font-size:11px">'+k.id+'</span></div><div class="kt">'+esc(k.t)+'</div><p>'+esc(k.s)+'</p><div class="row-f" style="flex-wrap:wrap;gap:4px">'+k.links.map(function(l){return chip(l,'c-gray');}).join('')+'</div><div class="kf">'+av(k.who==='그룹장'?'이파트장':k.who)+esc(k.who)+'<span>· 출처 '+esc(k.src)+'</span><span class="sp"></span>'+(k.st==='초안'?'':'<span>확인 '+esc(k.ok)+' · 도움 '+k.help+'</span>')+'</div></div>';}).join('')+'</div>';
 if(!list.length)cards='<div class="card t3" style="padding:30px;text-align:center">이 종류의 카드가 아직 없어요. <button class="btn ghost sm"'+A('capture')+'>딸깍 캡처로 만들기</button></div>';
 var tools=['DF-03','BF-02','IR-01','OVL-02','TTV-01','SAT-02','XR-01','SEM-01'],cov=[[2,2,1,0],[2,1,1,1],[2,2,0,0],[1,0,0,0],[2,2,1,2],[1,0,0,0],[2,1,0,0],[0,1,2,1]];
 var cv='<div class="card"><div class="h2">매뉴얼 커버리지<span class="sp"></span><b class="num" style="font-size:15px">42%</b></div><div class="cov"><span></span><span class="t3" style="text-align:center">셋업</span><span class="t3" style="text-align:center">점검</span><span class="t3" style="text-align:center">리뷰</span><span class="t3" style="text-align:center">데이터</span>'+tools.map(function(t,i){return '<span class="mono t2">'+t+'</span>'+cov[i].map(function(v){return '<span class="c'+(v===2?' y':v===1?' d':'')+'" title="'+(v===2?'매뉴얼 있음':v===1?'초안':'없음 · 인터뷰로 만들기')+'"></span>';}).join('');}).join('')+'</div><div class="row-f t3" style="font-size:11px;margin-top:10px;gap:10px"><span class="row-f" style="gap:4px"><span class="dot" style="background:color-mix(in srgb,var(--green) 55%,transparent)"></span>있음</span><span class="row-f" style="gap:4px"><span class="dot" style="background:color-mix(in srgb,var(--yellow) 55%,transparent)"></span>초안</span><span class="row-f" style="gap:4px"><span class="dot" style="background:var(--fill-2)"></span>없음</span><span class="sp"></span><button class="btn ghost sm"'+A('interview')+'>빈칸 인터뷰</button></div></div>';
 var faq='<div class="card"><div class="h2">많이 묻는 질문<span class="t3">· 매뉴얼 우선순위</span></div>'+[['오버레이 마크 인식이 안 될 때',14],['DF 임계값 정하는 기준',11],['SAT 보이드 판정 기준',9],['TTV 기준값 어디서 보나',7]].map(function(q){return '<div class="row-f" style="padding:6px 0;font-size:12.5px;border-bottom:1px solid var(--sep)"><span class="ell" style="flex:1">'+q[0]+'</span><span class="t3 num">'+q[1]+'회</span></div>';}).join('')+'</div>';
 return h+'<div class="grid g-21">'+cards+'<div class="stack">'+cv+faq+'</div></div>';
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
 var r=rate('HBM4-A');
 var h='<div class="row-f" style="margin:10px 0 0;padding:9px 12px;border-radius:10px;font-size:12px;background:color-mix(in srgb,var(--purple) 9%,transparent);color:var(--purple-t)">'+I('user').replace('<svg','<svg style="width:15px;height:15px"')+'요청자 화면 · 소속이 MI가 아닌 분에게는 이 화면이 열려요. MI는 렌즈에서 미리 볼 수 있어요.<span class="sp"></span><button class="btn sm"'+A('lens:work')+'>MI 화면으로</button></div>';
 h+=hd('최TD 님, 안녕하세요','HBM4-A 담당 TD · MI 준비 현황을 물어보지 않아도 여기서 바로 보여요','<button class="btn"'+A('change')+'>'+I('chg')+'공정 변경 알리기</button><button class="btn pri"'+A('ask')+'>'+I('plus')+'문의하기<span class="kbd" style="margin-left:4px;background:rgba(255,255,255,.2);color:#fff;box-shadow:none">N</span></button>');
 var up=[['3150','후면 표면 검사 (광학 DF)','12/12','12/13','빠듯해요','orange'],['3210','범프 높이 재기','12/15','12/18','여유 있어요','green'],['3230','리플로우 후 표면 검사','12/16','12/18','여유 있어요','green'],['3240','범프 브리지 X-ray','12/17','12/19','샘플 필요','orange'],['4210','본딩 후 X-ray','12/19','12/22','샘플 필요','orange']];
 var left='<div class="card"><div class="h2">HBM4-A MI 준비 현황<span class="t3">· 12월 10일 08:00</span></div><div class="row-f" style="gap:18px;align-items:center;margin:4px 0 14px"><span class="bigpct">'+r.pct+'%</span><div><div style="font-size:13px;font-weight:600">1차 스택 Lot(12/22) 전에 '+(r.t-2)+'/'+r.t+'개 준비 예정</div><div class="t3" style="font-size:12px">늦어질 수 있는 곳 2 · MI가 기다리는 것 2</div></div></div>'+
  '<div class="t3" style="font-size:11.5px;font-weight:600;padding:4px 0 6px">다가오는 스텝</div>'+up.map(function(u){return '<div class="row-f" style="padding:8px 0;border-top:1px solid var(--sep);font-size:12.5px"><span class="dot d-'+u[5]+'"></span><span class="mono t3" style="width:38px">'+u[0]+'</span><span style="flex:1" class="ell">'+u[1]+'</span><span class="t3 num" style="width:150px;text-align:right">준비 '+u[2]+' · Lot '+u[3]+'</span>'+chip(u[4],u[5]==='green'?'c-green':'c-orange')+'</div>';}).join('')+
  '<div style="margin-top:14px;padding:12px 14px;border-radius:10px;background:color-mix(in srgb,var(--orange) 9%,transparent)"><b style="font-size:12.5px;color:var(--orange-t)">MI가 기다리는 것</b>'+[['4210 본딩 후 X-ray','더미 스택 샘플 2개 · 12/15까지'],['3240 범프 브리지 X-ray','리플로우 테스트 웨이퍼 1장 · 12/16까지']].map(function(w){return '<div class="row-f" style="margin-top:8px;font-size:12.5px"><span style="flex:1">'+w[0]+' <span class="t3">· '+w[1]+'</span></span><button class="btn sm"'+A('toast:샘플 제공 일정을 MI 담당(윤본딩)에게 보냈어요')+'>일정 답하기</button></div>';}).join('')+'</div></div>';
 var mine=S.extraReq.concat(D.requests.filter(function(x){return x.from==='최TD';}));
 left+='<div class="card flush" style="margin-top:16px"><div class="h2" style="padding:10px 10px 2px">내 요청</div>'+mine.map(function(q){return '<div class="rq"'+A('item:'+q.id)+'><div class="row-f"><b style="font-size:13px" class="ell">'+esc(q.t)+'</b><span class="sp"></span>'+chip(q.due,q.due.indexOf('오늘')===0?'c-red':'c-gray')+'</div><div class="seg5">'+[0,1,2,3,4].map(function(i){return '<i class="'+(i<=q.stage?(q.stage===4?'end':'on'):'')+'"></i>';}).join('')+'</div><div class="seg5-l"><span>새 요청</span><span>담당 배정</span><span>진행</span><span>회신</span><span>완료</span></div><div class="t3" style="font-size:12px">'+esc(q.id)+' · 담당 '+esc(q.who)+' · '+esc(q.eta)+'</div></div>';}).join('')+'</div>';
 var right='<div class="card"><div class="h2">최근 회신</div><div style="font-size:12.5px"><b>R-2420 박막화 후 TTV 웨이퍼별 비교</b><p class="t2" style="margin-top:4px">W01~W12 모두 기준(±1.5µm) 안. W07만 1.3µm로 높아 다음 Lot에서 다시 봅니다. — 최계측</p><div class="row-f" style="margin-top:8px"><button class="btn sm"'+A('item:R-2420')+'>회신 보기</button></div></div></div>';
 right+='<div class="card"><div class="h2">자주 묻는 것</div>'+[['검사 결과는 어디서 보나요?','kc:K-0137'],['급한 요청은 어떻게 하나요?','toast:문의하기 3단계에서 급한 이유를 쓰면 담당이 순서를 조정해요'],['공정을 바꿀 때 왜 MI에 알려야 하나요?','toast:검사 레시피가 바뀐 표면에 맞춰져 있어서 알리지 않으면 오경보가 쏟아져요 (사례: I-0409)'],['TTV가 뭔가요?','kc:K-0137']].map(function(f){return '<button class="rw" style="min-height:38px;width:100%"'+A(f[1])+'><div class="mn"><div class="tt" style="font-weight:500;font-size:12.5px">'+f[0]+'</div></div><span class="chev">'+I('chev')+'</span></button>';}).join('')+'</div>';
 right+='<div class="card"><div class="h2">MI 연락</div><div class="row-f" style="font-size:12.5px;padding:4px 0">'+av('홍길동')+'<span>HBM4-A MI PL <b>홍길동</b></span></div><p class="t3" style="font-size:12px;margin-top:6px">단톡방 대신 문의하기로 남기면 진행이 여기 보이고, 담당이 바뀌어도 이어져요.</p></div>';
 return h+'<div class="grid g-21"><div>'+left+'</div><div class="stack">'+right+'</div></div>';
};

/* ══════════════ 시트 ══════════════ */
function openSheet(html){el.sheet.innerHTML=html;el.sheet.classList.add('on');el.scrim.classList.add('on');S.sheet=true;fillBars(el.sheet,false);var c=el.sheet.querySelector('.sh-b');if(c)c.scrollTop=0;}
function closeSheet(silent){el.sheet.classList.remove('on');el.scrim.classList.remove('on');S.sheet=null;}
function shTop(crumb,link,win){return '<div class="sh-top"><span class="t3 ell" style="font-size:12px;flex:1">'+crumb+'</span>'+(link?'<button class="ib"'+A('copylink:'+link)+' title="링크 복사">'+I('link')+'</button>':'')+(win?'<button class="ib"'+A('popout:'+win)+' title="새 창으로 열기">'+I('win')+'</button>':'')+'<button class="ib"'+A('closesheet')+' title="닫기 (Esc)">'+I('x')+'</button></div>';}
var EASY={
 'HBM4-A/3150':'웨이퍼 뒷면을 깎아 '+term('TSV')+' 구리 기둥 끝을 드러낸 직후('+term('Reveal','Backside Reveal')+')예요. 구리가 너무 튀어나오거나, 실리콘이 덜 깎여 남거나, 긁힌 자국이 있으면 다음 범프·본딩에서 불량이 돼요. '+term('DF','암시야(DF)')+' 검사로 표면의 작은 돌출과 파티클을 잡아요.',
 'HBM4-A/2160':'TSV에 구리를 채운 뒤 CMP로 표면을 평평하게 깎은 직후예요. 긁힘, 구리 잔여물, 얼룩이 남으면 위에 쌓는 막이 들떠요. '+term('BF','명시야(BF)')+' 검사로 패턴과 스크래치를 봐요.',
 'HB-TEST/1310':'위아래 웨이퍼를 붙인 직후예요. 두 웨이퍼의 구리 패드가 정확히 겹쳐야 전기가 통해요. '+term('오버레이')+' 계측으로 얼마나 어긋났는지 nm 단위로 재요.',
 'HB-TEST/1320':'붙인 웨이퍼 사이에 빈 공간(보이드)이 생기면 접합이 약해져요. '+term('SAT')+' 초음파 검사로 접합면 안쪽을 들여다봐요.',
 'HB-TEST/1110':'본딩 전에 구리 패드 표면을 CMP로 깎은 직후예요. 패드가 너무 오목하면('+term('디싱')+') 본딩 때 구리끼리 닿지 않아요. 그래서 nm 단위로 재요.',
 'HBM4-A/3110':'웨이퍼를 수십 µm까지 얇게 깎은 직후예요. 두께가 고르지 않으면('+term('TTV')+') 다음 Reveal에서 TSV가 고르게 드러나지 않아요.'
};
function openStep(pid,code,tab){
 var x=pt(pid,code);if(!x){toast('스텝을 찾지 못했어요');return;}
 if(tab)S.stepTab=tab;S.stepRef=pid+'/'+code;
 var rich=x.key==='HBM4-A/3150';
 var h='<div class="sh-h">'+shTop(esc(pid)+' › '+esc(x.mod)+' › '+esc(code),'step/'+pid+'/'+code,'step/'+pid+'/'+code+'/'+S.stepTab);
 h+='<div class="sh-t">'+esc(x.name)+' · '+esc(x.m)+'</div><div class="sh-m">'+av(x.who)+' '+esc(x.who)+'(정)'+(rich?' · '+av('정광학')+' 정광학(부) · 공정 정공정 · 설비 DF-03':' · 설비 그룹 '+esc(x.m))+'</div>';
 h+='<div class="steps">'+D.STAGES.map(function(s,i){return (i?'<span class="ln'+(i<=x.stage?' done':'')+'"></span>':'')+'<div class="s'+(i<x.stage?' done':i===x.stage?' cur':'')+'"><i>'+(i<x.stage?I('check').replace('<svg','<svg style="width:12px;height:12px;stroke-width:2.6"'):i)+'</i>'+s+'</div>';}).join('')+'</div>';
 var openIss=D.issues.filter(function(i){return i.p===pid&&i.s===code&&(S.issSt[i.id]||i.st)!=='종결';});
 h+='<div class="row-f" style="flex-wrap:wrap;gap:6px;margin:12px 0 4px">'+chip('Lot '+ddTxt(x.dd)+(rich?' · 12/13':''),x.st?(x.st==='red'?'c-red':'c-orange'):'c-gray')+(openIss.length?chip('열린 이슈 '+openIss.length,'c-orange'):chip('열린 이슈 없음','c-green'))+chip(rich?'PRP v3 사용 중 · v4 초안':'PRP '+x.ver,'c-blue')+(x.note&&!openIss.length?chip(x.note,'c-orange'):'')+'</div></div>';
 h+='<div class="sh-b"><div class="card" style="margin:10px 0 14px;background:var(--surface-2)"><div class="h2" style="padding-bottom:6px">'+I('bulb').replace('<svg','<svg style="width:15px;height:15px;color:var(--yellow-t)"')+'이 스텝이 하는 일<span class="t3">· 쉽게</span></div>'+(EASY[x.key]?'<p style="font-size:13px;line-height:1.7">'+EASY[x.key]+'</p><div class="t3" style="font-size:11px;margin-top:6px">AI 초안 → '+esc(x.who)+' 승인 · 12/01</div>':'<p class="t2" style="font-size:12.5px">이 스텝을 지난 웨이퍼를 '+esc(x.m)+'(으)로 확인해, 다음 공정으로 넘어가기 전에 이상을 걸러 내요. 쉬운 설명은 아직 승인 전이에요.</p><button class="btn sm ai" style="margin-top:8px"'+A('toast:AI가 스텝 이름·방식·연결된 지식으로 설명 초안을 만들어 담당에게 보냈어요')+'>'+I('spark')+'AI 초안 만들기</button>')+'</div>';
 var tabs=[['his','이력'],['prp','PRP'],['know','결함·지식'],['req','요청']];
 h+='<div class="seg" style="margin-bottom:12px">'+tabs.map(function(t){return '<button'+A('steptab:'+t[0])+' aria-pressed="'+(S.stepTab===t[0])+'">'+t[1]+'</button>';}).join('')+'</div>';
 h+='<div id="mi-steptab">'+stepTab(x,rich)+'</div></div>';
 h+='<div class="sh-f">'+(x.stage<5?'<button class="btn pri"'+A('bump:'+pid+'/'+code)+'>'+I('up')+'단계 올리기 → '+D.STAGES[x.stage+1]+'</button>':chip('안정 단계','c-green'))+'<button class="btn"'+A('newissue:'+pid+'/'+code)+'>'+I('iss')+'이슈 기록</button><button class="btn"'+A('capture')+'>'+I('know')+'지식 추가</button><span class="sp"></span><span class="t3" style="font-size:11.5px">'+(rich?'마지막 변경 12/09 김MI':'')+'</span></div>';
 openSheet(h);
}
function stepTab(x,rich){
 var t=S.stepTab;
 if(t==='his'){
  var ev=rich?D.history3150:[].concat(D.issues.filter(function(i){return i.p===x.pid&&i.s===x.code;}).map(function(i){return [i.open,'iss','이슈 '+i.id+' · '+i.sev,i.t+' · '+i.who,[],i.sev==='S1'];}),D.closed.filter(function(i){return i.p===x.pid&&i.s===x.code;}).map(function(i){return [i.w+'주 전','iss','이슈 '+i.id+' 종결',i.t,[]];}),x.stage>=4?[['10월','set','PRP '+x.ver+' 연동','담당 '+x.who,[]]]:[],[['9월','learn','셋업 시작','담당 '+x.who+' 지정',[]]]);
  var tm={set:'set',know:'know',iss:'iss',chg:'chg',req:'req',learn:'learn'};
  return '<div class="t3" style="font-size:11.5px;margin:0 0 6px">요청·이슈·PRP·공정 변경·지식을 시간순으로 함께 봐요'+(rich?' · <span style="color:var(--orange-t)">주황 = 원인 후보로 연결된 사건</span>':'')+'</div><div class="his">'+ev.map(function(e){return '<div class="e'+(e[5]?' hl':'')+'"><span class="d">'+esc(e[0])+'</span>'+tile(tm[e[1]]||'req',1)+'<div class="b"><b>'+esc(e[2])+'</b><span>'+esc(e[3])+'</span>'+(e[4]&&e[4].length?'<div class="lk">'+e[4].map(function(l){return '<button class="chip"'+A(/^K-/.test(l)?'kc:'+l:/^[IRVE]-/.test(l)?'item:'+l.split(' ')[0]:'toast:'+l)+'>'+esc(l)+'</button>';}).join('')+'</div>':'')+'</div></div>';}).join('')+'</div>';
 }
 if(t==='prp'){
  if(!rich)return '<div class="card" style="text-align:center;padding:26px"><div style="font-size:13.5px;font-weight:650">PRP 파라미터가 아직 입력 전이에요</div><p class="t3" style="font-size:12.5px;margin:6px 0 12px">설비에서 레시피를 내보낸 파일을 끌어다 놓거나, 같은 방식의 다른 제품 스텝에서 복사해 시작해요.</p><div class="row-f" style="justify-content:center"><button class="btn"'+A('toast:파일을 끌어다 놓으면 설비 모델별 파서가 파라미터를 채워요 (4단계)')+'>'+I('file')+'설비 파일 올리기</button><button class="btn pri"'+A('toast:HBM3E-B 같은 스텝의 PRP v6을 v1 초안으로 복사했어요')+'>'+I('copy')+'비슷한 스텝에서 복사</button></div></div>';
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
  if(!rich)return '<div class="t3" style="padding:18px 4px;font-size:12.5px">이 스텝에 연결된 결함·지식 카드가 아직 없어요. 이슈를 종결하거나 대화를 캡처하면 여기에 쌓여요. <button class="btn ghost sm"'+A('capture')+'>딸깍 캡처</button></div>';
  var df=[['C02 Cu 돌출',42],['C05 잔여 Si',23],['C01 파티클',18],['C07 스크래치',9],['기타',8]];
  return '<div class="grid g-2"><div class="card"><div class="h2">최근 30일 결함 Class</div>'+df.map(function(d){return '<div class="ld" style="grid-template-columns:90px 1fr 36px"><span class="t2">'+d[0]+'</span>'+bar(d[1]*2,'')+'<b>'+d[1]+'%</b></div>';}).join('')+'</div><div class="card"><div class="h2">같은 방식의 다른 제품</div><button class="rw" style="width:100%"'+A('toast:HBM3E-B 3150 광학 DF · PRP v6 · 안정 단계 (목업)')+'><div class="mn"><div class="tt">HBM3E-B 3150 · 광학 DF</div><div class="mt">PRP v6 · 안정 · 정광학</div></div><span class="chev">'+I('chev')+'</span></button><p class="t3" style="font-size:11.5px;margin-top:6px">새 제품 셋업 때 출발점으로 복사해요.</p></div></div>'+
   '<div class="h2" style="margin-top:14px">연결된 지식</div>'+D.know.filter(function(k){return k.links.some(function(l){return l.indexOf('3150')>=0;});}).map(function(k){return '<div class="rw"'+A('kc:'+k.id)+'>'+tile('know',1)+'<div class="mn"><div class="tt" style="font-size:12.5px">'+esc(k.t)+'</div><div class="mt">'+esc(k.ty)+' · '+esc(k.who)+' · 도움 '+k.help+'</div></div><span class="chev">'+I('chev')+'</span></div>';}).join('');
 }
 var rq=D.requests.filter(function(r){return r.p===x.pid&&r.s===x.code;});
 if(rich)rq=rq.concat([{id:'R-2377',t:'W12 스크래치 확인',from:'최TD',stage:4,eta:'11/21 회신 완료',due:'11/21'}]);
 return rq.length?rq.map(function(r){return '<div class="rw"'+A('item:'+r.id)+'>'+tile('req',1)+'<div class="mn"><div class="tt" style="font-size:12.5px">'+esc(r.t)+'</div><div class="mt"><span class="mono">'+r.id+'</span><span class="sep"></span>'+esc(r.from)+'<span class="sep"></span>'+esc(r.eta)+'</div></div>'+chip(r.stage>=4?'완료':'진행',r.stage>=4?'c-green':'c-blue')+'</div>';}).join(''):'<div class="t3" style="padding:18px 4px;font-size:12.5px">이 스텝에 들어온 요청이 없어요.</div>';
}

function findItem(id){var all=[].concat(D.issues.map(function(i){return ['iss',i];}),D.requests.concat(S.extraReq).map(function(i){return ['req',i];}),D.vendors.map(function(i){return ['ven',i];}),D.evals.map(function(i){return ['evl',i];}));
 for(var i=0;i<all.length;i++)if(all[i][1].id===id)return all[i];var c=D.closed.filter(function(x){return x.id===id;})[0];if(c)return ['iss',{id:c.id,p:c.p,s:c.s,t:c.t,cat:c.cat,sev:'—',st:'종결',who:'—',open:c.w+'주 전',age:c.w*7}];
 if(id==='R-2377')return ['req',{id:'R-2377',p:'HBM4-A',s:'3150',t:'W12 스크래치 확인',type:'결과 확인',from:'최TD',who:'김MI',due:'11/21',stage:4,eta:'11/21 회신 완료'}];
 if(/^I-0331|^I-0356/.test(id))return null;return null;}
function fieldRow(k,v){return '<dt>'+esc(k)+'</dt><dd>'+v+'</dd>';}
function openItem(id){
 var f=findItem(id);if(!f){toast(id+' 상세는 목업에 없어요');return;}var k=f[0],it=f[1],h='';
 if(k==='iss'){var st=S.issSt[it.id]||it.st,sim=D.closed.filter(function(c){return c.id!==it.id&&(c.s===it.s||(it.m&&D.P[c.p]&&pt(c.p,c.s)&&pt(c.p,c.s).m===it.m));}).slice(0,3);
  var det=it.id==='I-0409'?['결함 수 3.1배, 리뷰 120개 중 87%가 오경보','C-0052 Reveal Si 식각량 +0.4µm로 표면 밝기가 바뀜 (원인 후보)','PRP v4 초안: 임계값 28→35, 밝기 균일 영역 제외 필터 · 12/12 검증']:it.id==='I-0412'?['본딩 후 마크 인식 실패 23%','상부 웨이퍼 막질로 마크 대비 저하','조명 세기 +15%, 초점 -0.2µm로 4%까지 개선 · 근본 해결은 설비사 B 패치(V-0118)']:[it.t,'확인 중','—'];
  h='<div class="sh-h">'+shTop('이슈 · '+esc(it.p)+' '+esc(it.s),'item/'+it.id,'item/'+it.id)+'<div class="sh-t">'+esc(it.t)+'</div><div class="sh-m"><span class="mono">'+it.id+'</span> · '+chip(it.sev,it.sev==='S1'?'c-red':it.sev==='S2'?'c-orange':'c-gray')+chip(it.cat,'')+' · 열림 '+esc(it.open)+' · '+(it.who?av(it.who)+' '+esc(it.who):'')+'</div>';
  h+='<div class="seg" style="margin:14px 0 4px">'+['열림','조치 중','모니터링','종결'].map(function(s){return '<button'+A('issst:'+it.id+':'+s)+' aria-pressed="'+(st===s)+'">'+s+'</button>';}).join('')+'</div></div>';
  h+='<div class="sh-b"><dl class="fl" style="margin:12px 0 16px">'+fieldRow('스텝','<button class="chip"'+A('step:'+it.p+'/'+it.s+'/his')+'>'+esc(it.p)+' '+esc(it.s)+(it.m?' · '+esc(it.m):'')+'</button>')+fieldRow('증상',esc(det[0]))+fieldRow('원인',esc(det[1]))+fieldRow('조치',esc(det[2]))+(it.link?fieldRow('연결','<button class="chip"'+A('item:'+it.link)+'>'+esc(it.link)+'</button>'):'')+'</dl>';
  h+='<div class="h2">비슷한 과거 이슈<span class="t3">· 같은 스텝 → 같은 방식 순</span></div>'+(sim.length?sim.map(function(c){return '<div class="rw" style="min-height:42px"'+A('step:'+c.p+'/'+c.s+'/his')+'><span class="tile sm t-chg">'+I('check')+'</span><div class="mn"><div class="tt" style="font-size:12.5px"><span class="mono t3">'+c.id+'</span>'+esc(c.t)+'</div><div class="mt">'+esc(c.p)+' '+esc(c.s)+' · '+esc(c.cat)+' · '+c.w+'주 전 종결</div></div></div>';}).join(''):'<div class="t3" style="font-size:12.5px;padding:6px 2px">비슷한 이슈가 없어요.</div>')+'</div>';
  h+='<div class="sh-f"><button class="btn pri"'+A('issst:'+it.id+':종결')+'>'+I('check')+'종결</button><button class="btn"'+A('copylink:item/'+it.id)+'>'+I('link')+'링크 복사</button></div>';
 } else if(k==='req'){
  h='<div class="sh-h">'+shTop('요청 · '+esc(it.p)+' '+esc(it.s),'item/'+it.id,'item/'+it.id)+'<div class="sh-t">'+esc(it.t)+'</div><div class="sh-m"><span class="mono">'+it.id+'</span> · '+esc(it.type)+' · '+av(it.from)+' '+esc(it.from)+' → '+(it.who!=='—'?av(it.who)+' '+esc(it.who):'배정 전')+' · 기한 '+esc(it.due)+'</div>';
  h+='<div style="margin:14px 0 4px"><div class="seg5">'+[0,1,2,3,4].map(function(i){return '<i class="'+(i<=it.stage?(it.stage===4?'end':'on'):'')+'"></i>';}).join('')+'</div><div class="seg5-l" style="margin-top:4px"><span>새 요청</span><span>담당 배정</span><span>진행</span><span>회신</span><span>완료</span></div></div></div>';
  h+='<div class="sh-b"><dl class="fl" style="margin:12px 0 16px">'+fieldRow('스텝','<button class="chip"'+A('step:'+it.p+'/'+it.s+'/his')+'>'+esc(it.p)+' '+esc(it.s)+'</button>')+fieldRow('필요한 것','<div class="row-f" style="flex-wrap:wrap;gap:4px">'+chip('Defect map ✓','c-green')+chip('리뷰 이미지 ✓','c-green')+chip(it.id==='R-2431'?'비교 Lot W03 ✓ (08:12 추가)':'비교 Lot ✗','c-'+(it.id==='R-2431'?'green':'orange'))+'</div>')+fieldRow('설명',esc(it.id==='R-2431'?'W05에서 엣지 쪽 결함이 지난주 대비 많이 늘었습니다. 공정 문제인지 검사 쪽인지 내일 오전 공정 회의 전에 알고 싶습니다.':it.t))+fieldRow('예상',esc(it.eta))+'</dl>'+
   (it.id==='R-2431'?'<div class="aib"><div class="ai-t">'+I('spark')+'원인 후보 · 스텝 이력에서 찾음</div><p style="font-size:12.5px;margin-top:6px">12/03 공정 변경 C-0052(Reveal Si 식각량 +0.4µm) 다음 날부터 3150 DF 결함 수가 3.1배. 리뷰 결과 대부분 오경보(I-0409).</p></div>':'')+'</div>';
  h+='<div class="sh-f">'+(it.stage<4?'<button class="btn pri ai"'+A('reply:'+it.id)+'>'+I('spark')+'회신 초안</button>':'')+'<button class="btn"'+A('copylink:item/'+it.id)+'>'+I('link')+'링크 복사</button></div>';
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
function openKnow(id){var k=S.extraKnow.concat(D.know).filter(function(x){return x.id===id;})[0];if(!k){toast('카드를 찾지 못했어요');return;}
 var body={'K-0153':[['생김새','DF: 둘 다 밝은 점 · BF: 돌출은 원형 밝은 테두리, 잔여 Si는 어두운 띠'],['잘 나오는 스텝','HBM4-A 3150, HBM3E-B 3150'],['구분법','TSV 좌표와 겹치면 돌출, 겹치지 않고 띠 모양이면 잔여 Si'],['추천 설정','DF 경사 + BF 겹쳐 보기, 최소 크기 1.2µm']]}[id]||[['요약',k.s]];
 var h='<div class="sh-h">'+shTop('지식 · '+esc(k.ty),'item/'+k.id,'item/'+k.id)+'<div class="sh-t">'+esc(k.t)+'</div><div class="sh-m"><span class="mono">'+k.id+'</span> · '+esc(k.who)+' · 출처 '+esc(k.src)+(k.st==='초안'?' · '+chip('AI 초안 · 검토 대기','c-purple'):' · 확인 '+esc(k.ok)+' · 도움 '+k.help)+'</div></div>';
 h+='<div class="sh-b"><div class="row-f" style="flex-wrap:wrap;gap:4px;margin:12px 0">'+k.links.map(function(l){return '<button class="chip"'+A(linkAct(l))+'>'+esc(l)+'</button>';}).join('')+'</div>'+(k.st==='재확인 필요'?'<div style="padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--orange) 10%,transparent);font-size:12.5px;color:var(--orange-t);margin-bottom:12px">연결된 PRP(HBM4-A 2140 IR 보이드)가 v2로 바뀌었어요. 내용이 아직 맞는지 확인해 주세요.</div>':'')+'<dl class="fl">'+body.map(function(b){return fieldRow(b[0],esc(b[1]));}).join('')+'</dl><p class="t2" style="font-size:12.5px;margin-top:14px;line-height:1.7">'+esc(k.s)+'</p></div>';
 h+='<div class="sh-f">'+(k.st==='초안'?'<button class="btn pri"'+A('approve:'+k.id)+'>'+I('check')+'게시 승인</button>':k.st==='재확인 필요'?'<button class="btn pri"'+A('reconfirm:'+k.id)+'>'+I('check')+'아직 맞아요</button>':'<button class="btn"'+A('helpful:'+k.id)+'>도움 됐어요</button>')+'<button class="btn"'+A('copylink:k/'+k.id)+'>'+I('link')+'링크 복사</button><button class="btn ghost"'+A('toast:수정 제안을 작성자 '+k.who+'에게 보냈어요')+'>수정 제안</button></div>';
 openSheet(h);}

/* ══════════════ 모달 ══════════════ */
function openModal(html,after){el.modal.innerHTML=html;el.modal.classList.add('on');el.mscrim.classList.add('on');if(after)after(el.modal);var f=el.modal.querySelector('[autofocus]');if(f)setTimeout(function(){f.focus();},60);}
function closeModal(){el.modal.classList.remove('on');el.mscrim.classList.remove('on');}
function mh(title,sub,icon){return '<div class="m-h">'+(icon||'')+'<div style="flex:1"><b>'+title+'</b>'+(sub?'<div class="t3" style="font-size:12px">'+sub+'</div>':'')+'</div><button class="ib"'+A('closemodal')+'>'+I('x')+'</button></div>';}
var MAILS={
 'V-0116':{ko:'제목: [DF-02] 초점 맵 재생성 방법 문의(V-0116) 회신 요청\n\n설비사 A 담당자님께,\n\n12/02에 문의드린 DF-02 초점 맵 재생성 방법 건(V-0116) 진행 상황을 여쭙니다.\nDF-03에서는 파장대를 가시광으로 바꾼 뒤 초점 맵을 25점으로 다시 만들어 해결했지만, DF-02는 같은 방법에서 맵 저장 오류가 납니다(로그 첨부).\n\n12/13 Lot 도착 전에 DF-02를 백업 설비로 써야 해서, 12/11(금)까지 방법이나 방문 일정을 알려 주시면 감사하겠습니다.\n\n김MI 드림',
  en:'Subject: Follow-up on V-0116 — DF-02 focus map regeneration\n\nHello,\n\nI am following up on V-0116 (raised 12/02) about regenerating the focus map on DF-02.\nOn DF-03 we solved it by rebuilding a 25-point focus map after switching to the visible band, but DF-02 returns a map save error with the same procedure (log attached).\n\nWe need DF-02 as a backup tool before the lot arrives on 12/13. Could you share a procedure or a visit date by Friday 12/11?\n\nBest regards,\nKim MI'},
 'V-0118':{ko:'제목: [긴급] OVL-02 비대칭 마크 인식 패치(V-0118) 일정 확인 요청 — 12/14 첫 본딩 Lot\n\n설비사 B 영업·서비스 책임자님께 (참조: MI 그룹장)\n\n12/02 요청드린 비대칭 마크 인식 S/W 패치(V-0118)가 8영업일째 회신이 없습니다.\n12/14 HB-TEST 첫 본딩 Lot의 오버레이 전수 측정이 이 패치에 달려 있습니다. 현재 임시 조건으로 인식 실패를 23% → 4%까지 낮췄지만, 전수 측정 기준(1% 이하)에 못 미칩니다.\n\n12/11(금) 오전까지 ① 패치 제공 일정 ② 불가 시 대안(현장 엔지니어 지원)을 알려 주십시오.\n\n최계측 드림',
  en:'Subject: [Urgent] OVL-02 asymmetric mark recognition patch (V-0118) — first bonding lot 12/14\n\nHello (cc: MI group lead),\n\nWe have had no response for 8 business days on V-0118, the S/W patch for asymmetric mark recognition requested on 12/02.\nFull overlay measurement of the first HB-TEST bonding lot on 12/14 depends on this patch. Our workaround reduced recognition failures from 23% to 4%, still above the 1% requirement.\n\nPlease confirm by Friday 12/11 AM: (1) the patch delivery date, or (2) an alternative such as on-site engineer support.\n\nBest regards,\nChoi'}
};
function mailModal(id){var m=MAILS[id],lang=S.mailLang||'ko',isEsc=id==='V-0118';
 openModal(mh(isEsc?'에스컬레이션 메일 초안':'독촉 메일 초안',id+' 이력을 요약해 만들었어요 · 보내는 건 메일 프로그램에서',tile('ai'))+'<div class="m-b"><div class="row-f" style="margin-bottom:10px"><div class="seg"><button'+A('mlang:ko:'+id)+' aria-pressed="'+(lang==='ko')+'">한국어</button><button'+A('mlang:en:'+id)+' aria-pressed="'+(lang==='en')+'">English</button></div><span class="sp"></span>'+chip('AI 초안','c-purple')+'</div><textarea class="ta" style="min-height:250px" id="mi-mail">'+esc(m[lang])+'</textarea><div class="t3" style="font-size:11.5px;margin-top:8px">'+(isEsc?'확인할 것: 로그 첨부 · 수치(23% → 4%)는 12/09 기준 · 참조에 MI 그룹장':'확인할 것: DF-02 오류 로그 첨부 · 기한(12/11)이 Lot 일정과 맞는지')+'</div></div><div class="m-f"><button class="btn"'+A('copyta:mi-mail')+'>'+I('copy')+'복사</button><span class="sp"></span><button class="btn pri"'+A('sent:'+id)+'>보냈어요로 표시</button></div>');}
function replyModal(id){
 var txt='최TD님, LOT-T014 W05 엣지 결함 증가 건 회신드립니다.\n\n결론: 늘어난 결함의 대부분(약 80%)은 12/03 공정 변경(C-0052, Reveal Si 식각량 +0.4µm) 뒤 표면 밝기가 바뀌어 생긴 오경보로 보입니다. 실제 결함(Cu 돌출·잔여 Si)은 W03(변경 전)과 큰 차이가 없습니다.\n\n근거\n1. W05 리뷰 120개 중 96개(80%)가 오경보 — 리뷰 이미지 첨부\n2. 실제 결함 수 W03 14개 vs W05 17개\n3. Cu 돌출 높이(3160 계측)는 기준 안\n\n다음\nPRP v4(오경보 필터)를 12/12에 검증하고, 같은 웨이퍼로 다시 측정한 결과를 공유드리겠습니다.\n\n김MI 드림';
 openModal(mh('회신 초안 · '+id,'요청·스텝 이력·리뷰 결과로 만들었어요',tile('ai'))+'<div class="m-b"><div style="padding:9px 12px;border-radius:10px;background:color-mix(in srgb,var(--orange) 10%,transparent);color:var(--orange-t);font-size:12px;margin-bottom:10px">사람이 확인할 것: "80%"는 리뷰 120개 기준이에요. 결론 문장을 직접 확인해 주세요.</div><textarea class="ta" style="min-height:270px" id="mi-reply">'+esc(txt)+'</textarea></div><div class="m-f"><button class="btn"'+A('copyta:mi-reply')+'>'+I('copy')+'복사</button><span class="sp"></span><button class="btn pri"'+A('replied:'+id)+'>'+I('send')+'회신 저장 · 요청자에게 알림</button></div>');}
function weeklyModal(){var ex=exceptions();
 var txt='[광학검사 파트 주간보고 · 12/7~12/11]\n\n■ 이번 주 한 일\n· HBM4-A 셋업률 64% → 68% (PRP 연동 2: 3120, 3160)\n· DF 자동 분류 모델 m2.3 전 DF 설비 적용 완료 (E-0028 채택)\n· 이슈 종결 3건, 지식 카드 +14 (재사용 63회)\n\n■ 다음 주 할 일\n· HBM4-A 3150 PRP v4 검증·연동 (Lot 12/13 도착 전)\n· HB-TEST 첫 본딩 Lot(12/14) 오버레이·SAT 대응\n· E-0031 IR 검사기 데모 결론 (12/11)\n\n■ 이슈·요청 사항\n'+ex.map(function(e){return '· '+(e.lv==='red'?'[위험] ':'[주의] ')+e.t;}).join('\n')+'\n\n■ 숫자\n· 요청 회신 중앙값 0.8일 (목표 1일) · 설비사 응답 대기 5일 초과 2건';
 openModal(mh('주간보고 초안','이번 주 활동 이력에서 자동으로 만들었어요 · 문장만 다듬으세요',tile('ai'))+'<div class="m-b"><textarea class="ta" style="min-height:320px" id="mi-weekly">'+esc(txt)+'</textarea></div><div class="m-f"><button class="btn"'+A('copyta:mi-weekly')+'>'+I('copy')+'복사</button><span class="sp"></span><button class="btn pri"'+A('toast:주간보고 페이지를 만들었어요 · 60 사람/이파트장/주간보고/2026-12-2주')+'>Confluence 페이지로 만들기</button></div>');}
var CAPTXT='[MI 계측 단톡방] 12/09 16:42\n최계측: 1310 오버레이 마크 인식 실패 계속 나와요 23% 정도\n윤본딩: 본딩하고 나면 위쪽 웨이퍼 막 때문에 마크 대비가 확 떨어지더라고요\n최계측: 조명 세기 15% 올리고 초점 오프셋 -0.2 주니까 좀 나아짐\n최계측: 마크 템플릿도 본딩 후 이미지로 다시 등록했어요 → 4%까지 떨어짐\n이파트장: 오 좋네요 이거 정리 좀 해둡시다. 연락은 010-1234-5678로 주세요';
function captureModal(phase){
 phase=phase||1;var steps=['붙여넣기','AI 정리','확인·저장'];
 var top=mh('딸깍 캡처','메신저·메일 내용을 붙여넣으면 지식 카드 초안이 돼요',tile('ai'))+'<div class="row-f" style="padding:0 18px 6px;gap:6px">'+steps.map(function(s,i){return chip((i+1)+' '+s,i+1===phase?'c-purple':i+1<phase?'c-green':'c-gray');}).join('')+'</div>';
 if(phase===1)return openModal(top+'<div class="m-b"><div class="row-f" style="margin-bottom:8px"><div class="seg"><button aria-pressed="true">메신저</button><button'+A('toast:메일은 mi-kb 주소로 전달하거나 .eml 파일을 끌어다 놓아요')+' aria-pressed="false">메일</button><button'+A('toast:캡처 이미지는 첨부로 저장하고 글자는 사람이 확인해요')+' aria-pressed="false">이미지</button></div><span class="sp"></span><span class="t3" style="font-size:11.5px">원문은 저장하지 않고 링크만 남겨요</span></div><textarea class="ta" id="mi-cap" autofocus style="min-height:170px">'+esc(CAPTXT)+'</textarea></div><div class="m-f"><span class="t3" style="font-size:11.5px">전화번호·사번·고객사명은 저장 전에 가려요</span><span class="sp"></span><button class="btn pri ai"'+A('cap:2')+'>'+I('spark')+'AI로 정리</button></div>');
 if(phase===2){openModal(top+'<div class="m-b"><div class="aib"><div class="ai-t">'+I('spark')+'사내 LLM이 정리하는 중…</div><div class="t3" style="font-size:12px;margin-top:4px">증상·원인·조치 찾는 중 · 스텝·설비 연결 중 · 개인정보 가리는 중</div><div class="shim" style="width:92%"></div><div class="shim" style="width:76%"></div><div class="shim" style="width:84%"></div><div class="shim" style="width:58%"></div></div></div><div class="m-f"><span class="t3" style="font-size:11.5px">작업 큐 경유 · 보통 5~15초</span></div>');setTimeout(function(){if(el.modal.classList.contains('on'))captureModal(3);},1400);return;}
 openModal(top+'<div class="m-b"><dl class="fl"><dt>유형</dt><dd><div class="seg"><button aria-pressed="false">디펙 노하우</button><button aria-pressed="true">트러블슈팅</button><button aria-pressed="false">매뉴얼</button><button aria-pressed="false">FAQ</button></div></dd>'+
  '<dt>제목</dt><dd><input class="in" value="본딩 후 오버레이 마크 인식 실패 대응 (조명·초점·템플릿)"></dd><dt>증상</dt><dd><input class="in" value="HB-TEST 1310 오버레이 마크 인식 실패 23%"></dd><dt>원인</dt><dd><input class="in" value="본딩 후 상부 웨이퍼 막질로 마크 대비 저하"></dd><dt>조치</dt><dd><input class="in" value="조명 세기 +15%, 초점 오프셋 -0.2µm, 본딩 후 이미지로 마크 템플릿 재등록"></dd><dt>결과</dt><dd><input class="in" value="인식 실패 23% → 4%"></dd>'+
  '<dt>연결</dt><dd><div class="row-f" style="flex-wrap:wrap;gap:4px">'+chip('HB-TEST 1310','c-blue')+chip('OVL-02','c-blue')+chip('I-0412','c-blue')+'<button class="chip"'+A('toast:스텝·설비·결함·일 번호를 검색해 연결해요')+'>+ 연결</button></div></dd></dl>'+
  '<div style="margin-top:12px;display:grid;gap:8px"><div class="row-f" style="font-size:12px;padding:8px 10px;border-radius:9px;background:var(--fill)">'+I('check').replace('<svg','<svg style="width:15px;height:15px;color:var(--green)"')+'전화번호 1개를 가렸어요 · 원문은 단톡방 링크로만 남겨요</div><div class="row-f" style="font-size:12px;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,var(--orange) 10%,transparent);color:var(--orange-t)">'+I('iss').replace('<svg','<svg style="width:15px;height:15px"')+'확인 필요: 4%가 몇 Lot 기준인지 대화에 없어요</div><div class="row-f" style="font-size:12px;padding:8px 10px;border-radius:9px;background:var(--fill)">'+I('know').replace('<svg','<svg style="width:15px;height:15px;color:var(--yellow-t)"')+'비슷한 카드 K-0149 "오버레이 마크 인식 실패 시 1차 점검"<span class="sp"></span><button class="btn sm"'+A('capmerge')+'>합치기</button></div></div></div>'+
  '<div class="m-f"><button class="btn ghost"'+A('cap:1')+'>다시 정리</button><span class="sp"></span><span class="t3" style="font-size:11.5px">검토자: 이파트장</span><button class="btn pri"'+A('capsave')+'>'+I('check')+'초안으로 저장</button></div>');
}
function changeModal(){
 openModal(mh('공정 변경 알리기','1분이면 끝나요 · 영향받는 MI 포인트 담당에게 자동으로 확인 요청이 가요',tile('chg'))+'<div class="m-b"><dl class="fl"><dt>스텝</dt><dd><input class="in" id="mi-chs" placeholder="스텝 코드나 이름 (예: 2160, CMP)" autofocus value="2160"><div id="mi-chlist" style="margin-top:6px"></div></dd><dt>바꾸는 것</dt><dd><input class="in" value="CMP 슬러리 A → B (선택비 개선)"></dd><dt>적용</dt><dd><div class="row-f"><input class="in" value="LOT-T020부터" style="flex:1"><input class="in" value="12/12" style="width:90px"></div></dd></dl></div><div class="m-f"><span class="t3" style="font-size:11.5px">MI 확인 기한: 24시간</span><span class="sp"></span><button class="btn pri"'+A('chsave')+'>알리기</button></div>',function(m){var inp=m.querySelector('#mi-chs');var up=function(){var q=inp.value.trim();var hits=[];D.products.forEach(function(p){if(p.id!=='HBM4-A'&&p.id!=='HB-TEST')return;pts(p.id).forEach(function(x){if(q&&(x.code.indexOf(q)===0||x.name.indexOf(q)>=0))hits.push(x);});});
  m.querySelector('#mi-chlist').innerHTML=hits.slice(0,4).map(function(x){return '<div class="row-f" style="font-size:12px;padding:5px 2px">'+chip(x.pid+' '+x.code,'c-blue')+'<span>'+esc(x.name)+' · '+esc(x.m)+'</span><span class="sp"></span><span class="t3">영향 · '+esc(x.who)+'에게 확인 요청</span></div>';}).join('')||'<span class="t3" style="font-size:12px">맞는 스텝이 없어요. 코드 4자리나 공정 이름으로 찾아 보세요.</span>';};inp.addEventListener('input',up);up();});}
function askModal(step){
 step=step||1;var types=[['결과 확인','검사 결과가 이상한지 봐 주세요','iss'],['측정 의뢰','이 웨이퍼를 재 주세요','set'],['셋업 요청','새 스텝에 검사를 걸어 주세요','layers'],['평가 의뢰','새 조건·설비를 비교해 주세요','evl']];
 var top=mh('문의하기','3단계면 끝나요',tile('req'))+'<div class="row-f" style="padding:0 18px 6px;gap:6px">'+['종류','내용','기한'].map(function(s,i){return chip((i+1)+' '+s,i+1===step?'c-blue':i+1<step?'c-green':'c-gray');}).join('')+'</div>';
 if(step===1)return openModal(top+'<div class="m-b"><div class="grid g-2" style="gap:10px">'+types.map(function(t){return '<button class="card click" style="text-align:left"'+A('askt:'+t[0])+'><div class="row-f"><span class="tile sm t-req">'+I(t[2])+'</span><b>'+t[0]+'</b></div><div class="t3" style="font-size:12px;margin-top:6px">'+t[1]+'</div></button>';}).join('')+'</div></div>');
 if(step===2)return openModal(top+'<div class="m-b"><dl class="fl"><dt>종류</dt><dd>'+chip(S.askType||'결과 확인','c-blue')+'</dd><dt>스텝</dt><dd><input class="in" autofocus value="HBM4-A 3210 범프 높이"></dd><dt>Lot</dt><dd><input class="in" value="LOT-T016 W01~W05"></dd><dt>설명</dt><dd><textarea class="ta" style="min-height:80px">W03 범프 높이 산포가 커 보입니다. 기준 안인지 봐 주세요.</textarea></dd><dt>필요한 것</dt><dd><div class="row-f" style="flex-wrap:wrap;gap:4px">'+chip('측정 맵 ✓','c-green')+chip('기준값 ✓','c-green')+chip('비교 Lot (선택)','c-gray')+'</div></dd></dl></div><div class="m-f"><button class="btn ghost"'+A('askstep:1')+'>이전</button><span class="sp"></span><button class="btn pri"'+A('askstep:3')+'>다음</button></div>');
 openModal(top+'<div class="m-b"><dl class="fl"><dt>기한</dt><dd><div class="seg"><button aria-pressed="false">오늘</button><button aria-pressed="true">내일</button><button aria-pressed="false">이번 주</button><button aria-pressed="false">날짜</button></div></dd><dt>예상 착수</dt><dd><div style="padding:9px 12px;border-radius:9px;background:var(--fill);font-size:12.5px">내일 오전 · 담당 최계측 · 지금 계측 파트 여유 있음</div></dd><dt>급한 이유</dt><dd><input class="in" placeholder="(선택) 바쁠 때 순서를 정하는 근거가 돼요"></dd></dl></div><div class="m-f"><button class="btn ghost"'+A('askstep:2')+'>이전</button><span class="sp"></span><button class="btn pri"'+A('asksend')+'>'+I('send')+'보내기</button></div>');
}
function evCloseModal(id){
 openModal(mh('결론 쓰고 종료 · '+id,'결론 한 줄과 "이어서 하려면"이 있어야 닫혀요',tile('evl'))+'<div class="m-b"><dl class="fl"><dt>결과</dt><dd><div class="seg" id="mi-evres"><button'+A('evres:채택')+' aria-pressed="false">채택</button><button'+A('evres:기각')+' aria-pressed="false">기각</button><button'+A('evres:보류')+' aria-pressed="true">보류</button><button'+A('evres:중단')+' aria-pressed="false">중단</button></div></dd><dt>결론</dt><dd><input class="in" id="mi-evc" autofocus placeholder="예: 측정 2차까지 A·B 반복성 차이 없음(±0.3µm)"></dd><dt>이어서</dt><dd><input class="in" id="mi-evn" placeholder="예: 샘플 3장 확보 시 측정 3차부터 재개"></dd></dl></div><div class="m-f"><span class="t3" style="font-size:11.5px" id="mi-evhint">결론을 쓰면 종료할 수 있어요</span><span class="sp"></span><button class="btn pri" id="mi-evok" disabled style="opacity:.5"'+A('evdone:'+id)+'>종료</button></div>',function(m){var c=m.querySelector('#mi-evc'),ok=m.querySelector('#mi-evok');c.addEventListener('input',function(){var on=c.value.trim().length>3;ok.disabled=!on;ok.style.opacity=on?1:.5;});});S.evPick='보류';}
function interviewModal(){
 openModal(mh('매뉴얼 인터뷰','AI가 질문 10개를 하나씩 해요 · 말하듯 짧게 답하면 SOP 초안이 돼요',tile('ai'))+'<div class="m-b"><dl class="fl"><dt>주제</dt><dd><input class="in" value="OVL-02 오버레이 레시피 셋업" autofocus></dd><dt>전문가</dt><dd><div class="row-f">'+av('최계측')+'최계측 <span class="t3">· 스킬 수준 3</span></div></dd></dl><div class="aib" style="margin-top:14px"><div class="ai-t">'+I('spark')+'질문 1 / 10</div><p style="font-size:13px;margin-top:6px">셋업을 시작하기 전에 꼭 챙겨야 하는 준비물과 확인할 것은 무엇인가요?</p><textarea class="ta" style="min-height:70px;margin-top:8px;background:var(--surface)" placeholder="예: 기준 웨이퍼, 마크 좌표 파일, 이전 PRP…"></textarea></div><div class="t3" style="font-size:11.5px;margin-top:10px">약 30분 · 끝나면 목적·범위·준비물·절차·판정 기준·자주 하는 실수 틀로 정리해요</div></div><div class="m-f"><span class="sp"></span><button class="btn pri"'+A('toast:인터뷰를 저장했어요 · 이어서 답하면 SOP 초안이 만들어져요')+'>다음 질문</button></div>');}
function shortcutsModal(){openModal(mh('키보드 단축키')+'<div class="m-b"><dl class="fl" style="grid-template-columns:120px 1fr">'+[['Ctrl K  또는  /','무엇이든 찾기 · 실행'],['Ctrl ⇧ K','딸깍 캡처'],['N','새로 만들기 (요청자 화면은 문의하기)'],['Esc','시트·창 닫기'],['?','이 목록']].map(function(s){return '<dt><span class="kbd" style="height:auto;padding:3px 6px">'+s[0]+'</span></dt><dd style="padding-top:3px">'+s[1]+'</dd>';}).join('')+'</dl></div>');}

/* ══════════════ 팔레트 ══════════════ */
var palSel=0,palItems=[];
function palIndex(){var L=[];
 [['today','오늘','today'],['overview','개요','overview'],['issues','이슈','iss'],['vendor','설비사','ven'],['evals','평가','evl'],['requests','요청','req'],['know','지식','know'],['learn','공부','learn'],['td','요청자 화면','user']].forEach(function(v){L.push({g:'이동',t:v[1],s:'',ic:v[2],a:'go:'+v[0]});});
 D.products.forEach(function(p){L.push({g:'제품·스텝',t:p.id,s:p.type+' · 셋업 '+rate(p.id).pct+'%',ic:'layers',a:'go:product/'+p.id});});
 ['HBM4-A','HB-TEST'].forEach(function(pid){pts(pid).forEach(function(x){L.push({g:'제품·스텝',t:pid+' '+x.code+' '+x.name,s:x.m+' · '+D.STAGES[x.stage]+' · '+x.who,ic:'layers',a:'step:'+pid+'/'+x.code+'/his'});});});
 D.issues.forEach(function(i){L.push({g:'일',t:i.id+' '+i.t,s:i.p+' '+i.s+' · '+i.sev,ic:'iss',a:'item:'+i.id});});
 D.requests.forEach(function(i){L.push({g:'일',t:i.id+' '+i.t,s:i.p+' '+i.s+' · '+i.from,ic:'req',a:'item:'+i.id});});
 D.vendors.forEach(function(i){L.push({g:'일',t:i.id+' '+i.t,s:i.v+' · '+i.tool,ic:'ven',a:'item:'+i.id});});
 D.evals.forEach(function(i){L.push({g:'일',t:i.id+' '+i.t,s:i.res,ic:'evl',a:'item:'+i.id});});
 D.know.forEach(function(k){L.push({g:'지식',t:k.id+' '+k.t,s:k.ty,ic:'know',a:'kc:'+k.id});});
 [['딸깍 캡처','capture','spark'],['새 이슈 기록','newissue','iss'],['문의하기','ask','req'],['공정 변경 알리기','change','chg'],['주간보고 초안','weekly','doc'],['라이트·다크 바꾸기','theme','moon'],['렌즈: 실무','lens:work','lens'],['렌즈: 리더','lens:lead','lens'],['렌즈: 셋업','lens:setup','lens'],['렌즈: 공부','lens:learn','lens'],['렌즈: 요청자','lens:req','lens'],['키보드 단축키','shortcuts','kbd']].forEach(function(x){L.push({g:'실행',t:x[0],s:'',ic:x[2],a:x[1]});});
 return L;}
function openPal(){el.pal.innerHTML='<div class="pi">'+I('search')+'<input id="mi-pq" placeholder="제품, 스텝 코드, 일 번호, 지식, 명령…" autocomplete="off"><span class="kbd">Esc</span></div><div class="pl"></div><div class="pf"><span>↑↓ 이동</span><span>Enter 열기</span><span>예: 3150, I-0409, 오버레이, 다크</span></div>';
 el.pal.classList.add('on');el.mscrim.classList.add('on');var q=el.pal.querySelector('#mi-pq');palSel=0;palList('');q.addEventListener('input',function(){palSel=0;palList(q.value);});
 q.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){palSel=Math.min(palItems.length-1,palSel+1);palList(q.value,1);e.preventDefault();}else if(e.key==='ArrowUp'){palSel=Math.max(0,palSel-1);palList(q.value,1);e.preventDefault();}else if(e.key==='Enter'&&palItems[palSel]){var a=palItems[palSel].a;closePal();act(a);}});setTimeout(function(){q.focus();},30);}
function palList(q,keep){var all=palIndex(),t=q.trim().toLowerCase();var res=t?all.filter(function(x){return (x.t+' '+x.s).toLowerCase().indexOf(t)>=0;}):all.filter(function(x){return x.g==='이동'||x.a==='capture'||x.a==='ask'||x.a==='step:HBM4-A/3150/his'||x.a==='weekly';});
 var groups={},order=[];res.forEach(function(x){if(!groups[x.g]){groups[x.g]=[];order.push(x.g);}if(groups[x.g].length<6)groups[x.g].push(x);});palItems=[];order.forEach(function(g){palItems=palItems.concat(groups[g]);});
 var i=0,h='';order.forEach(function(g){h+='<div class="pg">'+g+'</div>';groups[g].forEach(function(x){h+='<button class="po"'+A('pal:'+i)+' aria-selected="'+(i===palSel)+'"><span class="ic">'+I(x.ic)+'</span><span class="ell" style="flex:1">'+esc(x.t)+'</span><span class="t3 ell" style="font-size:12px;max-width:45%">'+esc(x.s)+'</span></button>';i++;});});
 el.pal.querySelector('.pl').innerHTML=h||'<div class="t3" style="padding:18px;text-align:center">"'+esc(q)+'"에 맞는 결과가 없어요</div>';var s=el.pal.querySelector('[aria-selected="true"]');if(s&&keep)s.scrollIntoView({block:'nearest'});}
function closePal(){el.pal.classList.remove('on');if(!el.modal.classList.contains('on'))el.mscrim.classList.remove('on');}

/* ══════════════ 팝오버 · 토스트 · 풍선 ══════════════ */
function openPop(anchor,html){var r=anchor.getBoundingClientRect(),hr=host.getBoundingClientRect();el.pop.innerHTML=html;var left=r.left-hr.left,top=r.bottom-hr.top+6;if(left+300>hr.width)left=hr.width-306;el.pop.style.left=left+'px';el.pop.style.top=top+'px';el.pop.classList.add('on');}
function closePop(){el.pop.classList.remove('on');}
var tT;function toast(msg,undo){el.toast.innerHTML=I('check')+'<span>'+esc(msg)+'</span>'+(undo?'<button'+A('undo')+'>되돌리기</button>':'');S.undo=undo||null;el.toast.classList.add('on');clearTimeout(tT);tT=setTimeout(function(){el.toast.classList.remove('on');},undo?5200:3200);}
host.addEventListener('mouseover',function(e){var t=e.target.closest&&e.target.closest('.term');if(!t)return;var g=D.glossary[t.getAttribute('data-t')];if(!g)return;var r=t.getBoundingClientRect(),hr=host.getBoundingClientRect();
 el.tip.innerHTML='<b>'+esc(g[0])+'</b>'+esc(g[1])+'<div class="ex2">'+esc(g[2])+'</div>';var left=Math.min(r.left-hr.left,hr.width-296),top=r.bottom-hr.top+8;if(top+150>hr.height)top=r.top-hr.top-150;el.tip.style.left=Math.max(8,left)+'px';el.tip.style.top=top+'px';el.tip.classList.add('on');});
host.addEventListener('mouseout',function(e){if(e.target.closest&&e.target.closest('.term'))el.tip.classList.remove('on');});

/* ══════════════ 동작 ══════════════ */
/* 앱 창 주소: Confluence 주소의 기존 쿼리(pageId 등)는 두고 mih=app만 더한다 */
function appUrl(hash){var u=new URL(location.href);u.searchParams.set('mih','app');['demo'].forEach(function(k){u.searchParams.delete(k);});u.hash=hash||'';return u.toString();}
function copyText(t){function fb(){var ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');}catch(e){}document.body.removeChild(ta);}
 try{if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t).catch(fb);else fb();}catch(e){fb();}}
function act(a,node){
 var i=a.indexOf(':'),k=i<0?a:a.slice(0,i),v=i<0?'':a.slice(i+1);
 if(k!=='lensmenu'&&k!=='newmenu'&&k!=='pass')closePop();
 switch(k){
 case 'go':closeModal();closePal();go(v);break;
 case 'step':var sp=v.split('/');closeModal();if(S.view!=='product'||S.arg!==sp[0]){S.view='product';S.arg=sp[0];history.replaceState(null,'','#/product/'+sp[0]);render();}openStep(sp[0],sp[1],sp[2]||'his');break;
 case 'steptab':S.stepTab=v;var sr=S.stepRef.split('/');openStepTabOnly(sr[0],sr[1]);break;
 case 'prpto':S.prpTo=+v;openStepTabOnly('HBM4-A','3150');break;
 case 'prponly':S.prpOnly=v==='1';openStepTabOnly('HBM4-A','3150');break;
 case 'prpverify':toast('v4 검증을 시작했어요 · DF-03 셋업 슬롯 09:30에 연결');break;
 case 'item':closeModal();if(/^K-/.test(v))openKnow(v);else openItem(v);break;
 case 'kc':closeModal();openKnow(v);break;
 case 'closesheet':closeSheet();break;
 case 'closemodal':closeModal();break;
 case 'theme':S.theme=S.theme==='dark'?'light':'dark';LS.set('theme',S.theme);render(true);break;
 case 'collapse':root.classList.toggle('collapsed');break;
 case 'appwin':var w=window.open(appUrl(location.hash),'mi-app','width=1440,height=900');if(!w)toast('팝업이 막혔어요 · 주소창 오른쪽에서 허용해 주세요');break;
 case 'popout':window.open(appUrl('#/'+v),'_blank','width=900,height=900');break;
 case 'palette':openPal();break;
 case 'pal':var it=palItems[+v];closePal();if(it)act(it.a);break;
 case 'lensmenu':openPop(node,Object.keys(LENS).map(function(l){var L=LENS[l];return '<button class="po"'+A('lens:'+l)+' aria-checked="'+(S.lens===l)+'"><span class="dot" style="background:'+L.c+';margin-top:5px"></span><div><b>'+L.n+'</b><span>'+L.d+'</span></div><span class="chk">'+I('check')+'</span></button>';}).join('')+'<div class="t3" style="font-size:11px;padding:6px 10px 4px;border-top:1px solid var(--sep);margin-top:4px">렌즈는 보는 순서만 바꿔요. 권한은 그대로예요.</div>');break;
 case 'lens':S.lens=v;LS.set('lens',v);closePop();var st=LENS[v].start;if(location.hash==='#/'+st)route();else location.hash='#/'+st;toast('렌즈: '+LENS[v].n);break;
 case 'newmenu':openPop(node,[['ask','요청 (문의하기)','req'],['newissue','이슈 기록','iss'],['newven','설비사 건','ven'],['change','공정 변경 알리기','chg'],['capture','딸깍 캡처 (지식)','spark']].map(function(x){return '<button class="po"'+A(x[0])+'><span class="t3" style="margin-top:1px">'+I(x[2]).replace('<svg','<svg style="width:16px;height:16px"')+'</span><div><b>'+x[1]+'</b></div></button>';}).join(''));break;
 case 'snooze':S.snooze[v]=1;render(true);toast(v+' 내일 09:00에 다시 보여요',function(){delete S.snooze[v];render(true);});break;
 case 'pass':openPop(node,['정광학','이검사','홍길동'].map(function(p){return '<button class="po"'+A('passto:'+v+':'+p)+'>'+av(p)+'<div><b>'+p+'</b><span>광학검사 · 이번 주 부하 '+(p==='정광학'?'82':p==='이검사'?'74':'65')+'%</span></div></button>';}).join(''));break;
 case 'passto':var pp=v.split(':');S.done[pp[0]]=1;closePop();render(true);toast(pp[0]+'을(를) '+pp[1]+'에게 넘겼어요',function(){delete S.done[pp[0]];render(true);});break;
 case 'copylink':var cu=new URL(location.href);['demo','mih'].forEach(function(k){cu.searchParams.delete(k);});cu.hash='#/'+(v.indexOf('/')>0?v:'item/'+v);copyText(cu.toString());toast('링크를 복사했어요 · 메신저에 붙이면 같은 화면이 열려요');break;
 case 'stall':S.stallOpen=!S.stallOpen;if(S.view!=='today')go('today');else render(true);break;
 case 'bump':var key=v;S.stageAdj[key]=(S.stageAdj[key]||0)+1;var bp=key.split('/'),bx=pt(bp[0],bp[1]);if(key==='HBM4-A/3150')S.done['S-0218']=bx.stage>=3?1:0;render(true);if(S.sheet&&S.stepRef===key)openStep(bp[0],bp[1],S.stepTab);
  toast(bp[0]+' '+bp[1]+' → '+D.STAGES[bx.stage],function(){S.stageAdj[key]--;if(key==='HBM4-A/3150')delete S.done['S-0218'];render(true);if(S.sheet&&S.stepRef===key)openStep(bp[0],bp[1],S.stepTab);});break;
 case 'reply':replyModal(v);break;
 case 'replied':closeModal();S.done[v]=1;render(true);toast(v+' 회신을 저장했어요 · 최TD에게 알림');break;
 case 'nudge':case 'esc':mailModal(v);break;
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
 case 'capture':closePal();captureModal(1);break;
 case 'cap':captureModal(+v);break;
 case 'capmerge':closeModal();toast('K-0149에 조치·결과를 합친 개정 초안을 만들었어요 · 최계측 검토');break;
 case 'capsave':closeModal();S.extraKnow.unshift({id:'K-0160',ty:'트러블슈팅',t:'본딩 후 오버레이 마크 인식 실패 대응 (조명·초점·템플릿)',s:'본딩 후 상부 웨이퍼 막질로 마크 대비가 떨어진다. 조명 세기 +15%, 초점 -0.2µm, 본딩 후 이미지로 템플릿 재등록 → 23%에서 4%.',links:['HB-TEST 1310','OVL-02','I-0412'],who:'김MI',ok:'—',help:0,st:'초안',src:'메신저',ai:true});S.knTy='전체';delete S.done['K-REVIEW'];if(S.view==='know')render(true);else go('know');toast('K-0160 초안을 저장했어요 · 이파트장에게 검토 요청');break;
 case 'interview':interviewModal();break;
 case 'change':closePal();changeModal();break;
 case 'chsave':closeModal();toast('C-0058 등록 · 김MI·최계측에게 24시간 안에 확인 요청');break;
 case 'ask':closePal();askModal(1);break;
 case 'askt':S.askType=v;askModal(2);break;
 case 'askstep':askModal(+v);break;
 case 'asksend':closeModal();S.extraReq.unshift({id:'R-2437',p:'HBM4-A',s:'3210',t:'LOT-T016 W03 범프 높이 산포 확인',type:S.askType||'결과 확인',from:'최TD',who:'최계측',due:'내일',stage:1,eta:'내일 오전 착수 예상'});render(true);toast('R-2437 접수 · 예상 착수 내일 오전 · 진행은 내 요청에서 보여요');break;
 case 'newissue':toast('이슈 기록: 스텝을 고르면 비슷한 과거 이슈 3건을 먼저 보여 줘요 (2단계 구현)');break;
 case 'newven':toast('설비사 건: 설비·유형·다음 확인일만 넣으면 돼요 (2단계 구현)');break;
 case 'issp':S.issP=v;render(true);break;case 'issc':S.issC=v;render(true);break;case 'isss':S.issS=v;render(true);break;
 case 'issst':var ip=v.split(':');S.issSt[ip[0]]=ip[1];render(true);openItem(ip[0]);if(ip[1]==='종결')toast(ip[0]+' 종결 · 지식 카드로 남길까요?',null);else toast(ip[0]+' → '+ip[1]);break;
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
 case 'feedback':openModal(mh('의견 남기기','지금 화면·렌즈·창 크기가 자동으로 붙어요',tile('req'))+'<div class="m-b"><div class="seg" style="margin-bottom:10px"><button aria-pressed="true">불편해요</button><button aria-pressed="false">이런 게 있으면</button><button aria-pressed="false">고장</button><button aria-pressed="false">좋아요</button></div><textarea class="ta" autofocus style="min-height:90px" placeholder="한 줄이면 충분해요"></textarea><div class="t3" style="font-size:11.5px;margin-top:8px">붙는 정보: 화면 '+esc(S.view)+' · 렌즈 '+esc(LENS[S.lens].n)+' · v4 목업</div></div><div class="m-f"><span class="sp"></span><button class="btn pri"'+A('fbsend')+'>보내기</button></div>');break;
 case 'fbsend':closeModal();toast('의견을 페이지 댓글로 남겼어요 (실제 환경 기준)');break;
 case 'shortcuts':shortcutsModal();break;
 case 'undo':if(S.undo){var u=S.undo;S.undo=null;u();el.toast.classList.remove('on');}break;
 case 'toast':toast(v);break;
 default:break;}
}
function openStepTabOnly(pid,code){var x=pt(pid,code),box=host.querySelector('#mi-steptab');if(!box){openStep(pid,code,S.stepTab);return;}box.innerHTML=stepTab(x,x.key==='HBM4-A/3150');var sg=el.sheet.querySelectorAll('.sh-b > .seg button');for(var i=0;i<sg.length;i++){var a=sg[i].getAttribute('data-a');sg[i].setAttribute('aria-pressed',a==='steptab:'+S.stepTab);}fillBars(box,false);}

host.addEventListener('click',function(e){var t=e.target.closest('[data-a]');
 if(!t||!host.contains(t)){var sb=e.target.closest('.seg button');if(sb&&host.contains(sb)){var sib=sb.parentNode.children;for(var i=0;i<sib.length;i++)sib[i].setAttribute('aria-pressed',sib[i]===sb?'true':'false');}return;}
 if(t.disabled)return;e.preventDefault();act(t.getAttribute('data-a'),t);});
el.scrim.addEventListener('click',function(){closeSheet();});
el.mscrim.addEventListener('click',function(){closeModal();closePal();});
document.addEventListener('click',function(e){if(!el.pop.contains(e.target)&&!(e.target.closest&&e.target.closest('[data-a="lensmenu"],[data-a="newmenu"],[data-a^="pass:"],[data-a="handoff"]')))closePop();});
/* 앱 창 모드(?mih=app): 창 전체를 덮는다 */
if(qs.get('mih')==='app'){document.documentElement.style.overflow='hidden';root.classList.add('appwin');}
/* 단축키: 처리했으면 true. Confluence 안에서는 앱 영역에 포커스가 있을 때만 받고 Confluence 단축키(/, ? 등)로 새지 않게 막는다 */
function onKey(e){
 var ae=document.activeElement||{},typing=/INPUT|TEXTAREA|SELECT/.test(ae.tagName||'')||ae.isContentEditable;
 if(e.key==='Escape'){if(el.pal.classList.contains('on'))closePal();else if(el.modal.classList.contains('on'))closeModal();else if(el.pop.classList.contains('on'))closePop();else if(S.sheet)closeSheet();else return false;return true;}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='K'||e.key==='k')){e.preventDefault();captureModal(1);return true;}
 if((e.ctrlKey||e.metaKey)&&(e.key==='k'||e.key==='K')){e.preventDefault();openPal();return true;}
 if(typing||e.ctrlKey||e.metaKey||e.altKey)return false;
 if(e.key==='/'){e.preventDefault();openPal();}else if(e.key==='n'||e.key==='N'){e.preventDefault();if(S.lens==='req'||S.view==='td')askModal(1);else{var b=host.querySelector('[data-a="newmenu"]');if(b)act('newmenu',b);}}else if(e.key==='?'){shortcutsModal();}
 else if(e.key==='Enter'&&ae.classList&&ae.classList.contains('rw')){act(ae.getAttribute('data-a'),ae);}
 else return false;
 return true;
}
var inConf=root.getAttribute('data-host')==='confluence'&&!root.classList.contains('appwin');
if(inConf){root.setAttribute('tabindex','-1');
 root.addEventListener('keydown',function(e){if(onKey(e))e.stopPropagation();});
 root.addEventListener('mousedown',function(e){var f=e.target.closest('input,textarea,select,button,a,[tabindex]');if(!f||f===root)setTimeout(function(){if(!root.contains(document.activeElement)||document.activeElement===document.body)root.focus({preventScroll:true});},0);});
} else window.addEventListener('keydown',function(e){if(onKey(e))e.stopPropagation();},true);

/* 시작 */
route();
var demo=qs.get('demo');
if(demo){setTimeout(function(){
 if(demo==='palette'){openPal();var q=host.querySelector('#mi-pq');q.value='3150';palList('3150');}
 else if(demo==='capture')captureModal(3);
 else if(demo==='tip'){var t=host.querySelector('.term[data-t="DF"]');if(t)t.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));}
 else if(demo==='lens'){var b=host.querySelector('[data-a="lensmenu"]');act('lensmenu',b);}
 else if(demo==='weekly')weeklyModal();
 else if(demo==='nudge')mailModal('V-0116');
},450);}
})();
