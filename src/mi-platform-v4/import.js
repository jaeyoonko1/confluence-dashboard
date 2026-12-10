/* MI 플랫폼 v4.1 · 엑셀 붙여넣기 가져오기 (import.js)
   엑셀에서 범위를 복사(Ctrl+C)해 붙여넣으면 탭 구분 텍스트(TSV)로 들어옵니다. 정해진 양식은 없고,
   머리글·값을 보고 열을 추정한 뒤 사람이 고칩니다. 이 파일은 화면 없이 계산만 합니다 (화면은 app.js).
   저장: 앱 페이지 속성 mi.data.idx(목록) + mi.data.p.<제품키>(스텝, 28KB 넘으면 .1 .2 로 쪼갬) — 모두가 같이 보는 값.
   연결이 없으면 브라우저 localStorage(mi4.data). 열 짝 맞춤은 사람별로 mi4.impmap 에 기억. */
var MI_IMPORT=(function(){
'use strict';
var FIELDS=[
 ['prod','제품'],['code','스텝 코드'],['name','스텝(공정 시점)'],['method','MI 포인트(검사 방식)'],['mod','모듈'],
 ['stage','셋업 단계'],['who','담당'],['lot','Lot 도착일'],['prp','PRP 버전'],['st','상태(위험)'],['note','메모'],
 ['type','제품 종류'],['td','TD'],['pl','제품 PL'],['plan','계획 준비율 %'],['skip','가져오지 않음']];
var LABEL={};FIELDS.forEach(function(f){LABEL[f[0]]=f[1];});

/* ── 붙여넣은 글자 → 표 (따옴표 안의 줄바꿈·탭 처리, 탭 > 쉼표 > 세미콜론 순으로 구분자 추정) ── */
function detectDelim(t){
 var first=t.split(/\r?\n/).slice(0,5).join('\n');
 var c={'\t':(first.match(/\t/g)||[]).length,',':(first.match(/,/g)||[]).length,';':(first.match(/;/g)||[]).length,'|':(first.match(/\|/g)||[]).length};
 var best='\t',n=0;['\t',',',';','|'].forEach(function(d){if(c[d]>n){n=c[d];best=d;}});
 return best;
}
function parse(text){
 text=String(text||'').replace(/^﻿/,'');
 var d=detectDelim(text),rows=[],row=[],cell='',q=false,i=0,ch;
 for(;i<text.length;i++){
  ch=text[i];
  if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=ch;}
  else if(ch==='"'&&cell===''){q=true;}
  else if(ch===d){row.push(cell);cell='';}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';rows.push(row);row=[];}
  else cell+=ch;
 }
 if(cell!==''||row.length){row.push(cell);rows.push(row);}
 rows=rows.map(function(r){return r.map(function(c){return c.replace(/\s+$/,'').replace(/^\s+/,'');});});
 rows=rows.filter(function(r){return r.some(function(c){return c!=='';});});
 var w=0;rows.forEach(function(r){if(r.length>w)w=r.length;});
 rows.forEach(function(r){while(r.length<w)r.push('');});
 /* 맨 오른쪽·맨 왼쪽의 완전히 빈 열은 버림 */
 return {rows:rows,delim:d,w:w};
}

/* ── 값 읽기 ── */
var STAGE_WORDS=[[/안정|완료|양산|운영|done|stable|complete/i,5],[/prp|연동|연결|link/i,4],[/검증|verif|valid|test|테스트/i,3],[/작성|레시피|셋업|setup|recipe|진행|in ?progress|wip/i,2],[/대기|샘플|sample|wait/i,1],[/계획|예정|미착수|plan|todo|not ?start|^미/i,0]];
function stageOf(v){
 v=String(v==null?'':v).trim();if(v==='')return null;
 if(/^[0-5]$/.test(v))return +v;
 if(/^[0-5]\s*단계?$/.test(v))return +v.charAt(0);
 for(var i=0;i<STAGE_WORDS.length;i++)if(STAGE_WORDS[i][0].test(v))return STAGE_WORDS[i][1];
 return null;
}
function statusOf(v){
 v=String(v==null?'':v).trim();if(v==='')return '';
 if(/red|빨|적색|긴급|위험|🔴|critical|s1|지연|막힘/i.test(v))return 'red';
 if(/orange|yellow|amber|주황|노랑|노란|주의|경고|🟠|🟡|warn|s2|우려/i.test(v))return 'orange';
 return '';
}
var TODAY=function(){var d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate());};
function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function dayDiff(dt){return Math.round((dt-TODAY())/86400000);}
/* 날짜 → {dday, label} / 못 읽으면 null. 엑셀 일련번호(4만대)·2026-12-14·12/14·12.14·12월 14일·D-3 */
function dateOf(v){
 v=String(v==null?'':v).trim();if(v==='')return null;
 var m,y,mo,da,dt,now=TODAY();
 if((m=/^D\s*([-+])\s*(\d{1,3})$/i.exec(v))){var n=(m[1]==='-'?1:-1)*(+m[2]);dt=new Date(now.getTime()+n*86400000);return {dday:n,label:(dt.getMonth()+1)+'/'+dt.getDate(),iso:iso(dt)};}
 if((m=/^(\d{4,5})(\.\d+)?$/.exec(v))&&+m[1]>=36000&&+m[1]<=60000){dt=new Date(Date.UTC(1899,11,30)+(+m[1])*86400000);dt=new Date(dt.getUTCFullYear(),dt.getUTCMonth(),dt.getUTCDate());return {dday:dayDiff(dt),label:(dt.getMonth()+1)+'/'+dt.getDate(),iso:iso(dt)};}
 if((m=/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/.exec(v))){y=+m[1];mo=+m[2];da=+m[3];}
 else if((m=/^(\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})$/.exec(v))){y=2000+(+m[1]);mo=+m[2];da=+m[3];}
 else if((m=/^(\d{1,2})\s*[/.\-월]\s*(\d{1,2})\s*일?$/.exec(v))){mo=+m[1];da=+m[2];y=now.getFullYear();}
 else return null;
 if(mo<1||mo>12||da<1||da>31)return null;
 dt=new Date(y,mo-1,da);
 if(m&&!/^\d{4}|^\d{2}\s*[-./]\s*\d{1,2}\s*[-./]/.test(v)&&dayDiff(dt)<-180)dt=new Date(y+1,mo-1,da); /* 연도 없는 날짜가 한참 지났으면 내년 */
 return {dday:dayDiff(dt),label:(dt.getMonth()+1)+'/'+dt.getDate(),iso:iso(dt)};
}

/* ── 열 추정 ── */
function nk(s){return String(s||'').toLowerCase().replace(/[\s_\-·.()\[\]\/]+/g,'');}
var HEAD=[
 ['code',/^(스텝)?(코드|code|번호|no|id)$|^(step|mi|포인트|point)(코드|code|번호|no|id)$|^(seq|순번)$/],
 ['prod',/제품|product|프로젝트|project|품목|디바이스|device|아이템|^item$|^pjt$/],
 ['stage',/단계|진행|stage|phase|progress|준비도|셋업(상태|단계)?$/],
 ['st',/위험|risk|신호등|flag|상태|status|이슈|issue|health/],
 ['lot',/lot|도착|입고|투입|일정|date|due|schedule|마감|예정일|d-?day|eta/],
 ['prp',/prp|버전|version|ver\b|^v$|recipe|레시피/],
 ['who',/담당|owner|책임|engineer|엔지니어|assignee|worker|manager|작성자|이름|^name$|^who$/],
 ['mod',/모듈|module|구분|분류|category|영역|area|그룹|group|공정군/],
 ['method',/mi?포인트|miitem|point|포인트|검사|방식|계측|항목|method|inspection|measure|metrology|tool|doi/],
 ['name',/스텝|step|공정|process|시점|위치|operation|oper|layer|name|명$|title|제목/],
 ['note',/메모|비고|note|remark|comment|코멘트|설명|desc/],
 ['type',/종류|type|유형|구조|package|패키지|제품군/],
 ['td',/^td$|기술개발|tdowner/],
 ['pl',/^pl$|제품pl|리더|leader|pm$/],
 ['plan',/계획|plan|목표|target/]
];
function guessByHead(h){
 var k=nk(h);if(!k)return null;
 if(k==='td')return 'td';
 if(k==='pl')return 'pl';
 for(var i=0;i<HEAD.length;i++)if(HEAD[i][1].test(k))return HEAD[i][0];
 return null;
}
function colVals(rows,c,from){var o=[];for(var i=from;i<rows.length;i++){var v=rows[i][c];if(v!=='')o.push(v);}return o;}
function ratio(vals,fn){if(!vals.length)return 0;var n=0;vals.forEach(function(v){if(fn(v))n++;});return n/vals.length;}
function guessByVals(vals){
 if(vals.length<1)return null;
 if(ratio(vals,function(v){return !!dateOf(v);})>=.7)return 'lot';
 if(ratio(vals,function(v){return /^v\d+(\.\d+)?$/i.test(v)||/^ver\.?\s*\d+/i.test(v);})>=.7)return 'prp';
 if(ratio(vals,function(v){return v.length<=8&&stageOf(v)!=null;})>=.7)return 'stage';
 if(ratio(vals,function(v){return /^(red|orange|yellow|green|빨강|주황|노랑|초록|위험|주의|정상|긴급)$/i.test(v);})>=.6)return 'st';
 var uniq={};vals.forEach(function(v){uniq[v]=1;});
 if(ratio(vals,function(v){return /^[A-Za-z]{0,3}[-_]?\d{3,6}$/.test(v);})>=.8&&Object.keys(uniq).length>=vals.length*.7)return 'code';
 return null;
}
/* 반환: {hdr:boolean, map:[필드…]} · saved 가 있으면 머리글 모양이 같을 때 그대로 */
function looksHeader(rows){
 if(rows.length<2)return false;
 var a=rows[0],b=rows[1],textA=0,numB=0,n=0;
 for(var i=0;i<a.length;i++){if(a[i]===''&&b[i]==='')continue;n++;if(a[i]!==''&&isNaN(+a[i])&&!dateOf(a[i]))textA++;if(b[i]!==''&&(!isNaN(+b[i])||dateOf(b[i])))numB++;}
 if(!n)return false;
 var uniq={},dup=0;a.forEach(function(v){if(v!==''){if(uniq[v])dup++;uniq[v]=1;}});
 return textA/n>=.7&&dup===0&&(numB>0||textA===n);
}
function sig(rows,hdr){return hdr?rows[0].map(nk).join('|'):'w'+(rows[0]||[]).length;}
function guess(rows,hdr,saved){
 var w=rows[0]?rows[0].length:0,map=[],used={},i;
 if(saved&&saved.sig===sig(rows,hdr)&&saved.map&&saved.map.length===w){return {map:saved.map.slice(),fromSaved:true,defProd:saved.defProd||''};}
 for(i=0;i<w;i++)map.push(null);
 if(hdr)for(i=0;i<w;i++){var g=guessByHead(rows[0][i]);if(g&&!used[g]){map[i]=g;used[g]=1;}}
 var from=hdr?1:0;
 for(i=0;i<w;i++){if(map[i])continue;var g2=guessByVals(colVals(rows,i,from));if(g2&&!used[g2]){map[i]=g2;used[g2]=1;}}
 /* 아직 안 쓴 글자 열: 값이 자주 반복되는 열 → 제품·모듈, 나머지 → 스텝 이름·MI 포인트 순 */
 var nrow=rows.length-from;
 function uniqN(vs){var u={};vs.forEach(function(v){u[v]=1;});return Object.keys(u).length;}
 ['prod','mod','name','method'].forEach(function(f){if(used[f])return;
  for(var c=0;c<w;c++){if(map[c])continue;var vs=colVals(rows,c,from);if(!vs.length||ratio(vs,function(v){return isNaN(+v)&&!dateOf(v);})<.8)continue;
   var u=uniqN(vs),rep=nrow>=3&&u<=nrow*(f==='prod'?.6:.5);
   if((f==='prod'||f==='mod')&&!rep&&!(f==='prod'&&nrow<3&&c===0))continue;
   map[c]=f;used[f]=1;break;}});
 for(i=0;i<w;i++)if(!map[i])map[i]='skip';
 return {map:map,fromSaved:false,defProd:''};
}

/* ── 열 짝 맞춤 → 스텝 목록 ── */
var DEF_MODS=['TSV','박막화','범프','다이싱','본딩','몰드'];
function build(rows,hdr,map,opt){
 opt=opt||{};
 var from=hdr?1:0,ix={},warn=[],out=[],seqBy={};
 map.forEach(function(f,c){if(f&&f!=='skip'&&ix[f]==null)ix[f]=c;});
 function cell(r,f){return ix[f]==null?'':(r[ix[f]]||'');}
 var lastProd=opt.defProd||'',lastMod='';
 for(var i=from;i<rows.length;i++){
  var r=rows[i],rn=i+1-(hdr?0:0),w=[];
  var prod=cell(r,'prod')||lastProd; /* 병합 셀로 비어 있으면 위 행 값 */
  if(ix.prod!=null&&cell(r,'prod'))lastProd=cell(r,'prod');
  if(!prod){warn.push('줄 '+rn+' 제품 이름 없음 · 건너뜀');continue;}
  var name=cell(r,'name'),meth=cell(r,'method'),code=cell(r,'code');
  if(!name&&!meth&&!code){warn.push('줄 '+rn+' 스텝 이름·MI 포인트 없음 · 건너뜀');continue;}
  var mod=cell(r,'mod');if(ix.mod!=null){if(mod)lastMod=mod;else mod=lastMod;}
  if(!mod)mod='기타';
  var stRaw=cell(r,'stage'),stage=stageOf(stRaw);
  if(ix.stage!=null&&stRaw!==''&&stage==null){w.push('단계 "'+stRaw+'" 모름 → 계획');}
  if(stage==null)stage=0;
  var lotRaw=cell(r,'lot'),lot=dateOf(lotRaw);
  if(ix.lot!=null&&lotRaw!==''&&!lot)w.push('날짜 "'+lotRaw+'" 못 읽음');
  var dd=(lot&&lot.dday>=0)?lot.dday:null;
  if(!code){seqBy[prod]=(seqBy[prod]||0)+1;code=String(1000+seqBy[prod]*10);}
  out.push({p:prod,code:code,name:name||'—',m:meth||'—',mod:mod,stage:stage,who:cell(r,'who')||'—',dd:dd,lot:lot?lot.iso:'',lotLabel:lot?lot.label:'',ver:cell(r,'prp')||'—',st:statusOf(cell(r,'st')),note:cell(r,'note'),
   type:cell(r,'type'),td:cell(r,'td'),pl:cell(r,'pl'),plan:cell(r,'plan'),warn:w,row:rn});
 }
 /* 같은 제품 안에서 코드가 겹치면 뒤에 -2 를 붙임 */
 var seen={};out.forEach(function(x){var k=x.p+'/'+x.code;if(seen[k]){seen[k]++;x.code=x.code+'-'+seen[k];x.warn.push('코드 겹침 → '+x.code);}else seen[k]=1;});
 return {items:out,warn:warn};
}

/* ── 데이터 모음 {v:1, mods:[], prods:[{key,id,type,td,pl,plan,steps:[{key,r:[...]}]}] , seq} ── */
function empty(){return {v:1,seq:0,mods:DEF_MODS.slice(),prods:[]};}
function rowOf(x){return [x.code,x.name,x.m,x.mod,x.stage,x.who,x.dd,x.ver,x.st||'',x.note||''];}
function merge(cur,items,mode){
 var data=JSON.parse(JSON.stringify(cur||empty())),stat={added:0,changed:0,same:0,removed:0,prods:0};
 function key(){data.seq++;return 'i'+data.seq.toString(36);}
 var byP={};data.prods.forEach(function(p){byP[p.id]=p;});
 var touched={};
 items.forEach(function(x){
  var p=byP[x.p];
  if(!p){p={key:key(),id:x.p,type:'',td:'',pl:'',plan:null,steps:[]};data.prods.push(p);byP[x.p]=p;stat.prods++;}
  if(!touched[x.p])touched[x.p]={};
  if(x.type)p.type=x.type;if(x.td)p.td=x.td;if(x.pl)p.pl=x.pl;
  if(x.plan!==''&&x.plan!=null&&!isNaN(+String(x.plan).replace('%','')))p.plan=Math.max(0,Math.min(100,Math.round(+String(x.plan).replace('%',''))));
  if(data.mods.indexOf(x.mod)<0)data.mods.push(x.mod);
  var r=rowOf(x),s=null,lot=x.lot||'';r[6]=null; /* 날짜는 절대값(lot)으로 저장, 남은 일수는 열 때마다 계산 */
  for(var i=0;i<p.steps.length;i++)if(p.steps[i].r[0]===x.code){s=p.steps[i];break;}
  if(s){if(JSON.stringify(s.r)===JSON.stringify(r)&&(s.lot||'')===lot)stat.same++;else{s.r=r;s.lot=lot;stat.changed++;}}
  else{p.steps.push({key:key(),r:r,lot:lot});stat.added++;}
  touched[x.p][x.code]=1;
 });
 if(mode==='replace')Object.keys(touched).forEach(function(id){var p=byP[id],keep=p.steps.filter(function(s){return touched[id][s.r[0]];});stat.removed+=p.steps.length-keep.length;p.steps=keep;}); /* 교체: 이번 붙여넣기에 없는 스텝만 삭제 */
 return {data:data,stat:stat};
}
function count(data){var n=0;(data.prods||[]).forEach(function(p){n+=p.steps.length;});return n;}

/* ── 앱 데이터(MI_DATA)에 얹기 ── */
function pad2(n){return n<10?'0'+n:''+n;}
function apply(D,data){
 var NAMES=['TSV','박막화','범프','다이싱','본딩','몰드'];
 D.real=true;
 D.MODS.length=0;data.mods.forEach(function(m){D.MODS.push(m);});
 D.products.length=0;Object.keys(D.P).forEach(function(k){delete D.P[k];});
 D.uid={p:{},s:{}};D.byUid={};
 data.prods.forEach(function(p){
  var rows=p.steps.map(function(s){var r=s.r.slice();if(s.lot!==undefined){var d=dateOf(s.lot);r[6]=(d&&d.dday>=0)?d.dday:null;}return r;});
  D.P[p.id]=rows;
  var n=rows.length,ready=rows.filter(function(r){return r[4]>=4;}).length,rate=n?Math.round(ready*100/n):0;
  var risk=rows.filter(function(r){return r[8]==='red'||r[8]==='orange';}).length;
  var next=null;rows.forEach(function(r){if(r[4]<4&&r[6]!=null&&(next==null||r[6]<next))next=r[6];});
  var dt=null;if(next!=null){dt=new Date(TODAY().getTime()+next*86400000);}
  D.products.push({id:p.id,type:p.type||'—',td:p.td||'—',pl:p.pl||'—',rate:rate,plan:p.plan==null?rate:p.plan,st:'green',next:dt?'가장 가까운 Lot':'—',d:dt?(dt.getMonth()+1)+'/'+dt.getDate():'—',dday:next==null?99:next,riskPts:risk,iss:'—',steps:n,ms:[],msAt:0,imported:true});
  D.uid.p[p.id]=p.key;D.byUid[p.key]={p:p.id};
  p.steps.forEach(function(s){D.uid.s[p.id+'/'+s.r[0]]=s.key;D.byUid[s.key]={p:p.id,s:s.r[0]};
   var who=s.r[5];if(who&&who!=='—'&&!D.people[who])D.people[who]={part:'—',c:'hsl('+(who.split('').reduce(function(a,c){return a*31+c.charCodeAt(0);},7)%360)+',45%,52%)'};});
  [p.td,p.pl].forEach(function(who){if(who&&!D.people[who])D.people[who]={part:'—',c:'hsl('+(who.split('').reduce(function(a,c){return a*31+c.charCodeAt(0);},7)%360)+',45%,52%)'};});
 });
 /* 합성 데모 항목 중 가져온 제품·스텝에 없는 것은 숨김 (데이터가 섞여 보이지 않게) */
 function has(p,s){return !!(D.P[p]&&(s==null||D.P[p].some(function(r){return r[0]===s;})));}
 ['issues','closed','requests','cases'].forEach(function(k){if(!D['_demo_'+k])D['_demo_'+k]=D[k].slice();D[k].length=0;D['_demo_'+k].forEach(function(x){if(x.p?has(x.p,x.s):false)D[k].push(x);});});
 return D;
}

/* ── 저장: 속성(공용) + localStorage 캐시 ── */
var CH=28000;
function localGet(){try{var s=localStorage.getItem('mi4.data');return s?JSON.parse(s):null;}catch(e){return null;}}
function localSet(d){try{if(d)localStorage.setItem('mi4.data',JSON.stringify(d));else localStorage.removeItem('mi4.data');}catch(e){}}
function save(ST,data){
 localSet(data);
 if(ST.s.mode!=='online')return Promise.resolve('local');
 var idx={v:1,seq:data.seq,mods:data.mods,t:new Date().toISOString(),prods:[]},jobs=[];
 data.prods.forEach(function(p){
  var parts=[],cur=[],size=0;
  p.steps.forEach(function(s){var l=JSON.stringify(s).length+1;if(size+l>CH&&cur.length){parts.push(cur);cur=[];size=0;}cur.push(s);size+=l;});
  if(cur.length||!parts.length)parts.push(cur);
  idx.prods.push({key:p.key,id:p.id,type:p.type,td:p.td,pl:p.pl,plan:p.plan,parts:parts.length,n:p.steps.length});
  parts.forEach(function(pa,i){jobs.push([p.key+(i?'.'+i:''),pa]);});
 });
 /* 스텝 조각을 먼저, 목록은 마지막에 (목록이 새 조각보다 먼저 보이는 일이 없게) */
 return jobs.reduce(function(pr,j){return pr.then(function(){return ST.propPut('mi.data.p.'+j[0],{s:j[1]});});},Promise.resolve())
  .then(function(){return ST.propPut('mi.data.idx',idx);}).then(function(){return 'online';});
}
function load(ST){
 if(ST.s.mode!=='online')return Promise.resolve(localGet());
 return ST.propGet('mi.data.idx').then(function(r){
  if(!r.v||!r.v.prods){return null;}
  var idx=r.v,data={v:1,seq:idx.seq||0,mods:idx.mods||DEF_MODS.slice(),prods:[]};
  return idx.prods.reduce(function(pr,p){return pr.then(function(){
   var ks=[];for(var i=0;i<(p.parts||1);i++)ks.push(p.key+(i?'.'+i:''));
   return Promise.all(ks.map(function(k){return ST.propGet('mi.data.p.'+k).then(function(x){return (x.v&&x.v.s)||[];});})).then(function(L){
    var steps=[];L.forEach(function(a){steps=steps.concat(a);});
    data.prods.push({key:p.key,id:p.id,type:p.type||'',td:p.td||'',pl:p.pl||'',plan:p.plan==null?null:p.plan,steps:steps});});});},Promise.resolve()).then(function(){localSet(data);return data;});
 });
}
function clear(ST){
 localSet(null);
 if(ST.s.mode!=='online')return Promise.resolve();
 return ST.propPut('mi.data.idx',{v:1,seq:0,mods:DEF_MODS.slice(),t:new Date().toISOString(),prods:[]});
}

/* ── 열 짝 맞춤 기억 (사람별: mi4.impmap → 개인 속성으로 같이 저장됨) ── */
function mapGet(){try{var s=localStorage.getItem('mi4.impmap');return s?JSON.parse(s):null;}catch(e){return null;}}
function mapSet(rows,hdr,map,defProd){try{localStorage.setItem('mi4.impmap',JSON.stringify({sig:sig(rows,hdr),hdr:hdr,map:map,defProd:defProd||''}));}catch(e){}}

return {FIELDS:FIELDS,LABEL:LABEL,parse:parse,looksHeader:looksHeader,guess:guess,build:build,merge:merge,count:count,apply:apply,save:save,load:load,clear:clear,mapGet:mapGet,mapSet:mapSet,stageOf:stageOf,iso:iso,rowOf:rowOf,dateOf:dateOf,statusOf:statusOf,localGet:localGet,sig:sig};
})();
