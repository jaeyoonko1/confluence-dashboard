/* 속성에 공개된 제품과 스텝의 읽기용 Confluence 사본. 화면을 열 때는 실행하지 않는다. */
var MI_STEP_PAGES=(function(){
'use strict';
const api='/rest/api/content', delay=3000;
const notice='<p>앱에서 자동으로 만드는 읽기용 사본입니다. 수정은 앱에서 해 주세요.</p>';
let timer,running=false;
function escape(value){
 return MI_STORE.esc(String(value??'').replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,''));
}
function table(rows){
 return notice+'<table><tbody>'+rows.filter(([,v])=>v!=null&&v!=='').map(([k,v])=>
  '<tr><th>'+k+'</th><td>'+escape(v).replace(/\r?\n/g,'<br/>')+'</td></tr>').join('')+'</tbody></table>';
}
function productBody(p){
 return table([['제품',p.id],['출처',p.source],['종류',p.type],['TD',p.td],['PL',p.pl],['계획 준비율',p.plan==null?'':p.plan+'%']]);
}
function stepBody(s,d){
 const r=s.r;
 return table([['스텝 코드',r[0]],['공정 시점',r[1]],['MI 포인트',r[2]],['상세',d?.name],['상세 PLAN',d?.plan],
  ['상세 한도견본',d?.link],['모듈',r[3]],['셋업 단계',MI_DATA.STAGES[r[4]]],['담당',r[5]],['Lot 도착',s.lot],
  ['PRP',r[7]],['상태',({orange:'주의',red:'위험',green:'정상'})[r[8]]||r[8]],['메모',r[9]],['EQP TYPE',s.eqp],
  ['PPID',(s.ppid||[]).join(', ')],['한도견본',s.link]]);
}
function prefix(st){return 'mi-step-pages:'+encodeURIComponent(JSON.stringify([st.s.space,st.s.pid,st.s.user]))+':';}
function enqueue(st,version,changes){
 if(!changes.length)return false;
 try{localStorage.setItem(prefix(st)+version,JSON.stringify(changes));resume(st);return true;}
 catch(e){report(st,e);return false;}
}
function report(st,error){
 st.s.stepCopyError=error?'스텝 사본 갱신 실패 · '+error.message:'';
 if(error)console.warn(st.s.stepCopyError);
 st.notify();
}
function resume(st,wait=delay){
 clearTimeout(timer);
 timer=setTimeout(()=>run(st),wait);
}
async function children(st,parent){
 const pages=new Map();
 let start=0;
 for(;;){
  const list=await st.http('GET',api+'/'+parent+'/child/page?limit=100&start='+start);
  for(const page of list.results){
   const suffix=page.title.match(/ · \[MI [^\]]+\]$/);
   if(suffix)pages.set(suffix[0],page);
  }
  if(!list._links?.next||!list.results.length)return pages;
  start+=list.results.length;
 }
}
async function upsert(st,parent,page,title,html,version){
 const payload={type:'page',title,body:{storage:{representation:'storage',value:html}}};
 if(!page)return st.http('POST',api,{...payload,space:{key:st.s.space},ancestors:[{id:parent}]});
 const current=await st.http('GET',api+'/'+page.id+'?expand=version,body.storage,ancestors');
 if(String(current.ancestors.at(-1)?.id)!==String(parent))throw Error('사본의 상위 페이지가 변경됐습니다');
 if(current.title===title&&current.body.storage.value===html)return current;
 // 다른 사용자가 더 최근 원본을 공개했다면 최신 색인으로 다시 시작한다.
 if((await st.propGet('mi.data.idx')).n!==version)throw Error('원본이 변경되어 다시 확인합니다');
 payload.version={number:current.version.number+1,minorEdit:true};
 return st.http('PUT',api+'/'+page.id,payload);
}
function title(name,suffix){return Array.from(name).slice(0,Math.max(1,115-suffix.length)).join('')+suffix;}
async function synchronize(st,keys){
 const touched=new Map();
 for(const key of keys){
  for(const [pk,steps] of JSON.parse(localStorage.getItem(key)||'[]')){
   if(!touched.has(pk))touched.set(pk,new Set());
   for(const sk of steps)touched.get(pk).add(sk);
  }
 }
 const head=await st.propGet('mi.data.idx');
 const products=(head.v?.prods||[]).filter(p=>touched.has(p.key));
 if(!products.length)return;
 const rootTitle='스텝·MI 포인트 · '+st.s.pid;
 const found=await st.http('GET',api+'?type=page&spaceKey='+encodeURIComponent(st.s.space)+'&title='+encodeURIComponent(rootTitle)+'&expand=ancestors');
 let root=found.results[0];
 if(root&&String(root.ancestors.at(-1)?.id)!==String(st.s.pid))throw Error('같은 제목의 부모 페이지가 다른 위치에 있습니다');
 if(!root)root=await upsert(st,st.s.pid,null,rootTitle,notice,head.n);
 const parents=await children(st,root.id);
 // 한 번에 한 요청만 보낸다. 목록은 변경된 제품마다 한 번씩 페이지 단위로 읽는다.
 for(const p of products){
  const suffix=' · [MI '+st.s.pid+' '+p.key+']';
  const parent=await upsert(st,root.id,parents.get(suffix),title(p.id,suffix),productBody(p),head.n);
  const dirty=touched.get(p.key);
  if(!dirty.size)continue;
  const steps=await MI_IMPORT.copySteps(st,p);
  const existing=await children(st,parent.id),details=new Map((p.details||[]).map(d=>[d.key,d]));
  const finished=new Set();
  for(const s of steps){
   const tag=' · [MI '+st.s.pid+' '+p.key+' '+s.key+']';
   if(!dirty.has(s.key)&&(!dirty.has(null)||existing.has(tag)))continue;
   await upsert(st,parent.id,existing.get(tag),title(s.r[0]+' '+s.r[1],tag),stepBody(s,details.get(s.detail)),head.n);
   finished.add(s.key);
   // 대량 가져오기 도중 탭이 닫히면 마지막 묶음부터 이어 간다.
   if(finished.size===50){
    for(const key of keys){
     const pending=localStorage.getItem(key);
     if(!pending)continue;
     const rows=JSON.parse(pending).map(([pk,ids])=>[pk,pk===p.key?ids.filter(id=>!finished.has(id)):ids]);
     localStorage.setItem(key,JSON.stringify(rows));
    }
    finished.clear();
   }
  }
 }
}
async function run(st){
 if(running||st.s.mode!=='online'||st.s.reloading)return;
 running=true;
 let retry=false;
 try{
  const keys=Object.keys(localStorage).filter(k=>k.startsWith(prefix(st)));
  if(!keys.length)return;
  await synchronize(st,keys);
  keys.forEach(k=>localStorage.removeItem(k));
  report(st,null);
 }catch(e){report(st,e);retry=true;}
 finally{running=false;if(retry||Object.keys(localStorage).some(k=>k.startsWith(prefix(st))))resume(st,retry?30000:delay);}
}
// 두 사용자의 저장 기준이 다르면 제품·상세·스텝의 고정 키로 병합한다.
function merge(base,local,remote){
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function field(b,l,r){
  if(same(b,l)||same(l,r))return r;
  if(same(b,r))return l;
  throw Error('같은 제품 항목이 변경됐어요. 새로고침 후 확인해 주세요');
 }
 function records(b,l,r,combine){
  const map=rows=>new Map(rows.map(row=>[row.key,row]));
  const before=map(b),ours=map(l),theirs=map(r),result=[];
  for(const key of new Set([...theirs.keys(),...ours.keys()])){
   const prev=before.get(key),left=ours.get(key),right=theirs.get(key);
   const value=combine&&prev&&left&&right?combine(prev,left,right):field(prev,left,right);
   if(value)result.push(value);
  }
  return result;
 }
 function product(b,l,r){
  const p={...r};
  for(const key of Object.keys({...b,...l,...r})){
   p[key]=['steps','details'].includes(key)?records(b[key]||[],l[key]||[],r[key]||[]):field(b[key],l[key],r[key]);
  }
  return p;
 }
 return {...remote,seq:Math.max(local.seq,remote.seq),mods:[...new Set([...remote.mods,...local.mods])],
  prods:records(base.prods,local.prods,remote.prods,product)};
}
async function fillMissing(st){
 const head=await st.propGet('mi.data.idx');
 const changes=(head.v?.prods||[]).map(p=>[p.key,[null]]);
 if(!changes.length)return '저장된 제품이 없습니다';
 if(!enqueue(st,'seed-'+head.n,changes))throw Error(st.s.stepCopyError);
 return '누락된 제품·스텝 사본을 순서대로 만듭니다';
}
return {enqueue,resume,merge,fillMissing};
})();
