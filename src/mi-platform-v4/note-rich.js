/* 편집 DOM, 클립보드, 속성, 월별 XHTML에서 같은 인라인 허용 목록을 사용한다. */
var MI_RICH=(function(){
 function escape(value){return String(value).replace(/&/g,'\x26amp;').replace(/</g,'\x26lt;').replace(/>/g,'\x26gt;').replace(/"/g,'\x26quot;');}
 function url(value){try{var u=new URL(value);return /^https?:$/.test(u.protocol)?u.href:'';}catch(e){return '';}}
 function color(value){return /^(#[a-f0-9]{3,8}|rgb[a]?\([0-9.,% ]+\)|[a-z]{1,20})$/i.test(value||'')?value:'';}
 function children(node){return Array.from(node.childNodes,serialize).join('');}
 function serialize(n){
  if(n.nodeType===3)return escape(n.data);
  if(n.nodeType!==1)return '';
  var tag=n.localName;
  if(['script','style','iframe','object','template','svg','math','img','input','link','meta'].includes(tag))return '';
  var inner=children(n);
  if(tag==='br')return '\n';
  if(['p','div','li','tr'].includes(tag))return inner+'\n';
  if(tag==='td'||tag==='th')return inner+'\t';
  var tags={b:'strong',strong:'strong',i:'em',em:'em',u:'u',s:'s',strike:'s',del:'s',mark:'mark'};
  if(Object.hasOwn(tags,tag))inner='<'+tags[tag]+'>'+inner+'</'+tags[tag]+'>';
  if(tag==='a'&&url(n.getAttribute('href')))inner='<a href="'+escape(url(n.getAttribute('href')))+'">'+inner+'</a>';
  var fg=color(n.style.color||n.getAttribute('color')),bg=color(n.style.backgroundColor);
  if(fg||bg)inner='<span style="'+(fg?'color:'+fg+';':'')+(bg?'background-color:'+bg+';':'')+'">'+inner+'</span>';
  if(n.style.fontWeight==='bold'||Number(n.style.fontWeight)>=600)inner='<strong>'+inner+'</strong>';
  if(n.style.fontWeight==='normal'||n.style.fontWeight==='400')inner='<span style="font-weight:normal">'+inner+'</span>';
  if(n.style.fontStyle==='italic')inner='<em>'+inner+'</em>';
  if(n.style.textDecorationLine.includes('underline'))inner='<u>'+inner+'</u>';
  if(n.style.textDecorationLine.includes('line-through'))inner='<s>'+inner+'</s>';
  return inner;
 }
 function clean(html){var t=document.createElement('template');t.innerHTML=html;return children(t.content);}
 return {clean:clean,children:children,url:url,escape:escape};
})();
