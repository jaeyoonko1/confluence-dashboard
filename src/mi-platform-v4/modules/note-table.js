/* 노트 원본은 셀 문자열을 유지한다. 계산 결과는 편집 화면과 월별 사본에서 공유한다. */
var MI_TABLE = (function(){
 const numeric=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
 function coord(ref){
  const [,letters,row]=/^([A-Z]+)(\d+)$/i.exec(ref);
  let col=0;
  for(const ch of letters.toUpperCase())col=col*26+ch.charCodeAt(0)-64;
  return [+row-1,col-1];
 }
 function address(r,c){
  let letters='';
  for(c++;c;c=Math.floor((c-1)/26))letters=String.fromCharCode(65+(c-1)%26)+letters;
  return letters+(r+1);
 }
 function fail(message){throw new Error(message);}
 function calculator(grid){
  const cache=new Map(),active=new Set(),width=grid.reduce((m,row)=>Math.max(m,row.length),0);
  let remaining=250000;
  function read(r,c){
   if(--remaining<0)fail('#LIMIT!');
   if(r<0||r>=grid.length||c<0||c>=width)fail('#REF!');
   const raw=String(grid[r][c]??'').trim();
   if(!raw.startsWith('='))return numeric.test(raw)?Number(raw):String(grid[r][c]??'');
   const key=r+','+c;
   if(active.has(key))fail('#CYCLE!');
   if(cache.has(key)){const value=cache.get(key);if(value instanceof Error)throw value;return value;}
   if(raw.length>4096||active.size>=128)fail('#LIMIT!');
   active.add(key);
   try{
    const tokens=raw.slice(1).match(/#REF!|[A-Z]+\d*|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[^\s]/gi)||[];
    if(tokens.length>256)fail('#LIMIT!');
    let i=0;
    function take(t){if(tokens[i]===t){i++;return true;}return false;}
    function need(t){if(!take(t))fail('#ERROR!');}
    function scalar(v){if(v==='')return 0;if(typeof v!=='number')fail('#VALUE!');return v;}
    function atom(){
     if(take('+'))return scalar(atom());
     if(take('-'))return -scalar(atom());
     if(take('(')){const n=expr();need(')');return n;}
     const t=(tokens[i++]||'').toUpperCase();
     if(t==='#REF!')fail(t);
     if(numeric.test(t))return Number(t);
     if(/^[A-Z]+\d+$/.test(t))return read(...coord(t));
     if(!['SUM','AVERAGE','MIN','MAX','COUNT'].includes(t))fail('#ERROR!');
     need('(');
     let count=0,sum=0,min=Infinity,max=-Infinity;
     function add(n){if(typeof n==='number'){count++;sum+=n;min=Math.min(min,n);max=Math.max(max,n);}}
     if(!take(')')){
      do{
       if(/^[A-Z]+\d+$/i.test(tokens[i])&&tokens[i+1]===':'){
        const [r,c]=coord(tokens[i]);i+=2;
        if(tokens[i]==='#REF!')fail('#REF!');
        if(!/^[A-Z]+\d+$/i.test(tokens[i]))fail('#ERROR!');
        const [y,x]=coord(tokens[i++]);
        if(r<0||y<0||Math.max(y,r)>=grid.length||Math.max(x,c)>=width)fail('#REF!');
        for(let a=Math.min(r,y);a<=Math.max(r,y);a++)for(let b=Math.min(c,x);b<=Math.max(c,x);b++)add(read(a,b));
       }else if(/^[A-Z]+\d+$/i.test(tokens[i])&&[',',')'].includes(tokens[i+1]))add(read(...coord(tokens[i++])));
       else add(expr());
      }while(take(','));
      need(')');
     }
     if(t==='AVERAGE'&&!count)fail('#DIV/0!');
     return {SUM:sum,COUNT:count,AVERAGE:sum/count,MIN:count?min:0,MAX:count?max:0}[t];
    }
    function product(){let n=atom();while(['*','/'].includes(tokens[i])){const op=tokens[i++],v=scalar(atom());n=scalar(n);if(op==='/'&&!v)fail('#DIV/0!');n=op==='*'?n*v:n/v;}return n;}
    function expr(){let n=product();while(['+','-'].includes(tokens[i])){const op=tokens[i++],v=scalar(product());n=scalar(n);n=op==='+'?n+v:n-v;}return n;}
    const result=expr();if(i!==tokens.length)fail('#ERROR!');if(typeof result==='number'&&!Number.isFinite(result))fail('#NUM!');
    cache.set(key,result);return result;
   }catch(error){const reason=error instanceof RangeError?new Error('#LIMIT!'):error;cache.set(key,reason);throw reason;}
   finally{active.delete(key);}
  }
  return (r,c)=>{const raw=String(grid[r][c]??'');if(!raw.trim().startsWith('='))return raw;
   try{return String(read(r,c));}catch(error){return error.message;}};
 }
 const commands={ra:'행 추가',rd:'행 삭제',ru:'행 위로',rn:'행 아래로',ca:'열 추가',cd:'열 삭제',cu:'열 왼쪽',cn:'열 오른쪽',merge:'셀 병합',split:'병합 해제'};
 function render(line,escape,edit){
  const value=calculator(line.tb),covered=new Map();
  const width=line.tb.reduce((m,row)=>Math.max(m,row.length),0);
  for(const span of Array.isArray(line.spans)?line.spans:[]){
   if(!Array.isArray(span)||span.length!==4||!span.every(Number.isSafeInteger))continue;
   const [r,c,h,w]=span;
   if(r<0||c<0||h<1||w<1||r+h>line.tb.length||c+w>width)continue;
   for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)covered.set(y+','+x,y===r&&x===c?' rowspan="'+h+'" colspan="'+w+'"':null);
  }
  const rows=line.tb.map((row,r)=>{
   const tag=r?'td':'th';let cells='';
   for(let c=0;c<width;c++){const span=covered.get(r+','+c);if(span===null)continue;
    cells+='<'+tag+(span||'')+(edit?' contenteditable="plaintext-only" data-r="'+r+'" data-c="'+c+'"':'')+'>'+escape(value(r,c))+'</'+tag+'>';}
   return '<tr>'+cells+'</tr>';
  }).join('');
  const table='<table'+(edit?' class="jtab"':'')+'><tbody>'+rows+'</tbody></table>';
  if(!edit)return table;
  return '<div class="jx" tabindex="-1" contenteditable="false">'+table+'<select class="jtable-op" aria-label="표 편집"><option value="">표 편집</option>'+Object.entries(commands).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select><small> 범위 선택 · Shift+클릭</small></div>';
 }
 function change(line,cmd,a,b){
  const rows=line.tb.length,cols=line.tb.reduce((m,row)=>Math.max(m,row.length),0);
  let spans=line.spans||[];
  if(cmd==='merge'||cmd==='split'){
   const r=Math.min(a[0],b[0]),c=Math.min(a[1],b[1]),h=Math.abs(a[0]-b[0])+1,w=Math.abs(a[1]-b[1])+1;
   if(cmd==='merge'){
    if(h*w===1)fail('첫 셀을 누른 뒤 끝 셀을 Shift+클릭하세요.');
    if(spans.some(([y,x,n,m])=>y<r+h&&y+n>r&&x<c+w&&x+m>c))fail('겹치는 병합을 먼저 해제하세요.');
    for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++){
     if((y!==r||x!==c)&&line.tb[y][x])fail('기준 셀 외에 값이 있어 병합할 수 없어요.');
    }
    spans=[...spans,[r,c,h,w]];
   }else {const keep=spans.filter(([y,x])=>y!==a[0]||x!==a[1]);if(keep.length===spans.length)fail('병합된 셀을 선택하세요.');spans=keep;}
  }else{
   const axis=cmd[0]==='r'?0:1,pos=a[axis],n=axis?cols:rows,op=cmd[1],order=Array.from({length:n},(_,i)=>i);
   if(op==='a')order.splice(pos+1,0,-1);
   else if(op==='d'){if(n===1)fail('마지막 행·열은 지울 수 없어요.');order.splice(pos,1);}
   else{const to=pos+(op==='u'?-1:1);if(to<0||to>=n)fail('표의 경계예요.');[order[pos],order[to]]=[order[to],order[pos]];}
   const dest=new Map(order.map((old,i)=>[old,i]));
   spans=spans.map(span=>{
    const next=span.slice(),start=span[axis],size=span[axis+2];
    if(op==='d'&&pos===start&&size>1)fail('병합을 해제한 뒤 기준 셀을 삭제하세요.');
    const mapped=Array.from({length:size},(_,i)=>dest.get(start+i)).filter(i=>i!==undefined);
    if(!mapped.length)return null;
    if(op!=='a'&&mapped.some((v,i)=>v!==mapped[0]+i))fail('병합을 해제한 뒤 이동하세요.');
    next[axis]=mapped[0];next[axis+2]=mapped.at(-1)-mapped[0]+1;
    return next[2]*next[3]>1?next:null;
   }).filter(Boolean);
   const grid=axis?line.tb.map(row=>order.map(c=>row[c]??'')):order.map(r=>Array.from({length:cols},(_,c)=>line.tb[r]?.[c]??''));
   function rewrite(text){
    return text.replace(/\b([A-Z]+\d+)\b(?:\s*:\s*\b([A-Z]+\d+)\b)?/gi,(token,first,last)=>{
     const p=coord(first),q=last?coord(last):p;
     if([p,q].some(([r,c])=>r<0||c<0||r>=rows||c>=cols))return '#REF!';
     let lo=Math.min(p[axis],q[axis]),hi=Math.max(p[axis],q[axis]);
     const ascending=p[axis]<=q[axis];
     if(op==='d'){
      if(lo===hi&&lo===pos)return '#REF!';
      if(lo===pos)lo++;if(hi===pos)hi--;
     }
     if(op==='u'||op==='n'){
      const to=dest.get(pos);
      const inside=v=>v>=lo&&v<=hi;
      if(lo!==hi&&inside(pos)!==inside(to))fail('이동하면 수식 범위가 나뉘어요.');
      if(lo===hi)lo=hi=dest.get(lo);
     }else{lo=dest.get(lo);hi=dest.get(hi);}
     p[axis]=ascending?lo:hi;q[axis]=ascending?hi:lo;
     return address(...p)+(last?':'+address(...q):'');
    });
   }
   line.tb=grid.map(row=>row.map(raw=>String(raw).trimStart().startsWith('=')?rewrite(raw):raw));
  }
  if(spans.length)line.spans=spans;else delete line.spans;
  line.tableRevision=MI_NOTE.id();
 }
 function combine(base,left,right,same){
  if(!base?.tb||!left?.tb||!right?.tb)return null;
  const meta=({tb,...rest})=>rest;
  if(!same(meta(base),meta(left))||!same(meta(base),meta(right)))return null;
  if(left.tb.length!==base.tb.length||right.tb.length!==base.tb.length)return null;
  const tb=[];
  for(let r=0;r<base.tb.length;r++){
   const b=base.tb[r],l=left.tb[r],v=right.tb[r],row=[];
   for(let c=0;c<Math.max(b.length,l.length,v.length);c++){
    if(l[c]!==v[c]&&l[c]!==b[c]&&v[c]!==b[c])return null;
    row.push((l[c]===b[c]?v[c]:l[c])??'');
   }tb.push(row);
  }return {...base,tb};
 }
 function install(host,S,save,toast,escape,composing){
  const state=new WeakMap(),selector='.jtab [data-r]';
  const point=cell=>[+cell.dataset.r,+cell.dataset.c];
  const line=node=>S.jr[node.closest('.jr').dataset.day][+node.closest('.jl').dataset.i];
  function select(cell,a,b){
   const box=cell.closest('.jx');state.set(box,{a,b});
   for(const el of box.querySelectorAll(selector)){const [r,c]=point(el);
    el.classList.toggle('jtable-selected',r>=Math.min(a[0],b[0])&&r<=Math.max(a[0],b[0])&&c>=Math.min(a[1],b[1])&&c<=Math.max(a[1],b[1]));}
  }
  host.addEventListener('mousedown',e=>{
   if(e.button!==0)return;
   const cell=e.target.closest(selector);if(!cell)return;
   const p=point(cell),prior=state.get(cell.closest('.jx'));
   if(e.shiftKey&&prior){e.preventDefault();select(cell,prior.a,p);}else select(cell,p,p);
  });
  host.addEventListener('focusin',e=>{
   const cell=e.target.closest(selector);if(!cell)return;
   const [r,c]=point(cell);select(cell,[r,c],[r,c]);
   const raw=line(cell).tb[r][c]??'';if(cell.textContent!==raw)cell.textContent=raw;
  });
  function commitCell(e){
   const cell=e.target.closest(selector);if(!cell)return;
   const [r,c]=point(cell),row=line(cell).tb[r];
   if((row[c]??'')===cell.textContent)return;
   while(row.length<c)row.push('');
   row[c]=cell.textContent;save();
  }
  host.addEventListener('input',e=>{if(!e.isComposing&&!composing())commitCell(e);});
  host.addEventListener('compositionend',commitCell);
  host.addEventListener('focusout',e=>{
   const cell=e.target.closest(selector);if(!cell||!cell.isConnected||composing())return;
   const value=calculator(line(cell).tb);
   for(const el of cell.closest('table').querySelectorAll('[data-r]')){const display=value(...point(el));if(display!==el.textContent)el.textContent=display;}
  });
  host.addEventListener('change',e=>{
   const menu=e.target.closest('.jtable-op');if(!menu)return;
   const cmd=menu.value;menu.value='';if(!cmd||composing())return;
   const box=menu.closest('.jx'),sel=state.get(box);
   if(!sel){toast('표에서 셀을 먼저 선택하세요.');return;}
   const data=line(box);
   try{change(data,cmd,sel.a,sel.b);}catch(error){toast(error.message);return;}
   save();box.outerHTML=render(data,escape,true);
  });
 }
 return {render,install,combine};
})();
