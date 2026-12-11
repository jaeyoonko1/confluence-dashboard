/* 시작 감시(2/2): 셸이 그려졌으면 대기 문구를 치우고, 아니면 오류 상자를 그린다 (CSS 가 깨져도 보이도록 인라인 스타일) */
(function(){
 var root=document.getElementById('mi');if(!root||root.getAttribute('data-boot'))return;root.setAttribute('data-boot','1');
 var B=window.MI_BOOT||{errs:[],note:function(){},stop:function(){}};
 function wait(){var w=root.querySelector('.mi-boot');if(w)w.parentNode.removeChild(w);}
 function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'\x26amp;','<':'\x26lt;','>':'\x26gt;','"':'\x26quot;'}[c];});}
 // 문법 오류는 위치가 안 나오므로, 어느 블록의 몇째 줄이 깨졌는지 줄을 반씩 잘라 찾아 둔다
 function locate(){
  var out=[];
  Array.prototype.forEach.call(root.querySelectorAll('script'),function(s,i){
   var t=s.textContent;
   try{new Function(t);}catch(e){
    var L=t.split('\n'),lo=1,hi=L.length;
    while(lo<hi){var m=(lo+hi)>>1,bad=false;try{new Function(L.slice(0,m).join('\n'));}catch(x){bad=x.message===e.message;}if(bad)hi=m;else lo=m+1;}
    out.push('스크립트 '+i+' ('+(L[1]||'').slice(0,40)+') '+lo+'째 줄 · '+e.message+'\n'+(L[lo-1]||'').slice(0,400));
   }
  });
  return out;
 }
 function show(){
  wait();
  try{locate().forEach(function(x){B.errs.push(x);});}catch(x){}
  if(root.querySelector('.mi-bootfail'))return;
  var errs=B.errs.length?B.errs:['오류 메시지 없이 화면이 그려지지 않았어요'];
  var report='MI 플랫폼 '+(root.getAttribute('data-version')||'')+' 시작 실패\n'+navigator.userAgent+'\n\n'+errs.join('\n\n');
  var box=document.createElement('div');box.className='mi-bootfail';box.setAttribute('role','alert');
  box.style.cssText='box-sizing:border-box;margin:16px;padding:14px 16px;border:1px solid #d70015;border-radius:10px;background:#fff5f5;color:#1d1d1f;font:13px/1.5 system-ui,-apple-system,"Malgun Gothic",sans-serif;max-height:calc(100% - 32px);overflow:auto';
  box.innerHTML='<b style="font-size:14px;color:#d70015">MI 플랫폼을 시작하지 못했어요</b>'+
   '<div style="margin:4px 0 8px;color:#4a4a4f">버전 '+esc(root.getAttribute('data-version')||'')+' · 아래 내용을 복사해서 담당자에게 보내 주세요. 저장된 데이터는 지워지지 않았어요.</div>'+
   '<pre style="margin:0 0 10px;padding:8px;background:#fff;border:1px solid rgba(0,0,0,.12);border-radius:6px;white-space:pre-wrap;word-break:break-all;font:12px/1.45 ui-monospace,Consolas,monospace;max-height:240px;overflow:auto">'+esc(errs.join('\n\n'))+'</pre>'+
   '<button type="button" data-boot="copy" style="font:inherit;padding:4px 10px;margin-right:6px;border-radius:6px;border:1px solid rgba(0,0,0,.2);background:#fff;cursor:pointer">오류 복사</button>'+
   '<button type="button" data-boot="reload" style="font:inherit;padding:4px 10px;margin-right:6px;border-radius:6px;border:1px solid rgba(0,0,0,.2);background:#fff;cursor:pointer">다시 열기</button>'+
   '<button type="button" data-boot="cache" style="font:inherit;padding:4px 10px;border-radius:6px;border:1px solid rgba(0,0,0,.2);background:#fff;cursor:pointer" title="서버에서 받은 기기 사본만 지웁니다. 쓰던 초안은 그대로 둡니다">기기 사본 비우고 다시 열기</button>';
  box.addEventListener('click',function(e){
   var b=e.target.closest&&e.target.closest('[data-boot]');if(!b)return;
   var k=b.getAttribute('data-boot');
   if(k==='copy'){try{navigator.clipboard.writeText(report).then(function(){b.textContent='복사했어요';},function(){b.textContent='복사 실패';});}catch(x){b.textContent='복사 실패';}}
   else if(k==='reload')location.reload();
   else if(k==='cache'){var done=function(){location.reload();};try{var r=indexedDB.deleteDatabase('mi-platform-copies');r.onsuccess=r.onerror=r.onblocked=done;setTimeout(done,1500);}catch(x){done();}}
  });
  root.insertBefore(box,root.firstChild);
 }
 function ok(){return !!root.querySelector('.host .app .side');}
 if(ok()){wait();setTimeout(function(){B.stop();},8000);}
 else show();
})();
