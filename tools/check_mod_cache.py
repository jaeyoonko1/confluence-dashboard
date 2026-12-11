"""합성 Confluence 매크로에서 실제 IndexedDB, 첫 화면, 개정별 요청과 권한 철회를 확인한다."""
import base64
import json
from statistics import median

from playwright.sync_api import Error, expect, sync_playwright

from check_mod_perf import STORAGE, SWITCH, fixture
from check_mod_entity import fixture_for
from check_products import open_macro


PROBE = """(() => {
 const fetchServer=window.fetch, log=window.traffic=[];
 const account=sessionStorage.getItem('account');
 if(account)window.AJS={params:{remoteUser:account}};
 let released;
 const gate=new Promise(r=>released=r);
 window.release=()=>{sessionStorage.removeItem('hold'); released();};
 window.metrics={html:0};
 window.fetch=async(url,opts)=>{
   const entry={url,method:opts.method,at:performance.now()}; log.push(entry);
   if(sessionStorage.getItem('hold'))await gate;
   const response=await fetchServer(url,opts);entry.done=performance.now();return response;
 };
})()"""


def ready(page):
    page.wait_for_function("MI_STORE.journalVersion()!==undefined && !MI_STORE.s.reloading")


def held_reload(page):
    page.evaluate("sessionStorage.setItem('hold','1')")
    page.reload()
    page.wait_for_function("traffic.length>=2")


def verify(browser):
    props = fixture(3, 8)
    head = props["mi.data.idx"]
    for i, product in enumerate(head["value"]["prods"]):
        key = product["chunks"][0]
        product["chunks"] = [f"p{i}.abc-def.0"]
        props["mi.data.p."+product["chunks"][0]] = props.pop("mi.data.p."+key)
    page, _, errors, _ = open_macro(browser, STORAGE, props, init_script=PROBE)
    ready(page)
    page.wait_for_function("async()=>!!await MI_CACHE.read('products')")
    assert page.evaluate("""async()=>{
      const page=MI_STORE.s.pid;
      try{MI_STORE.s.pid='102';return !await MI_CACHE.read('products');}
      finally{MI_STORE.s.pid=page;}
    }""")
    cold = page.evaluate("traffic.length")
    held_reload(page)
    expect(page.locator('.wpr[data-a="go:product/P0"]')).to_be_visible()
    warm = page.evaluate("performance.now()")
    assert page.evaluate("traffic.every(r=>!r.done)")
    # 같은 세대 두 개는 재사용하고 다른 사용자가 게시한 한 조각만 요청한다.
    old = head["value"]["prods"][1]["chunks"][0]
    head["value"]["prods"][1]["chunks"] = ["p1.ghi-jkl.0"]
    changed = props["mi.data.p.p1.ghi-jkl.0"] = props.pop("mi.data.p."+old)
    changed["value"]["s"][0]["r"][1] = "다른 계정의 합성 변경"
    head["version"]["number"] += 1
    page.evaluate("release()")
    ready(page)
    chunks = page.evaluate("traffic.filter(r=>r.url.includes('/property/mi.data.p.')).map(r=>r.url.split('/').pop())")
    assert chunks == ["mi.data.p.p1.ghi-jkl.0"], chunks
    visits = [page.evaluate(SWITCH, path)[0] for path in ["product/P1", "today"]*3]
    page.evaluate(SWITCH, "product/P1")
    expect(page.locator('[data-grid="s1-0"][data-field="name"]')).to_have_text("다른 계정의 합성 변경")
    assert median(visits) <= 50, visits
    print(f"cache cold {cold} REST, warm before REST {warm:.0f}ms, changed chunks {len(chunks)}/3, "
          f"navigation {median(visits):.1f}ms", flush=True)

    # 같은 브라우저에서 계정이 바뀐 뒤 연결과 속성 응답을 모두 보류한다.
    page.evaluate("""()=>{localStorage.setItem('mi4.density','"cozy"');sessionStorage.setItem('account','synthetic.other');}""")
    page.route("**/user/current", lambda r: r.fulfill(json={"username": "synthetic.other"}))
    held_reload(page)
    assert page.evaluate("MI_CACHE.read('products').then(v=>!v)")
    expect(page.locator('[data-a="go:product/P0"]')).to_have_count(0)
    expect(page.locator("#mi")).to_have_attribute("data-density", "compact")
    page.evaluate("release()")
    ready(page)
    page.wait_for_function("async()=>!!await MI_CACHE.read('products')")

    for status in (401, 403, 404):
        target = "**/content/101?expand=*"
        page.route(target, lambda r: r.fulfill(status=status, json={}))
        page.reload()
        page.wait_for_function("MI_STORE.s.cacheDenied")
        expect(page.locator('[data-a="go:product/P0"]')).to_have_count(0)
        page.unroute(target)
        held_reload(page)
        assert page.evaluate("MI_CACHE.read('products').then(v=>!v)"), status
        page.evaluate("release()")
        ready(page)
        page.wait_for_function("async()=>!!await MI_CACHE.read('products')")

    # 확인 창의 사본 삭제는 미전송 편집의 보존 기간에 영향을 주지 않는다.
    page.evaluate("localStorage.setItem('mi4.productDraft.101.synthetic.other','draft-sentinel')")
    page.locator('[data-a="conn"]').click()
    page.get_by_role("button", name="이 PC의 사본 지우기").click()
    page.wait_for_function("async()=>!await MI_CACHE.read('products')")
    assert page.evaluate("localStorage.getItem('mi4.productDraft.101.synthetic.other')") == "draft-sentinel"
    assert not errors, errors
    page.close()


def fallback(browser):
    for fail in [
        "Object.defineProperty(window,'indexedDB',{get(){throw Error('disabled')}})",
        "IDBObjectStore.prototype.put=function(){throw new DOMException('full','QuotaExceededError')}",
        "const put=IDBObjectStore.prototype.put; IDBObjectStore.prototype.put=function(v,k){return put.call(this,{...v,raw:'{}'},k)}",
        "const put=IDBObjectStore.prototype.put; IDBObjectStore.prototype.put=function(v,k){return put.call(this,{...v,format:'old'},k)}",
    ]:
        props = fixture(1, 2)
        page, _, errors, _ = open_macro(browser, STORAGE, props, init_script=PROBE+";"+fail)
        ready(page)
        page.reload()
        ready(page)
        expect(page.locator('[data-a="go:product/P0"]').first).to_be_visible()
        assert page.evaluate("traffic.some(r=>r.url.includes('/property/mi.data.p.'))")
        assert not errors, errors
        page.close()


def version_metadata(browser):
    props = fixture(1, 2)
    props["mi.jr.demo"] = {"version": {"number": 1}, "value": {"d": {}}}
    props["mi.pref.demo"] = {"version": {"number": 1}, "value": {"d": {}}}
    page, _, errors, _ = open_macro(browser, STORAGE, props, init_script=PROBE)
    ready(page)
    page.wait_for_function("""async()=> (await Promise.all(['products','journal','preferences'].map(k=>MI_CACHE.read(k)))).every(Boolean)""")
    page.route("**/content/101?expand=*", lambda r: r.fulfill(json={
        "space": {"key": "TEST"}, "metadata": {"properties": {
            k: {"version": p["version"]} for k, p in props.items()}}}))
    page.reload()
    ready(page)
    assert not page.evaluate("traffic.some(r=>r.url.includes('/property/'))")
    expect(page.locator('.wpr[data-a="go:product/P0"]')).to_be_visible()
    assert not errors, errors
    page.close()


def preference_conflict(browser):
    props = {"mi.pref.demo": {"version": {"number": 1}, "value": {"d": {"density": '"compact"'}}}}
    page, _, errors, _ = open_macro(browser, STORAGE, props)
    page.wait_for_function("localStorage.getItem('mi4.copyOwner') && !MI_STORE.s.reloading")
    page.evaluate("""()=>{localStorage.setItem('mi4.density','"cozy"');MI_STORE.queue('density');}""")
    props["mi.pref.demo"] = {"version": {"number": 2}, "value": {"d": {"density": '"normal"'}}}
    assert not page.evaluate("MI_STORE.push()")
    page.reload()
    ready(page)
    assert page.evaluate("localStorage.getItem('mi4.density')") == '"cozy"'
    assert props["mi.pref.demo"]["version"]["number"] == 2 and not errors
    page.close()


def entity_changes(browser):
    props = {}
    server = fixture_for(browser, props)
    page, _, errors, _ = open_macro(browser, STORAGE, props)
    ready(page)
    repo = "window.repo=MI_ENTITY.open('issues','이슈',MI_STORE)"
    page.evaluate(repo)
    page.evaluate("""async()=>{
      const items=new Map(['A','B','C'].map(id=>[id,JSON.stringify({id,title:'합성 '+id})]));
      await repo.migrate({n:0,head:null,items});
    }""")
    page.wait_for_function("""async()=>{
      const e=(await repo.settled()).v.entity;
      const rows=await repo.summary();
      return (await Promise.all(rows.map(async r=>{
       const h=(await MI_STORE.http('GET','/rest/api/content/'+r.page+'/property/mi.entity.'+e.epoch)).value;
       return h.drawn===h.rev;
      }))).every(Boolean);
    }""")
    page.reload()
    ready(page)
    page.evaluate(repo)
    page.evaluate("repo.settled().then(r=>repo.snapshot(r))")
    page.wait_for_function("async()=>!!await MI_CACHE.read('entity:issues')")
    peer, _, peer_errors, _ = open_macro(browser, STORAGE, props, account="synthetic.peer")
    ready(peer)
    peer.evaluate(repo)
    peer.evaluate("""async()=>{
      const v=await repo.snapshot(await repo.settled());
      await repo.save(v.epoch,v.items,new Map([['B',JSON.stringify({id:'B',title:'다른 사용자 편집'})]]),v.versions);
    }""")
    peer.close()
    page.reload()
    ready(page)
    page.evaluate(repo)
    start = len(server.calls)
    rows = page.evaluate("async()=>[...(await repo.snapshot(await repo.settled())).items.values()].map(JSON.parse)")
    assert [r["title"] for r in rows] == ["합성 A", "다른 사용자 편집", "합성 C"]
    bodies = [k for m, p, k in server.calls[start:] if m == "GET" and k.startswith("mi.entity.") and not k.startswith("mi.entity.index.")]
    assert len(bodies) == 1, server.calls[start:]
    assert not errors and not peer_errors
    page.close()


def module_draft(browser):
    props = {}
    def publish(title, version):
        item = dict(id="A", title=title, created="2026-12-01", phase=0, kind="레시피", state="열림", severity="S2", links=[])
        raw = base64.b64encode(json.dumps([item]).encode()).decode()
        props["mi.module.issues"] = {"value": {"count": 1, "tag": f"gen{version}"}, "version": {"number": version}}
        props[f"mi.module.issues.gen{version}.0"] = {"value": raw, "version": {"number": 1}}
    publish("사본 증상", 1)
    page, _, errors, _ = open_macro(browser, STORAGE, props, init_script=PROBE)
    page.locator('[data-a="go:mod-issues"]').first.click()
    page.get_by_role("button", name="사본 증상").wait_for()
    page.wait_for_function("async()=>!!await MI_CACHE.read('mi.module.issues')")
    held_reload(page)
    page.get_by_role("button", name="사본 증상").click()
    editor = page.get_by_label("증상 바로 편집")
    editor.fill("미전송 기기 편집")
    publish("서버 변경", 2)
    page.evaluate("release()")
    page.wait_for_function("traffic.some(r=>r.url.includes('issues.gen2')&&r.done)")
    expect(editor).to_have_value("미전송 기기 편집")
    editor.press("Enter")
    expect(editor).to_have_attribute("readonly", "")
    expect(editor).to_have_value("미전송 기기 편집")
    assert props["mi.module.issues"]["version"]["number"] == 2 and not errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        verify(browser)
        version_metadata(browser)
        preference_conflict(browser)
        entity_changes(browser)
        module_draft(browser)
        fallback(browser)
        browser.close()
