"""임시 모듈 두 데이터 모드와 페이지 속성 병합 회귀 검사."""
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import Error, sync_playwright
from check import BUILD, PREVIEW, ROOT, SRC, run

MODULE = """
MI_MODULES.register({
 id:'probe',label:'검사 모듈',lenses:['work'],
 render(c,arg){return '<button'+c.A(c.sheet('상세'))+'>'+c.esc(arg||'열기')+'</button>';},
 sheet(c,v){c.openSheet('<button'+c.A(c.action('처리'))+'>'+c.esc(v)+'</button>');},
 action(c,v){c.toast(v);},
 widget:{label:'검사 위젯',render(){return '위젯 본문';}},
 search(c){return [{label:'검사 상세',action:c.sheet('검색 결과')}];}
});
"""

STORE_CHECK = """
async () => {
 const properties=new Map(), notices=[];
 const store={s:{mode:'online'},
  async propGet(k){return properties.get(k)||{n:0,v:null};},
  async propCommit(k,v,n){
   if(JSON.stringify(v).length>32768)throw Error('oversize');
   if((properties.get(k)?.n||0)!==n)throw Object.assign(Error('conflict'),{status:409});
   properties.set(k,{v,n:n+1});
  },
  async propDelete(k){properties.delete(k);}
 };
 const make=()=>miModuleStore('probe',{hosted:true,toast:m=>notices.push(m)},store);
 const a=make(), b=make(), large='가😀'.repeat(15000);
 await Promise.all([a.load(),b.load()]);
 await Promise.all([a.save([{id:'a',large}]),b.save([{id:'b'}])]);
 const rows=await a.load();
 if(rows.length!==2||rows.find(x=>x.id==='a').large!==large)throw Error('merge');
 await b.load();
 await a.save([],['b']);
 let conflict=false;
 try{await b.save([{id:'b',value:2}]);}catch(e){conflict=notices.some(m=>m.includes('변경'));}
 if(!conflict||(await b.load()).length!==1)throw Error('stale write');
 const before=properties.get('mi.module.probe');
 store.propCommit=async()=>{throw Error('쓰기 실패');};
 try{await a.save([{id:'c'}]);}catch(e){}
 if(!notices.at(-1).includes('쓰기 실패')||properties.get('mi.module.probe')!==before)throw Error('failure');
}
"""


def main():
    with TemporaryDirectory() as directory, sync_playwright() as pw:
        temp = Path(directory)
        shutil.copytree(ROOT / SRC, temp / SRC)
        (temp / BUILD.parent).mkdir()
        shutil.copy2(ROOT / BUILD, temp / BUILD)
        (temp / PREVIEW.parent).mkdir()
        (temp / SRC / 'modules/probe.js').write_text(MODULE, encoding='utf-8')
        run([sys.executable, BUILD], temp)
        try:
            browser = pw.chromium.launch(channel='chrome')
        except Error:
            browser = pw.chromium.launch()
        url = (temp / PREVIEW).as_uri()
        for query in ('', '?plain=1'):
            page = browser.new_page()
            page.goto(url + query)
            page.locator('[data-a="go:mod-probe"]').click()
            page.locator('[data-a="modsheet:probe:상세"]').click()
            page.locator('[data-a="mod:probe:처리"]').click()
            page.keyboard.press('Escape')
            page.keyboard.press('Control+k')
            page.locator('#mi-pq').fill('검사 상세')
            page.locator('#mi-pq').press('Enter')
            page.get_by_role('button', name='검색 결과').wait_for()
            page.goto(url + '?plain=1&lens=work#/today')
            page.locator('[data-a="wedit"]').first.click()
            page.locator('[data-a="wgallery:side"]').first.click()
            page.locator('[data-a="wput:mod-probe:side"]').click()
            page.locator('[data-wid="mod-probe"]').filter(has_text='위젯 본문').wait_for()
            page.goto(url + '?lens=lead#/mod-probe')
            assert not page.locator('[data-a="go:mod-probe"],[data-a="modsheet:probe:상세"]').count()
            page.close()
        page = browser.new_page()
        page.goto(url)
        page.evaluate(STORE_CHECK)
        browser.close()


if __name__ == '__main__':
    main()
