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


WRITE = [{"operation": "update", "targetType": "page"}]


def entity_to_product_pages(browser):
    """사내 현재 상태(스텝마다 항목 페이지)를 제품 페이지로 옮길 때 기존 제품 페이지를 다시 쓰고 새 페이지를 만들지 않는다."""
    props = fixture(2, 50)
    server = fixture_for(browser, props)
    server.page_limit = 100
    page, _, errors, _ = open_macro(browser, STORAGE, props)
    page.wait_for_function("MI_STORE.s.mode==='online'")
    original = page.evaluate("MI_IMPORT.load(MI_STORE)")
    page.evaluate("""async()=>{
      const head=await MI_STORE.propGet('mi.data.idx'),data=await MI_IMPORT.load(MI_STORE);
      await MI_STEP_PAGES.repo(MI_STORE).migrate({n:head.n,head:head.v,items:MI_STEP_PAGES.encode(data)});
    }""")
    entity = props["mi.data.idx"]["value"]["entity"]
    pages_before = set(server.pages)
    assert len(pages_before) == 106  # 목록 + 카탈로그 + 제품 2 + 상세 2 + 스텝 100 (옛 방식)
    page.close()
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE)
    page.wait_for_function("MI_STORE.s.productMigration==='제품 페이지 전환 완료'", timeout=60000)
    idx = props["mi.data.idx"]["value"]
    assert idx["v"] == 3 and idx["list"] == entity["list"], idx
    assert set(server.pages) == pages_before, "새 페이지를 만들지 않는다"
    assert props["mi.data.archive"]["value"]["entity"]["entity"]["epoch"] == entity["epoch"]
    for row in idx["prods"]:
        assert "p:" + row["key"] in json.dumps(server.properties[row["page"]], ensure_ascii=False)
        assert "읽기용 사본" in server.pages[row["page"]]["body"]["storage"]["value"]
    assert "mi-product" in server.pages[entity["list"]]["body"]["storage"]["value"]
    data = page.evaluate("MI_IMPORT.load(MI_STORE)")
    assert json.dumps(data["prods"], sort_keys=True) == json.dumps(original["prods"], sort_keys=True)
    # 보관 페이지 정리: 전환 2주 전에는 막고, 2주 뒤에는 옛 항목 페이지만 휴지통으로 보낸다.
    info = page.evaluate("MI_PRODUCT_PAGES.archived(MI_STORE).then(i=>[i.count,i.waitDays])")
    assert info == [103, 14], info
    assert "2주" in page.evaluate("MI_PRODUCT_PAGES.purge(MI_STORE).catch(e=>e.message)")
    props["mi.data.archive"]["value"]["at"] -= 15 * 86400000
    start = len(server.calls)
    assert page.evaluate("MI_PRODUCT_PAGES.purge(MI_STORE)") == 103
    deleted = {p for m, p, _ in server.calls[start:] if m == "DELETE"}
    assert len(deleted) == 103 and not deleted & {r["page"] for r in idx["prods"]} and entity["list"] not in deleted
    assert not errors, errors
    page.close()


def missing_item_page(browser):
    """항목 페이지(요청·이슈 등)를 Confluence에서 지워도 나머지 항목은 열린다."""
    props = fixture(1, 1)
    server = fixture_for(browser, props)
    page, _, errors, _ = open_macro(browser, STORAGE, props)
    page.wait_for_function("MI_STORE.s.mode==='online'")
    page.evaluate("""async()=>{
      const store=miModuleStore('issues',{hosted:true,toast(){}},MI_STORE);
      await store.load();
      await store.save([1,2,3,4,5,6].map(i=>({id:'합성-'+i,title:'합성 이슈 '+i})));
    }""")
    victim = next(pid for pid, p in server.pages.items() if "합성-3" in json.dumps(server.properties[pid], ensure_ascii=False))
    server.properties[victim] = {}
    notes = []
    rows = page.evaluate("""async()=>{
      const notes=[];const repo=MI_ENTITY.open('issues','이슈',MI_STORE,m=>notes.push(m));
      const view=await repo.snapshot(await repo.settled());
      return [[...view.items.keys()],notes];
    }""")
    assert sorted(rows[0]) == ["합성-1", "합성-2", "합성-4", "합성-5", "합성-6"] and "1건" in rows[1][0], rows
    assert not errors, errors
    page.close()


NEW_STEPS = """async(n)=>{const d=await MI_IMPORT.load(MI_STORE);
 for(let i=0;i<n;i++)d.prods[0].steps.push({key:'n'+Date.now().toString(36)+i,detail:'d0',r:['N'+i,'합성 신규 '+i,'검사','기타',0,'담당',null,'v1','',''],ppid:['합성-B']});
 await MI_IMPORT.save(MI_STORE,d);await MI_PRODUCT_PAGES.flushAll();}"""
EDIT_ONE = """async()=>{const d=await MI_IMPORT.load(MI_STORE);d.prods[0].steps[3].r[9]='메모 '+Date.now();await MI_IMPORT.save(MI_STORE,d);await MI_PRODUCT_PAGES.flushAll();}"""


def inhouse_budget(browser):
    """사내 흉내: 100스텝 등록·1칸 수정의 요청 수와 페이지 생성(=메일) 상한, 사내에서 막힌 요청을 쓰지 않는지."""
    props = fixture(1, 100)
    server = fixture_for(browser, props)
    server.page_limit = 100
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE)
    log = []
    page.on("request", lambda r: log.append((r.method, r.url)) if "/rest/" in r.url else None)
    page.wait_for_function("MI_STORE.s.productMigration==='제품 페이지 전환 완료'", timeout=60000)
    assert len(server.pages) == 2  # 목록 + 제품 1 (12/11 사내: 스텝 100개 = 페이지 100개·메일 100통)
    page.evaluate(EDIT_ONE)  # 활동 이력 요약 페이지는 처음 한 번만 생긴다.
    page.wait_for_timeout(300)
    def measure(script, *args):
        log.clear()
        pages = len(server.pages)
        page.evaluate(script, *args)
        page.wait_for_timeout(300)
        return len(log), len(server.pages) - pages
    bulk, created = measure(NEW_STEPS, 100)
    assert created == 0 and bulk <= 30, (bulk, created, log)
    calls, created = measure(EDIT_ONE)
    assert created == 0 and calls <= 20, (calls, created, log)
    blocked = [u for m, u in log if "/descendant/" in u or "is%20not%20empty" in u or "is not empty" in u]
    assert not blocked, blocked
    print(f"사내 흉내: 100스텝 등록 {bulk}회 · 1칸 수정 {calls}회 · 페이지 생성 0", flush=True)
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
        entity_to_product_pages(browser)
        missing_item_page(browser)
        inhouse_budget(browser)
        browser.close()
