"""저장 재검토(12/11) 0단계: 활동 이력 묶음 저장, 펼치기 실패 기억, 429 재시도를 합성 Confluence에서 확인한다."""
import json

from playwright.sync_api import Error, expect, sync_playwright

from check_mod_entity import fixture_for
from check_mod_perf import fixture, STORAGE
from check_products import open_macro


def until(page, script, timeout=10000):
    # wait_for_function 은 async 함수의 Promise 를 기다리지 않으므로 직접 반복 확인한다.
    for _ in range(timeout // 100):
        if page.evaluate(script):
            return
        page.wait_for_timeout(100)
    raise AssertionError("시간 초과 · " + script)


def edit(page, value):
    page.locator('[data-a="go:product/P0"]').first.click()
    page.locator('[data-grid="s0-0"][data-field="name"]').click()
    page.locator(".grid-input").fill(value)
    page.locator(".grid-input").press("Enter")


def history_without_pages(browser):
    props = fixture(1, 3)
    server = fixture_for(browser, props)
    page, _, errors, _ = open_macro(browser, STORAGE, props)
    edit(page, "합성 변경 1")
    until(page, "async()=>(await MI_HISTORY.store().inspect()).length===1")
    edit(page, "합성 변경 2")
    until(page, "async()=>(await MI_HISTORY.store().inspect()).length===2")
    head = props["mi.module.history"]
    assert head["value"]["v"] == 3 and len(head["value"]["segs"]) == 2, head
    # 변경 1건마다 페이지를 만들던 이전 방식과 달리 페이지가 생기지 않는다.
    assert not [p for p in server.pages.values() if "활동 이력" in p["title"]], [p["title"] for p in server.pages.values()]
    # 옛 항목 페이지 이력은 묶음으로 옮긴다.
    page.evaluate("""async()=>{
      const repo=MI_ENTITY.open('history','활동 이력',MI_STORE,()=>{});
      await MI_STORE.propDelete('mi.module.history');
      const row={id:'옛-1',at:Date.now()-1000,actor:'합성 사용자',account:'demo',kind:'스텝',scope:'P0 / S000',item:'s0-1',op:'변경',steps:['s0-1'],changes:[['메모',null,'옛 이력']]};
      await repo.migrate({n:0,head:null,items:new Map([[row.id,JSON.stringify(row)]])});
    }""")
    assert props["mi.module.history"]["value"].get("entity")
    page.evaluate("MI_HISTORY.upgrade()")
    head = props["mi.module.history"]["value"]
    assert head["v"] == 3 and len(head["segs"]) == 1 and head["archive"].startswith("mi.entity.legacy.history."), head
    page.locator('[data-a="go:mod-history"]').first.click()
    page.locator('[data-a="mod:history:reload"]').click()
    expect(page.locator(".content tbody tr").filter(has_text="옛 이력")).to_have_count(1)
    edit(page, "합성 변경 3")
    until(page, "async()=>(await MI_HISTORY.store().inspect()).some(r=>JSON.stringify(r.changes).includes('합성 변경 3'))")
    assert len(props["mi.module.history"]["value"]["segs"]) == 2
    assert not errors, errors
    page.close()


def expand_memory_and_429(browser):
    props = fixture(1, 3)
    page, _, errors, _ = open_macro(browser, STORAGE, props, fail_expand=True)
    long = []
    page.on("request", lambda r: long.append(r.url) if "/content/101?" in r.url and "metadata.properties" in r.url else None)
    page.wait_for_function("MI_STORE.s.mode==='online'")
    page.reload()
    page.wait_for_function("MI_STORE.s.mode==='online' && !!MI_STORE.s.expandFallback")
    assert long == [], long  # 새로고침에서는 실패할 긴 펼치기를 다시 보내지 않는다.
    limited = []
    def once(route):
        if not limited:
            limited.append(route.request.url)
            return route.fulfill(status=429, headers={"Retry-After": "1"}, json={})
        route.fallback()
    page.route("**/property/mi.data.idx", once)
    value = page.evaluate("MI_STORE.propGet('mi.data.idx').then(r=>r.n)")
    assert limited and value == props["mi.data.idx"]["version"]["number"]
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        history_without_pages(browser)
        expand_memory_and_429(browser)
        browser.close()
