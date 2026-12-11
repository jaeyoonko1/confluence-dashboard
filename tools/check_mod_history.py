"""활동 이력의 저장 경계, 보관 한도와 스텝 화면을 합성 데이터로 확인한다."""
from pathlib import Path

from playwright.sync_api import Error, expect, sync_playwright

from check_mod_perf import fixture
from check_products import open_macro

ROOT = Path(__file__).resolve().parents[1]
STORAGE = ROOT / "src/mi-platform-v4/mi-platform-v4-storage.xml"
PREVIEW = ROOT / "preview/mi-platform-v4-mockup.html"


def hosted(browser):
    props = fixture(1, 1)
    page, _, errors, _ = open_macro(browser, STORAGE, props)
    page.locator('[data-a="go:product/P0"]').first.click()
    cell = page.locator('[data-grid="s0-0"][data-field="name"]')
    cell.click()
    editor = page.locator(".grid-input")
    editor.fill("합성 변경")
    editor.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    expect(editor).to_be_focused()
    assert "mi.module.history" not in props
    editor.press("Enter")
    page.locator('[data-a="go:mod-history/s0-0"]').click()
    row = page.locator(".content tbody tr").filter(has_text="합성 공정 0 → 합성 변경")
    expect(row).to_contain_text("합성 사용자 (demo)")
    page.reload()
    expect(row).to_be_visible()
    page.locator('[data-a="mod:history:kind/요청"]').click()
    expect(row).to_have_count(0)
    page.locator('[data-a="mod:history:kind/스텝"]').click()
    expect(row).to_be_visible()
    other, _, other_errors, _ = open_macro(browser, STORAGE, props, account="worker2")
    other.wait_for_function("MI_STORE.s.mode==='online'")
    other.evaluate("""async () => {
      const store=miModuleStore('issues',{hosted:true,toast(){}},MI_STORE);
      await store.load();
      await store.save([{id:'합성-1',title:'합성 이슈',links:['s0-0']}]);
    }""")
    other.locator('[data-a="go:mod-history"]').first.click()
    expect(other.locator(".content tbody tr").filter(has_text="합성 이슈")).to_contain_text("worker2")
    page.locator('[data-a="mod:history:kind/"]').click()
    page.locator('[data-a="mod:history:reload"]').click()
    expect(page.locator(".content tbody tr")).to_have_count(2)
    actors = page.get_by_role("combobox", name="변경자")
    actors.select_option("worker2")
    page.get_by_role("button", name="변경자 적용").click()
    expect(page.locator(".content tbody tr")).to_have_count(1)
    props["mi.item"] = {"value": {"id": "R-2500", "sk": "s0-0", "who": "합성 담당"},
                        "version": {"number": 1}}
    other.evaluate("""() => MI_STORE.itemSave('201',{id:'R-2500',sk:'s0-0',who:'새 담당'})""")
    other.locator('[data-a="mod:history:kind/요청"]').click()
    expect(other.locator(".content tbody tr")).to_contain_text("합성 담당 → 새 담당")
    page.close()
    other.close()
    assert not errors + other_errors, errors + other_errors


def local(browser):
    page = browser.new_page()
    page.goto(PREVIEW.as_uri() + "?plain=1")
    page.evaluate("""async () => {
      const app={plain:true,hosted:false,toast(){}};
      window.records=MI_HISTORY.open(app);
      await records.load();
      window.source=miModuleStore('issues',app,MI_STORE);
      await source.load();
      const item={id:'합성-2',title:'가'.repeat(20000)};
      await source.save([item]);await source.save([], [item.id]);await source.save([item]);
      const notes=miModuleStore('notes2',app,MI_STORE);
      await notes.load();await notes.save([{id:'합성 개인 노트',text:'개인 전용 문장'}]);
      localStorage.setItem('mi4.jr',JSON.stringify({day:[{t:'개인 전용 문장'}]}));
    }""")
    page.wait_for_function("async () => (await records.inspect(true)).length===3")
    page.evaluate("""async () => {
      const rows=await records.load();
      if(rows.filter(r=>r.op==='추가').length!==2||!rows.some(r=>r.op==='삭제')||
         JSON.stringify(rows).includes('개인 전용 문장'))throw Error('undo/privacy');
      const chunks=Object.keys(localStorage).filter(k=>k.includes('mi.module.history.'));
      // 저장 1번은 조각 추가 + 목록 1회다(전체를 다시 쓰지 않음).
      const head=JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.endsWith('mi.module.history'))]).v;
      if(head.v!==3||head.segs.length!==3)throw Error('append segments '+JSON.stringify(head));
      if(chunks.length<2||chunks.some(k=>new Blob([JSON.stringify(JSON.parse(localStorage[k]).v)]).size>32768))
        throw Error('chunk size');
      const now=Date.now(), sample=rows[0];
      const other=MI_HISTORY.open({plain:true,hosted:false,toast(){}});
      await other.load();
      await Promise.all([records.append([{...sample,id:'동시-A',at:now}]),other.append([{...sample,id:'동시-B',at:now}])]);
      const merged=await records.load();
      if(!['동시-A','동시-B'].every(id=>merged.some(r=>r.id===id)))throw Error('concurrent writers');
      await records.append([{...sample,id:'old',at:0},...Array.from({length:501},(_,i)=>({
        ...sample,changes:[],id:'합성'+i,at:now+i}))]);
      const retained=await records.load();
      if(retained.length!==500||retained.some(r=>r.id==='old'||r.id==='합성0'))throw Error('retention');
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k.includes('mi.module.history'))throw Error('합성 이력 쓰기 실패');
        return original.call(this,k,v);
      };
      await source.save([{id:'합성-2',title:'본 저장 완료'}]);
    }""")
    page.wait_for_function("async () => (await source.inspect(true))[0].title==='본 저장 완료'")
    page.locator('[data-a="go:mod-history"]').first.click()
    expect(page.locator(".content")).to_contain_text("활동 이력 저장 실패")
    page.reload()
    expect(page.locator(".content")).to_contain_text("500건")
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        hosted(browser)
        local(browser)
        browser.close()
