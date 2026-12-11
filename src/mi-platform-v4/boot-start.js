/* 시작 감시(1/2): 시작 중 오류를 모아 두었다가, 화면이 안 그려지면 빈 화면 대신 오류 상자로 보여 준다 */
var MI_BOOT=(function(){
 var errs=[],t0=Date.now();
 function note(text){if(errs.length<12)errs.push(String(text||'알 수 없는 오류').slice(0,700));}
 function onError(e){note(e.error&&e.error.stack?e.error.stack:(e.message||'')+(e.filename?' @ '+e.filename+':'+e.lineno+':'+e.colno:''));}
 function onReject(e){var r=e.reason;note('(약속 거부) '+(r&&r.stack?r.stack:r&&r.message?r.message:r));}
 window.addEventListener('error',onError);
 window.addEventListener('unhandledrejection',onReject);
 return {errs:errs,note:note,t0:t0,stop:function(){window.removeEventListener('error',onError);window.removeEventListener('unhandledrejection',onReject);}};
})();
