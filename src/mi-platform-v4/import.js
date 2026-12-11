/* MI 플랫폼 v4.1 · 엑셀 붙여넣기 가져오기 (import.js)
   엑셀에서 범위를 복사(Ctrl+C)해 붙여넣으면 탭 구분 텍스트(TSV)로 들어옵니다. 정해진 양식은 없고,
   머리글·값을 보고 열을 추정한 뒤 사람이 고칩니다. 이 파일은 화면 없이 계산만 합니다 (화면은 app.js).
   저장: 앱 페이지 속성 mi.data.idx(목록) + mi.data.p.<제품키>(스텝, UTF-8 크기에 따라 조각으로 분할) — 모두가 같이 보는 값.
   v3(12/11 재검토): 제품 1개 = 제품 페이지 1개. 스텝 조각은 그 제품 페이지의 속성, 본문은 읽기용 표(product-pages.js).
   색인의 제품 행에 page 가 있으면 그 페이지에서 조각을 읽는다. 없으면 앱 페이지(v2).
   연결이 없으면 브라우저 localStorage(mi4.data). 열 짝 맞춤은 사람별로 mi4.impmap 에 기억. */
var MI_IMPORT=(function(){
'use strict';
var FIELDS=[
 ['prod','제품'],['detail','상세'],['detailPlan','상세 PLAN'],['eqp','EQP TYPE'],['ppid','PPID'],['link','스텝 한도견본'],['detailLink','상세 한도견본'],['code','스텝 코드'],['name','STEP DESC (공정 시점)'],['method','MI 포인트(검사 방식)'],['mod','모듈'],
 ['stage','셋업 단계'],['who','담당'],['lot','Lot 도착일'],['prp','PRP 버전'],['st','상태(위험)'],['note','메모'],
 ['type','제품 종류'],['td','TD'],['pl','제품 PL'],['plan','계획 준비율 %'],['skip','가져오지 않음']];
var LABEL={};FIELDS.forEach(function(f){LABEL[f[0]]=f[1];});

/* ── 붙여넣은 글자 → 표 (따옴표 안의 줄바꿈·탭 처리, 탭 > 쉼표 > 세미콜론 순으로 구분자 추정) ── */
function detectDelim(t){
 var first=t.split(/\r?\n/).slice(0,5).join('\n');
 var c={'\t':(first.match(/\t/g)||[]).length,',':(first.match(/,/g)||[]).length,';':(first.match(/;/g)||[]).length,'|':(first.match(/\|/g)||[]).length};
 if(first.indexOf('\t')>=0)return '\t';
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
 ['detailLink',/^상세한도견본/],['link',/한도견본/],['detailPlan',/^(상세)?plan$/],
 ['detail',/^상세|^detail/],['code',/^step$/],['name',/^stepdesc/],['eqp',/^eqptype$/],['ppid',/^ppid/],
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
function guessByHead(h,source){
 var k=nk(h);if(!k)return null;
 if(source==='PKG'&&k==='pkgcode')return 'prod';
 if(source==='PKG'&&k==='partid')return 'detail';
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
 return textA/n>=.7&&(dup===0||a.some(function(h){return guessByHead(h)==='ppid';}))&&(numB>0||textA===n);
}
function sig(rows,hdr){return hdr?rows[0].map(nk).join('|'):'w'+(rows[0]||[]).length;}
function guess(rows,hdr,saved,source){
 var w=rows[0]?rows[0].length:0,map=[],used={},i;
 if(saved&&saved.sig===sig(rows,hdr)&&saved.map&&saved.map.length===w){return {map:saved.map.slice(),fromSaved:true,defProd:saved.defProd||''};}
 for(i=0;i<w;i++)map.push(null);
 if(hdr)for(i=0;i<w;i++){var g=guessByHead(rows[0][i],source);if(g&&(!used[g]||g==='ppid')){map[i]=g;used[g]=1;}}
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
function recipes(v){return Array.from(new Set(String(v||'').split(/[,\r\n]+/).map(function(x){return x.trim();}).filter(Boolean)));}
function linkUrl(v){
 if(!/^https?:\/\//i.test(v||''))return '';
 try{var u=new URL(v);return u.hostname?u.href:'';}catch(e){return '';}
}
function build(rows,hdr,map,opt){
 opt=opt||{};
 var from=hdr?1:0,ix={},warn=[],out=[],seqBy=Object.create(null);
 map.forEach(function(f,c){if(f&&f!=='skip'&&ix[f]==null)ix[f]=c;});
 function cell(r,f){return ix[f]==null?'':(r[ix[f]]||'');}
 var lastProd=opt.defProd||'',lastMod='',lastDetail='';
 for(var i=from;i<rows.length;i++){
  var r=rows[i],rn=i+1-(hdr?0:0),w=[];
  var prod=cell(r,'prod')||lastProd; /* 병합 셀로 비어 있으면 위 행 값 */
  if(prod!==lastProd){lastDetail='';lastMod='';}
  if(ix.prod!=null&&cell(r,'prod'))lastProd=cell(r,'prod');
  if(!prod){warn.push('줄 '+rn+' 제품 이름 없음 · 건너뜀');continue;}
  lastDetail=cell(r,'detail')||lastDetail;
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
  var ppid=recipes(map.map(function(f,c){return f==='ppid'?r[c]:'';}).join(','));
  var link=linkUrl(cell(r,'link')),detailLink=linkUrl(cell(r,'detailLink'));
  if((cell(r,'link')&&!link)||(cell(r,'detailLink')&&!detailLink))w.push('한도견본 URL 확인 · http/https 링크만 가져와요');
  out.push({p:prod,detail:lastDetail||'미분류',source:opt.source||'FAB',detailPlan:opt.source==='PKG'?lastDetail:cell(r,'detailPlan'),detailLink:detailLink,eqp:cell(r,'eqp'),ppid:ppid,link:link,
   supplied:[true,!!name,!!meth,!!cell(r,'mod')||!!lastMod,!!stRaw&&stageOf(stRaw)!=null,!!cell(r,'who'),false,!!cell(r,'prp'),!!cell(r,'st'),!!cell(r,'note')],code:code,name:name||'—',m:meth||'—',mod:mod,stage:stage,who:cell(r,'who')||'—',dd:dd,lot:lot?lot.iso:'',lotLabel:lot?lot.label:'',ver:cell(r,'prp')||'—',st:statusOf(cell(r,'st')),note:cell(r,'note'),
   type:cell(r,'type'),td:cell(r,'td'),pl:cell(r,'pl'),plan:cell(r,'plan'),warn:w,row:rn});
 }
 /* 같은 제품 안에서 코드가 겹치면 뒤에 -2 를 붙임 */
 var seen=new Set();
 out.forEach(function(x){
  var base=x.code,n=1,k=JSON.stringify([x.p,x.detail,x.code]);
  while(seen.has(k)){x.code=base+'-'+(++n);k=JSON.stringify([x.p,x.detail,x.code]);}
  if(n>1)x.warn.push('코드 겹침 → '+x.code);
  seen.add(k);
 });
 return {items:out,warn:warn};
}

/* ── 데이터 모음 {v:1, mods:[], prods:[{key,id,type,td,pl,plan,steps:[{key,r:[...]}]}] , seq} ── */
function empty(){return {v:1,seq:0,mods:DEF_MODS.slice(),prods:[]};}
function rowOf(x){return [x.code,x.name,x.m,x.mod,x.stage,x.who,x.dd,x.ver,x.st||'',x.note||''];}
function nextKey(data){return 'i'+(++data.seq).toString(36);}
function detailByName(data,p,name){
 var d=p.details.find(function(x){return x.name===name;});
 if(!d){d={key:nextKey(data),name:name,plan:'',link:''};p.details.push(d);}
 return d;
}
function migrate(data){
 if(!data)return data;
 data.prods.forEach(function(p){
  if(!p.source)p.source='FAB';
  if(!p.details)p.details=[];
  p.steps.forEach(function(s){if(!s.detail){s.legacyCode=s.r[0];s.detail=detailByName(data,p,'미분류').key;}});
 });
 data.v=2;return data;
}
function merge(cur,items,mode,bindings){
 var data=migrate(JSON.parse(JSON.stringify(cur||empty()))),stat={added:0,changed:0,same:0,removed:0,prods:0};
 function key(){data.seq++;return 'i'+data.seq.toString(36);}
 var byP=Object.create(null);data.prods.forEach(function(p){byP[JSON.stringify([p.source,p.id])]=p;});
 var touched=Object.create(null);
 items.forEach(function(x){
  var source=x.source||'FAB',id=JSON.stringify([source,x.p]),p=byP[id];
  if(!p){p={key:key(),source:source,id:x.p,type:'',td:'',pl:'',plan:null,details:[],steps:[]};data.prods.push(p);byP[id]=p;stat.prods++;}
  if(!touched[id])touched[id]=new Set();
  if(x.type)p.type=x.type;if(x.td)p.td=x.td;if(x.pl)p.pl=x.pl;
  if(x.plan!==''&&x.plan!=null&&!isNaN(+String(x.plan).replace('%','')))p.plan=Math.max(0,Math.min(100,Math.round(+String(x.plan).replace('%',''))));
  if(data.mods.indexOf(x.mod)<0)data.mods.push(x.mod);
  var r=rowOf(x),s=null,lot=x.lot||'';r[6]=null; /* 날짜는 절대값(lot)으로 저장, 남은 일수는 열 때마다 계산 */
  var detail=detailByName(data,p,x.detail||'미분류');
  if(x.detailPlan)detail.plan=x.detailPlan;
  if(x.detailLink)detail.link=x.detailLink;
  s=p.steps.find(function(step){return step.detail===detail.key&&step.r[0]===x.code;});
  var before=s&&JSON.stringify(s);
  if(!s){s={key:key(),detail:detail.key,r:r,lot:lot};p.steps.push(s);}
  else{
   r.forEach(function(v,i){if(x.supplied[i])s.r[i]=v;});
   if(lot){s.lot=lot;s.r[6]=null;}
  }
  if(bindings||s.owners)MI_STEP_CARD.assign(s,bindings||new Map());
  if(x.ppid.length)s.ppid=x.ppid;
  if(x.eqp)s.eqp=x.eqp;
  if(x.link)s.link=x.link;
  if(!before)stat.added++;else if(before===JSON.stringify(s))stat.same++;else stat.changed++;
  touched[id].add(s.key);
 });
 if(mode==='replace')Object.keys(touched).forEach(function(id){
  var p=byP[id],keep=p.steps.filter(function(s){return touched[id].has(s.key);});
  stat.removed+=p.steps.length-keep.length;p.steps=keep;
 });
 return {data:data,stat:stat};
}
function count(data){var n=0;(data.prods||[]).forEach(function(p){n+=p.steps.length;});return n;}

/* ── 앱 데이터(MI_DATA)에 얹기 ── */
function pad2(n){return n<10?'0'+n:''+n;}
function routeId(p){
 // FAB의 기존 제품 링크를 유지하고 예약 접두어나 경로 문자가 있는 이름은 저장 키로 연다.
 return p.source==='PKG'||/^[~]|[%/#?]/.test(p.id)||p.id in Object.prototype?'~'+p.key:p.id;
}
function apply(D,data){
 var NAMES=['TSV','박막화','범프','다이싱','본딩','몰드'];
 D.real=true;
 D.MODS.length=0;data.mods.forEach(function(m){D.MODS.push(m);});
 D.products.length=0;Object.keys(D.P).forEach(function(k){delete D.P[k];});
 D.uid={p:{},s:{}};D.byUid={};
 data.prods.forEach(function(p){
  var pid=routeId(p);
  var rows=p.steps.map(function(s){var r=s.r.slice();r.uid=s.key;r.owners=s.owners;r.easy=s.easy;r.aliases=s.aliases;r.ppid=s.ppid;r.lot=s.lot;if(s.lot!==undefined){var d=dateOf(s.lot);r[6]=(d&&d.dday>=0)?d.dday:null;}return r;});
  D.P[pid]=rows;
  var n=rows.length,ready=rows.filter(function(r){return r[4]>=4;}).length,rate=n?Math.round(ready*100/n):0;
  var risk=rows.filter(function(r){return r[8]==='red'||r[8]==='orange';}).length;
  var next=null;rows.forEach(function(r){if(r[4]<4&&r[6]!=null&&(next==null||r[6]<next))next=r[6];});
  var dt=null;if(next!=null){dt=new Date(TODAY().getTime()+next*86400000);}
  D.products.push({id:pid,key:p.key,setupPlan:p.plan,name:p.id,source:p.source,type:p.type||'—',td:p.td||'—',pl:p.pl||'—',rate:rate,plan:p.plan==null?rate:p.plan,st:'green',next:dt?'가장 가까운 Lot':'—',d:dt?(dt.getMonth()+1)+'/'+dt.getDate():'—',dday:next==null?99:next,riskPts:risk,iss:'—',steps:n,ms:[],msAt:0,imported:true});
  D.uid.p[pid]=p.key;D.byUid[p.key]={p:pid};
  p.steps.forEach(function(s){var ref=pid+'/'+s.r[0];D.uid.s[ref]=ref in D.uid.s?'':s.key;D.byUid[s.key]={p:pid,s:s.r[0]};
   var who=s.r[5];if(who&&who!=='—'&&!D.people[who])D.people[who]={part:'—',c:'hsl('+(who.split('').reduce(function(a,c){return a*31+c.charCodeAt(0);},7)%360)+',45%,52%)'};});
  [p.td,p.pl].forEach(function(who){if(who&&!D.people[who])D.people[who]={part:'—',c:'hsl('+(who.split('').reduce(function(a,c){return a*31+c.charCodeAt(0);},7)%360)+',45%,52%)'};});
 });
 /* 합성 데모 항목 중 가져온 제품·스텝에 없는 것은 숨김 (데이터가 섞여 보이지 않게) */
 function has(p,s){return !!(D.P[p]&&(s==null||D.P[p].some(function(r){return r[0]===s;})));}
 ['issues','closed','requests','cases'].forEach(function(k){if(!D['_demo_'+k])D['_demo_'+k]=D[k].slice();D[k].length=0;D['_demo_'+k].forEach(function(x){if(x.p?has(x.p,x.s):false)D[k].push(x);});});
 return D;
}

/* ── 저장: 속성(공용) + localStorage 캐시 ── */
var CH=28000,chunkCache=new Map();
var editHead,draftAncestor,entityBase,migrationTask,migrationTimer;
async function copySteps(ST,p,fresh=false){
 var rows=[];
 for(var k of chunkKeys(p)){
  var cached=!fresh&&chunkCache.get(cacheKey(ST,k));
  var value=cached?JSON.parse(cached):(await ST.propGetOn(p.page,'mi.data.p.'+k)).v;
  if(!value||!Array.isArray(value.s))throw Error('스텝 조각을 읽지 못했어요 · '+k);
  if(!cached)chunkCache.set(cacheKey(ST,k),JSON.stringify(value));
  rows.push(...value.s);
 }
 return rows;
}
async function fromHead(ST,head,fresh=false){
 if(!head.v)return empty();
 var {retained,list,gone,...source}=head.v;
 var data={...source,seq:source.seq||0,mods:source.mods||DEF_MODS.slice(),prods:[]};
 for(var p of head.v.prods){
  var {parts,chunks,page,...fields}=p;
  data.prods.push({...fields,steps:await copySteps(ST,p,fresh)});
 }
 return migrate(data);
}
function cacheKey(ST,k){return JSON.stringify([ST.s.pid,ST.s.user,k]);}
var hosted=!!document.querySelector('#mi[data-host="confluence"]');
function localKey(){return hosted?'mi4.productDraft.'+(MI_STORE.s.pid||MI_STORE.pageId())+'.'+encodeURIComponent(MI_STORE.s.user||MI_CACHE.hostUser()):'mi4.data';}
var localVersion=0,localData,localParts,localChunks,localIndexHead,localOwner,committed=new WeakMap();
function forget(){
 localData=null;localParts=localChunks=localIndexHead=null;localVersion=0;chunkCache.clear();
}
async function warm(t){
 const copy=await MI_CACHE.read('products',t);
 if(!MI_CACHE.current(t))return null;
 if(localOwner!==t.owner){forget();localOwner=t.owner;}
 if(!copy||!Array.isArray(copy.data?.prods)||!Number.isSafeInteger(copy.version))return null;
 try{
  localData=migrate(copy.data);localParts=copy.parts;localChunks=copy.chunks;localVersion=copy.version;
  localIndexHead=copy.head;
  cleanBase=structuredClone(localData);
  return localData;
 }catch(e){forget();return null;}
}
function localGet(refresh){
 if(!refresh&&localData!==undefined)return localData;
 try{
  var saved=(!hosted||MI_CACHE.owner())&&JSON.parse(localStorage.getItem(localKey()));
  localVersion=saved&&saved.version||0;
  localParts=saved&&saved.parts;
  localData=migrate(saved?.prods?saved:saved?.draft||saved?.data);
 }catch(e){localData=null;localVersion=0;}
 return localData;
}
function localSet(d,version,parts,chunks){
 var published=d&&committed.get(d);
 if(published){version=published.version;parts=published.parts;}
 localData=d;localVersion=version||0;localParts=parts;localChunks=chunks||editHead?.v?.prods?.map(chunkKeys);
 if(hosted&&MI_STORE.s.mode==='online'){
  if(d&&localVersion){
   cleanBase=structuredClone(d);
   localIndexHead=editHead?.n===localVersion&&(editHead.v?.prods||editHead.v?.entity?.sum)?editHead:null;
   MI_CACHE.write('products',{version:localVersion,data:d,parts,chunks:localChunks,head:localIndexHead});
  }else if(!d){cleanBase=null;MI_CACHE.invalidate('products');}
  return;
 }
 if(hosted&&!MI_CACHE.owner())return;
 if(d)localStorage.setItem(localKey(),JSON.stringify(hosted?{draft:d,base:draftAncestor||cleanBase}:d));else localStorage.removeItem(localKey());
}
function localEdit(data){
 var previous;
 try{previous=localStorage.getItem(localKey());}catch(e){MI_HISTORY.fail(e);}
 localSet(data);
 if(previous!==undefined)try{var old=JSON.parse(previous);MI_HISTORY.products(old?.draft||old?.data||old,data);}catch(e){MI_HISTORY.fail(e);}
}
function bytes(v){return new TextEncoder().encode(JSON.stringify(v)).length;}
async function entityView(ST,head){
 const repo=MI_STEP_PAGES.repo(ST);
 if(head.v.entity.tx||head.v.entity.needsReport)head=await repo.settled();
 if(!head.v?.entity)throw Error('제품 저장 경로가 변경됐어요. 다시 불러와 주세요');
 return repo.snapshot(head);
}
async function saveEntity(ST,data,head,expectedVersion){
 const view=await entityView(ST,head),remote=MI_STEP_PAGES.decode(view.items);
 const editing=committed.get(data);
 if(editHead?.v?.entity&&editHead.v.entity.epoch!==view.epoch&&!editing)throw Error('제품 저장 경로가 변경됐어요. 새로고침해 주세요');
 if(expectedVersion!==undefined&&editing?.version!==expectedVersion)throw Error('제품 목록이 변경됐어요. 새로고침해 주세요');
 const base=draftAncestor||editing?.base||entityBase||(editHead&&!editHead.v?.entity?await fromHead(ST,editHead):null);
 if(!base)throw Error('제품 편집 기준을 다시 불러와 주세요');
 const next=JSON.stringify(base)===JSON.stringify(remote)?data:MI_STEP_PAGES.merge(base,data,remote);
 if(!next.prods.length)next.seq=Math.max(next.seq,remote.seq);
 const items=MI_STEP_PAGES.encode(next),edits=new Map();
 for(const id of new Set([...view.items.keys(),...items.keys()]))if(items.get(id)!==view.items.get(id))edits.set(id,items.get(id));
 const saved=await MI_STEP_PAGES.repo(ST).save(view.epoch,view.items,edits,view.versions);
 const result=MI_STEP_PAGES.decode(saved.items);
 entityBase=structuredClone(result);draftAncestor=null;
 editHead={n:saved.version,v:{entity:{epoch:saved.epoch}}};
 committed.set(result,{version:saved.version,base:entityBase});
 try{MI_HISTORY.products(remote,next);}catch(e){MI_HISTORY.fail(e);}
 return result;
}
// 제품 저장 전환: 옛 형식(앱 페이지 조각 v2 · 스텝마다 항목 페이지)을 제품 페이지(v3)로 옮긴다.
// 새로 만드는 페이지는 제품 목록 1개 + 제품 수만큼이다. 항목 페이지 형식이면 그 제품 페이지를 그대로 다시 쓴다(생성 0).
function migration(ST){
 const repo=MI_STEP_PAGES.repo(ST);
 return {
  run(progress=()=>{},automatic=false){
   if(migrationTask)return migrationTask;
   migrationTask=(async()=>{
    const head=await ST.propGet('mi.data.idx');
    if(head.v?.v===3||!head.v)return 0;
    if(head.v.entity){
     if(head.v.entity.tx||head.v.entity.needsReport)await repo.settled();
     const fresh=await ST.propGet('mi.data.idx');
     if(!fresh.v?.entity)return 0;
     const view=await entityView(ST,fresh),data=MI_STEP_PAGES.decode(view.items);
     const pages=new Map();
     for(const [id,page] of view.pages)if(id.startsWith('p:'))pages.set(decodeURIComponent(id.slice(2)),String(page));
     progress(0,data.prods.length);
     await save(ST,data,fresh.n,true,{adopt:{list:String(fresh.v.entity.list),pages,archive:fresh.v},progress});
     return data.prods.length;
    }
    if(!head.v.prods?.length||(automatic&&await MI_STEP_PAGES.retained(ST,head.v)))return 0;
    // 제품 행마다 페이지 ID가 붙으므로 목록이 한도에 가까우면 옮기지 않는다(페이지도 만들지 않음).
    if(bytes(head.v)+head.v.prods.length*40+80>32768)throw Object.assign(Error('제품 목록이 32KB 한도에 가까워 제품 페이지로 옮기지 못했어요'),{status:413});
    const data=await fromHead(ST,head,true);
    progress(0,data.prods.length);
    await save(ST,data,head.n,true,{migrate:true,progress});
    return data.prods.length;
   })().finally(()=>{migrationTask=null;});
   return migrationTask;
  },
  // 전환 전 원본 사용 = 지금 값을 앱 페이지 조각(v2)으로 다시 써서 고정한다. 전환 후 편집을 잃지 않는다.
  async rollback(){
   const head=await ST.propGet('mi.data.idx');
   if(head.v?.entity)return repo.rollback();
   if(head.v?.v===3){
    const data=await fromHead(ST,head,true);
    await save(ST,data,head.n,true,{legacy:true});
    return;
   }
   if(head.v?.prods&&!head.v.retained)await ST.propCommit('mi.data.idx',await MI_STEP_PAGES.retainOriginal(ST,head.v),head.n);
  },
  async restore(key){
   const head=await ST.propGet('mi.data.idx');
   if(head.v?.entity)return repo.restore(key);
   const data=await fromHead(ST,head,true);
   const next=await MI_PRODUCT_PAGES.restore(ST,head.v,data,key);
   return save(ST,next,head.n,true);
  }
 };
}
function scheduleMigration(ST,delay=500){
 const v=editHead?.v;
 if(ST.s.mode!=='online'||!ST.s.productWritable||!v||v.v===3||v.retained||ST.s.reloading)return;
 if(!v.entity&&!v.prods?.length)return;
 clearTimeout(migrationTimer);
 migrationTimer=setTimeout(()=>{
  const run=async()=>{
   if(ST.s.reloading||ST.s.writeDenied?.prop||ST.s.writeDenied?.page)return;
   const status=m=>{ST.s.productMigration=m;ST.notify();};
   try{
    const n=await migration(ST).run((done,total)=>status('제품 페이지 전환 '+done+'/'+total),true);
    if(n)status('제품 페이지 전환 완료');
   }catch(e){status('제품 전환 대기 · '+e.message);if(e.status!==403&&e.status!==413)scheduleMigration(ST,Math.min(delay*4,60000));}
  };
  if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:2500});else setTimeout(run,0);
 },delay);
}
async function save(ST,data,expectedVersion,retried,opts){
 opts=opts||{};
 if(ST.s.mode!=='online'){localEdit(data);return 'local';}
 var idx={...data,v:2,prods:[]},jobs=[],sizes=[];
 delete idx.list;delete idx.gone;
 var previous=await ST.propGet('mi.data.idx');
 if(expectedVersion!==undefined&&previous.n!==expectedVersion)throw Error('제품 목록이 변경됐어요. 새로고침 후 다시 시도해 주세요');
 if(previous.v?.entity&&!opts.adopt)return saveEntity(ST,data,previous,expectedVersion);
 if(editHead?.v?.entity&&!opts.adopt)throw Error('제품 원본 사용으로 경로가 바뀌었어요. 새로고침해 주세요');
 const keepOriginal=!opts.adopt&&!opts.migrate&&await MI_STEP_PAGES.retained(ST,previous.v);
 // 제품 페이지(v3)를 쓰는 경우: 이미 v3이거나 전환 중. '전환 전 원본 사용'이면 앱 페이지(v2)에 둔다.
 const paged=!opts.legacy&&!keepOriginal&&(previous.v?.v===3||!!opts.migrate||!!opts.adopt);
 const prevRows=previous.v?.prods||[];
 if(!data.prods.length)idx.seq=Math.max(idx.seq,previous.v?.seq||0);
 var submitted=data;
 if(expectedVersion===undefined&&(draftAncestor||(editHead&&editHead.n!==previous.n))){
  data=MI_STEP_PAGES.merge(draftAncestor||await fromHead(ST,editHead),data,await fromHead(ST,previous));
  idx.seq=data.seq;idx.mods=data.mods;
 }
 var stamp=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 var list=null,gone=[];
 if(paged){
  list=previous.v?.list||opts.adopt?.list||await MI_PRODUCT_PAGES.ensureList(ST,opts.adopt?.list);
  idx.v=3;idx.list=list;
  const keys=new Set(data.prods.map(p=>p.key));
  gone=[...prevRows.filter(o=>o.page&&!keys.has(o.key)).map(o=>({key:o.key,id:o.id,page:o.page})),
   ...(previous.v?.gone||[]).filter(g=>!keys.has(g.key)&&!prevRows.some(o=>o.key===g.key))].slice(0,30);
  if(gone.length)idx.gone=gone;
 }
 var done=0;
 for(var p of data.prods){
  var parts=[[]],size=bytes({s:[]});
  for(var step of p.steps){
   var n=bytes(step)+1;
   if(n+10>32768)throw new Error('스텝 '+step.r[0]+'의 크기가 32KB를 넘어요');
   if(size+n>CH&&parts[parts.length-1].length){parts.push([]);size=bytes({s:[]});}
   parts[parts.length-1].push(step);size+=n;
  }
  var prior=prevRows.find(function(old){return old.key===p.key;});
  var page=null;
  if(paged){
   page=prior?.page||opts.adopt?.pages?.get(p.key)||(previous.v?.gone||[]).find(g=>g.key===p.key)?.page||
    await MI_PRODUCT_PAGES.ensurePage(ST,list,p);
   page=String(page);
  }
  var samePage=(prior?.page||null)===(page||null);
  var keys=[];
  for(var i=0;i<parts.length;i++){
   var oldKey=samePage&&prior&&(prior.chunks?prior.chunks[i]:i<(prior.parts||1)?p.key+(i?'.'+i:''):null);
   var value={s:parts[i]};
   if(oldKey&&chunkCache.get(cacheKey(ST,oldKey))===JSON.stringify(value)){keys.push(oldKey);continue;}
   var chunk=p.key+'.'+stamp+'.'+i;
   keys.push(chunk);jobs.push([chunk,value,page]);
  }
  var {steps,page:_page,...fields}=p;idx.prods.push({...fields,chunks:keys,...(page?{page}:{})});
  sizes.push(parts.map(rows=>rows.length));
  if(opts.progress)opts.progress(++done,data.prods.length);
 }
 if(bytes(idx)>32768)throw new Error('제품·상세 목록이 속성 한도 32KB를 넘어요');
 if(keepOriginal||opts.legacy)idx=await MI_STEP_PAGES.retainOriginal(ST,idx);
 var priorRows=opts.adopt?Promise.resolve(null):MI_HISTORY.priorProducts(previous.v,k=>chunkCache.get(cacheKey(ST,k)),(k,row)=>ST.propGetOn(row?.page,'mi.data.p.'+k),chunkKeys);
 var staged=[],publishing=false;
 try{
  for(var job of jobs){
   // 새 조각 이름은 매번 고유하므로 바로 만든다(조회 왕복 없음). 이미 있으면 덮어쓴다.
   await ST.propCommitOn(job[2],'mi.data.p.'+job[0],job[1],0).catch(e=>{if(e.status===409||e.status===400)return ST.propGetOn(job[2],'mi.data.p.'+job[0]).then(c=>ST.propCommitOn(job[2],'mi.data.p.'+job[0],job[1],c.n));throw e;});
   staged.push(job);
  }
  if(opts.migrate||opts.adopt){
   // 전환은 옮긴 조각을 다시 읽어 값이 같은지 확인한 뒤에만 공개한다.
   for(var job of jobs){
    var back=(await ST.propGetOn(job[2],'mi.data.p.'+job[0])).v;
    if(JSON.stringify(back)!==JSON.stringify(job[1]))throw Error('제품 전환 값 검증 실패 · '+job[0]);
   }
   if(opts.adopt)await ST.propPut('mi.data.archive',{entity:opts.adopt.archive,at:Date.now()});
  }
  publishing=true;var published=await ST.propCommit('mi.data.idx',idx,previous.n);
  committed.set(data,{version:published&&published.version?published.version.number:0,parts:sizes});
  editHead={v:structuredClone(idx),n:published?.version?.number||previous.n+1};
  draftAncestor=null;
  scheduleMigration(ST);
 }catch(e){
  // 응답이 끊겨 목록 교체 여부가 불명확하면 참조 중일 수 있는 조각은 보존한다.
  if(!publishing||[400,401,403,409,413].includes(e.status)){
   var cleaned=await Promise.allSettled(staged.map(function(j){return ST.propDeleteOn(j[2],'mi.data.p.'+j[0]);}));
   if(cleaned.some(function(r){return r.status==='rejected';}))throw new Error(e.message+' · 임시 조각 정리 실패');
   if(publishing&&!retried&&expectedVersion===undefined&&editHead&&[400,409].includes(e.status)
     &&(await ST.propGet('mi.data.idx')).n!==previous.n)return save(ST,submitted,undefined,true,opts);
  }
  throw e;
 }
 priorRows.then(old=>{if(old)MI_HISTORY.products(old,data);}).catch(MI_HISTORY.fail);
 jobs.forEach(function(job){chunkCache.set(cacheKey(ST,job[0]),JSON.stringify(job[1]));});
 if(paged){
  // 제품 페이지: 이전 판 3개를 복원용으로 남기고, 본문 표를 다시 그린다. 옛 앱 페이지 조각(v2)은 지운다.
  const after=MI_PRODUCT_PAGES.after(ST,previous.v,idx,data,{adopt:opts.adopt,migrate:opts.migrate});
  if(opts.migrate||opts.adopt)await after;
  else after.catch(e=>{ST.s.productMigration='제품 페이지 반영 대기 · '+e.message;ST.notify();});
  return data===submitted?'online':data;
 }
 // 목록 교체 후 참조가 끝난 조각만 정리한다. 제품 페이지에 있는 조각(되돌리기 전 v3)은 복원용으로 남긴다.
 var retained=new Set(idx.prods.flatMap(function(p){return p.chunks;}));
 for(var old of prevRows){
  if(old.page)continue;
  for(var k of chunkKeys(old))if(!keepOriginal&&!opts.legacy&&!retained.has(k)){
   chunkCache.delete(cacheKey(ST,k));
   try{await ST.propDelete('mi.data.p.'+k);}catch(e){if(e.status!==404)throw new Error('제품 저장 완료 · 이전 조각 정리 실패 · '+e.message);}
  }
 }
 return data===submitted?'online':data;
}
function chunkKeys(p){return p.chunks||Array.from({length:p.parts||1},function(_,i){return p.key+(i?'.'+i:'');});}
var cleanBase;
async function load(ST,useCache,restoreDraft){
 if(ST.s.mode!=='online')return localGet(!useCache);
 if(restoreDraft)draftAncestor=structuredClone(restoreDraft.base||localData||empty());
 async function read(){
  var head=useCache&&ST.firstProperty?await ST.firstProperty('mi.data.idx',localIndexHead):await ST.propGet('mi.data.idx'),idx=head.v;
  if(useCache)editHead=structuredClone(head);
  if(!idx)return null;
  if(idx.entity){
   if(useCache&&localData&&head.n===localVersion&&!idx.entity.tx&&!idx.entity.needsReport){
    cleanBase=entityBase=structuredClone(localData);
    return localData;
   }
   const view=await entityView(ST,head),result=MI_STEP_PAGES.decode(view.items);
   const base=structuredClone(result);
   committed.set(result,{version:view.version,base});
   if(useCache){
    entityBase=base;
    if(!restoreDraft)try{localSet(result);}catch(e){console.warn('제품 캐시 저장 실패',e.name);}
   }
   return result;
  }
  if(useCache)entityBase=null;
  if(useCache&&localData&&head.n===localVersion&&Array.isArray(localParts)&&idx.prods.length===localData.prods.length&&idx.prods.every((p,i)=>p.key===localData.prods[i].key&&Array.isArray(localParts[i])&&localParts[i].length===chunkKeys(p).length)){
   // 다음 편집에서도 변경되지 않은 조각을 그대로 참조할 수 있게 원본 경계를 복원한다.
   idx.prods.forEach(function(p,i){
    if(!p.chunks||(idx.v!==2&&idx.v!==3))return;
    var start=0,rows=localData.prods[i].steps;
    chunkKeys(p).forEach(function(k,j){
     var count=localParts[i][j];
     chunkCache.set(cacheKey(ST,k),JSON.stringify({s:rows.slice(start,start+count)}));start+=count;
    });
   });
   cleanBase=structuredClone(localData);return localData;
  }
  var {retained,list,gone,...source}=idx;
  var data={...source,seq:idx.seq||0,mods:idx.mods||DEF_MODS.slice(),prods:[]};
  var keys=idx.prods.flatMap(chunkKeys),pieces=new Map(),owner=new Map();
  idx.prods.forEach(p=>chunkKeys(p).forEach(k=>owner.set(k,p.page)));
  // 게시 시 매번 새 이름을 받는 세대 조각만 색인 변경을 넘어 재사용한다.
  if(useCache&&localChunks&&localParts&&localData){
   const needed=new Set(keys);
   localData.prods.forEach((p,i)=>{
    let offset=0;
    (localChunks[i]||[]).forEach((k,j)=>{
     const count=localParts[i]?.[j];
     if(Number.isSafeInteger(count)&&needed.has(k)&&k.startsWith(p.key+'.')&&/^[a-z0-9]+-[a-z0-9]+\.\d+$/.test(k.slice(p.key.length+1))){
      const rows=p.steps.slice(offset,offset+count);
      if(rows.length===count){pieces.set(k,rows);chunkCache.set(cacheKey(ST,k),JSON.stringify({s:rows}));}
     }
     offset+=count;
    });
   });
   keys=keys.filter(k=>!pieces.has(k));
  }
  for(var i=0;i<keys.length;i+=6){
   await Promise.all(keys.slice(i,i+6).map(async function(k){
    var value=(await ST.propGetOn(owner.get(k),'mi.data.p.'+k)).v;
    if(!value||!Array.isArray(value.s))throw new Error('스텝 조각을 읽지 못했어요 · '+k);
    chunkCache.set(cacheKey(ST,k),JSON.stringify(value));pieces.set(k,value.s);
   }));
  }
  data.prods=idx.prods.map(function(p){var {chunks,parts,page,...fields}=p;return {...fields,steps:chunkKeys(p).flatMap(k=>pieces.get(k))};});
  migrate(data);
  if(useCache&&!restoreDraft){
   var parts=idx.prods.map(p=>chunkKeys(p).map(k=>pieces.get(k).length));
   try{localSet(data,head.n,parts);}catch(e){console.warn('제품 캐시를 기기에 보관하지 못했어요',e.name);}
  }
  return data;
 }
 var result;
 try{result=await read();}catch(e){
  if(MI_CACHE.denied(e.status)){MI_CACHE.invalidate('products');throw e;}
  result=await read();
 }
 return result;
}
async function clear(ST){
 if(ST.s.mode==='online')await save(ST,empty());
 if(ST.s.mode==='online')localSet(null);else localEdit(null);
}

/* ── 열 짝 맞춤 기억 (사람별: mi4.impmap → 개인 속성으로 같이 저장됨) ── */
function mapKey(source){return source==='PKG'?'mi4.impmap.PKG':'mi4.impmap';}
function mapGet(source){try{var s=localStorage.getItem(mapKey(source));return s?JSON.parse(s):null;}catch(e){return null;}}
function mapSet(rows,hdr,map,defProd,source){try{localStorage.setItem(mapKey(source),JSON.stringify({sig:sig(rows,hdr),hdr:hdr,map:map,defProd:defProd||''}));}catch(e){}}

return {warm,forget,draftBase:()=>draftAncestor||cleanBase,migration:migration,scheduleMigration:scheduleMigration,copySteps:copySteps,routeId:routeId,localEdit:localEdit,recipes:recipes,linkUrl:linkUrl,localSet:localSet,FIELDS:FIELDS,LABEL:LABEL,parse:parse,looksHeader:looksHeader,guess:guess,build:build,merge:merge,count:count,apply:apply,save:save,load:load,clear:clear,mapGet:mapGet,mapSet:mapSet,stageOf:stageOf,iso:iso,rowOf:rowOf,dateOf:dateOf,statusOf:statusOf,localGet:localGet,sig:sig};
})();
