/* 담당 계정과 스텝 카드는 기존 제품 스냅샷에서 필요한 때만 읽는다. */
const MI_STEP_CARD=(()=>{
 const names=value=>String(value||'').split('/').map(s=>s.trim()).filter(s=>s&&s!=='—');
 function matches(who,owners,user,display,primary=false){
  if(!owners?.length&&who===display&&display&&display!=='—')return true;
  const list=names(who);
  return (primary?list.slice(0,1):list).some(name=>{
   const entry=owners?.find(o=>o.name===name);
   return entry?entry.account===user:name===display;
  });
 }
 function accounts(steps){
  const result=new Map();
  for(const s of steps)for(const name of names(s.r[5])){
   if(!result.has(name))result.set(name,new Set());
   const account=s.owners?.find(o=>o.name===name)?.account;
   if(account)result.get(name).add(account);
  }
  return result;
 }
 function fields(steps,labels,esc){
  const known=accounts(steps);
  return [...new Set(labels.flatMap(names))].map(name=>{
   const choices=known.get(name),value=choices?.size===1?[...choices][0]:'';
   return '<label class="row-f">'+esc(name)+'<input class="in" data-owner-name="'+esc(name)+'" value="'+esc(value)+'" placeholder="Confluence 사용자 이름"></label>';
  }).join('');
 }
 async function readFields(container,store){
  const bindings=new Map();
  const checked=new Map();
  for(const input of container.querySelectorAll('[data-owner-name]')){
   let account=input.value.trim();
   if(account&&account!==input.defaultValue&&store.s.mode==='online'){
    if(!checked.has(account)){
     const found=await store.http('GET','/rest/api/user?username='+encodeURIComponent(account));
     if(!found.username||found.username.toLowerCase()!==account.toLowerCase())throw Error('계정을 확인해 주세요 · '+account);
     checked.set(account,found.username);
    }
    account=checked.get(account);
   }
   if(account||input.defaultValue)bindings.set(input.dataset.ownerName,account);
  }
  return bindings;
 }
 function assign(step,bindings){
  const owners=names(step.r[5]).map(name=>({name,account:bindings.has(name)?bindings.get(name):step.owners?.find(o=>o.name===name)?.account})).filter(o=>o.account);
  if(owners.length)step.owners=owners;else delete step.owners;
 }
 function keywords(x){
  const terms=[x.name,x.m,x.mod,x.easy,...[].concat(x.aliases||[]),...(x.ppid||[])].filter(Boolean);
  const initial=ch=>'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((ch.charCodeAt(0)-44032)/588)];
  return terms.map(term=>{
   const initials=term.replace(/[가-힣]/g,initial);
   return [term,initials,initials.trim().split(/\s+/).map(word=>word[0]).join('')].join(' ');
  }).join(' ');
 }
 function card(p,s,products,{A,esc},editable){
  const field=(k,v)=>'<dt>'+k+'</dt><dd>'+esc(v||'—')+'</dd>';
  const owner=names(s.r[5])[0];
  const related=[];
  if(s.r[2]&&s.r[2]!=='—') outer:for(const other of products)if(other.key!==p.key){
   for(const step of other.steps)if(step.r[2]===s.r[2]&&(!s.eqp||step.eqp===s.eqp)){
    related.push('<button class="btn sm"'+A('stepcard:'+step.key)+'>'+esc(other.id+' · '+step.r[0]+' '+step.r[1])+'</button>');
    if(related.length===3)break outer;
   }
  }
  return '<div class="sh-b"><div class="h2">'+esc(p.id+' · '+s.r[0])+'<span class="sp"></span><button class="btn sm"'+A('closesheet')+'>닫기</button></div><dl class="fl">'+field('스텝',s.r[1])+field('검사 방식',s.r[2])+field('담당',s.r[5])+field('PPID',(s.ppid||[]).join(', '))+field('설명',s.easy||'아직 설명이 없어요')+'</dl>'+
   (editable?'<button class="btn sm"'+A('stepwrite:'+s.key)+'>설명 '+(s.easy?'편집':'쓰기')+'</button> ':'')+
   (!s.easy&&owner?'<button class="btn sm"'+A('stepexplain:'+s.key)+'>'+esc(owner)+'에게 설명 부탁</button>':'')+
   (related.length?'<div class="h2">같은 방식의 다른 제품</div>'+related.join(''):'')+'</div>';
 }
 function mount({products,lookup,modal,canEditProduct,meOf,dataPersist,closeModal,render,mh,A,esc,openModal,openSheet,toast,seVal,requestSteps,request}){
  function ownerMap(){
   if(!canEditProduct())return;
   var steps=products().flatMap(p=>p.steps);
   openModal(mh('담당 계정 맞추기')+'<div class="m-b">'+fields(steps,steps.map(s=>s.r[5]),esc)+'</div><div class="m-f"><button class="btn"'+A('closemodal')+'>취소</button><button class="btn pri"'+A('ownersave')+'>저장</button></div>');
  }
  async function ownerSave(button){
   if(!button||button.disabled)return;
   button.disabled=true;
   try{
    const values=await readFields(modal,MI_STORE);
    if(!button.isConnected||!modal.classList.contains('on'))return;
    for(const p of products())for(const s of p.steps)assign(s,values);
    dataPersist();closeModal();render(true);
   }catch(e){toast('담당 계정 저장 실패 · '+e.message);button.disabled=false;}
  }
  function stepCardAction(action,key){
   const p=lookup(key),s=p?.steps.find(s=>s.key===key);
   if(!s){toast('스텝을 찾지 못했어요');return;}
   const editable=matches(s.r[5],s.owners,MI_STORE.s.user,meOf()[0]);
   if(action==='stepcard')return openSheet(card(p,s,products(),{A,esc},editable));
   if((action==='stepwrite'||action==='stepsave')&&!editable){toast('정·부 담당자가 설명을 편집할 수 있어요');return;}
   if(action==='stepwrite')return openModal(mh('스텝 설명')+'<div class="m-b"><label>쉬운 설명<textarea class="ta" id="mi-easy">'+esc(s.easy||'')+'</textarea></label><label>별칭 (쉼표로 구분)<input class="in" id="mi-alias" value="'+esc([].concat(s.aliases||[]).join(', '))+'"></label></div><div class="m-f"><button class="btn"'+A('closemodal')+'>취소</button><button class="btn pri"'+A('stepsave:'+key)+'>저장</button></div>');
   if(action==='stepsave'){
    if(!canEditProduct())return;
    s.easy=seVal('mi-easy');s.aliases=seVal('mi-alias').split(',').map(x=>x.trim()).filter(Boolean);
    dataPersist();closeModal();return stepCardAction('stepcard',key);
   }
   const target=requestSteps().find(x=>x.sk===key),owner=names(s.r[5])[0];
   if(!target||!owner)return;
   request(target,s);

  }
  return {ownerMap,ownerSave,stepCardAction};
 }
 return {names,matches,fields,readFields,assign,keywords,card,mount};
})();
