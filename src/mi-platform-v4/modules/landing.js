/* 첫 화면의 선택 기능. 현재 화면에 이미 적재된 데이터만 사용한다. */
const MI_LANDING=(()=>{
 function status(s,hosted){
  if(s.mode==='checking')return '연결 확인 중';
  if(!hosted&&s.mode!=='online')return '단독 미리보기 · 이 브라우저에만 저장';
  if(s.mode!=='online')return '팀 공간에 연결할 수 없어요 · REST 접근 확인 필요';
  const needs=[];
  if(s.writeDenied?.prop)needs.push('페이지 속성 편집');
  if(s.writeDenied?.page)needs.push('하위 페이지 추가');
  return needs.length?needs.join(' · ')+' 권한 필요 (403)':'연결됨';
 }
 function request(s){
  const space=s.spaceName||s.space||document.querySelector('meta[name="ajs-space-name"],meta[name="ajs-space-key"]')?.content||'[공간 이름]';
  const needs=[];
  if(s.writeDenied?.prop)needs.push('앱 페이지의 속성 편집');
  if(s.writeDenied?.page)needs.push('하위 페이지 추가');
  return space+' 공간에서 MI 플랫폼을 사용하려고 합니다. '+(needs.join(' 및 ')||'REST 사용자·페이지 조회, 앱 페이지 속성 편집 및 하위 페이지 추가')+' 권한을 확인해 주세요.';
 }
 function external(url,A){
  return '<button class="btn ghost sm"'+A('landingCopy:한도견본·EDM 문서를 열람하려고 합니다. 다음 자료의 읽기 권한을 부여해 주세요. '+url)+'>권한 신청 문장 복사</button>';
 }
 function newRow(A){
  const items=[['문제','이슈','landingNew:issues'],['시험','평가','landingNew:evals'],['부탁','요청','ask'],['메모','오늘 일지','go:notes']];
  return '<div class="landing-new">'+items.map(([label,title,action])=>'<button class="btn sm" title="'+title+'"'+A(action)+'>'+label+'</button>').join('<span aria-hidden="true">·</span>')+'</div>';
 }
 function inspections({D,pts,productLabel,stg,esc,A,name}){
  const owner=name.split('/')[0].trim(), rows=[];
  for(const p of D.products){
   for(const x of pts(p.id)){
    if(!MI_STEP_CARD.matches(x.who,x.owners,MI_STORE.s.user,owner,true))continue;
    const days=x.lot?MI_IMPORT.dateOf(x.lot)?.dday:x.dd;
    const lot=days==null?'미정':days===0?'D-day':days>0?'D-'+days:'D+'+(-days);
    const label=[productLabel(p.id),x.code,x.name,x.m].filter(Boolean).join(' · ');
    const recipes=(x.ppid||[]).map(id=>'<button class="chip" title="PPID 복사"'+A('landingCopy:'+id)+'>'+esc(id)+'</button>').join('');
    rows.push('<div class="landing-point"><span class="ell" title="'+esc(label)+'">'+esc(label)+'</span><span aria-label="'+esc(D.STAGES[x.stage])+'" title="'+esc(D.STAGES[x.stage])+'">'+stg(x.stage,x.st,x)+'</span><span>Lot '+lot+'</span>'+recipes+'</div>');
   }
  }
  return '<section class="card"><div class="h2">내 검사 항목</div>'+(rows.join('')||'<div class="t3">내가 담당하는 검사 항목이 없어요.</div>')+'</section>';
 }
 return {status,request,external,newRow,inspections};
})();
