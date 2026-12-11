"""합성 REST를 사용하는 실제 매크로에서 요청과 모듈의 유휴 전환을 검사한다."""
import base64
import json
from statistics import median
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, ROOT
from check_mod_entity import fixture_for
from check_mod_perf import SWITCH
from check_products import open_macro


def prop(value, version=1):
    return {"value": value, "version": {"number": version}}


def verify(browser):
    issue = {"id": "I-1", "title": "합성 이슈"}
    chunk = base64.b64encode(json.dumps([issue]).encode()).decode()
    props = {"mi.module.issues": prop({"tag": "sample", "count": 1}), "mi.module.issues.sample.0": prop(chunk)}
    original = [{"id": "R-2500", "t": "합성 오래된 요청", "stage": 1, "at": "2026-01-01", "requesterKey": "other"},
                {"id": "R-2501", "t": "합성 최신 요청", "stage": 2, "at": "2026-02-01", "requesterKey": "demo",
                 "from": "합성 요청자", "s": "S-1", "desc": "합성 설명", "nested": [None, False, {"값": "한글 & <측정>"}]}]
    pages = [{"id": str(205+i), "title": r["id"]+" "+r["t"], "metadata": {"labels": {"results": [{"name": "mi-req"}]}}}
             for i, r in enumerate(original)]
    values = {p["id"]: {"mi.item": prop(r)} for p, r in zip(pages, original)}
    server = fixture_for(browser, props)
    entity_route = server.route
    editable = False
    scans = []
    fail_label = []

    def route(r):
        url = urlsplit(r.request.url)
        parts = url.path.removeprefix("/rest/api/content/").split("/")
        q = parse_qs(url.query)
        if url.path == "/rest/api/content" and (q.get("title", [""])[0].startswith("R-") or
                (r.request.method == "POST" and (r.request.post_data_json or {}).get("title", "").startswith("R-"))):
            if r.request.method == "GET":
                result = {"results": [p for p in pages if p["title"] == q["title"][0]]}
            else:
                body = r.request.post_data_json
                result = {**body, "id": str(205+len(pages)), "metadata": {"labels": {"results": body["metadata"]["labels"]}}}
                pages.append(result)
                values[result["id"]] = {}
        elif parts[0] in values and parts[1:] == ["label"]:
            if fail_label:
                r.fulfill(status=fail_label.pop(), json={})
                return True
            labels = next(p for p in pages if p["id"] == parts[0])["metadata"]["labels"]["results"]
            labels.extend(l for l in r.request.post_data_json if l not in labels)
            result = {"results": labels}
        elif parts == ["101"] and "operations" in q.get("expand", [""])[0]:
            result = {"title": "합성 앱", "space": {"key": "TEST"}, "metadata": {"properties": {
                      k: v for k, v in props.items() if k.startswith("mi.module.") and k.count(".") == 2}},
                      "operations": [{"targetType": "page", "operation": "update"}] if editable else []}
        elif parts == ["101", "property"] and r.request.method == "GET":
            scans.append(True)
            result = {"results": [{"key": k} for k in props]}
        elif parts == ["101", "child", "page"]:
            children = pages + [p for p in server.pages.values() if p["ancestors"][-1]["id"] == "101"]
            start = int(q.get("start", [0])[0])
            result = {"results": children[start:start+1], "_links": {"next": start+1 < len(children)}}
        elif parts[0] in values and parts[1:2] == ["property"]:
            entries = values[parts[0]]
            data = r.request.post_data_json or {}
            key = data.get("key", parts[-1])
            if r.request.method == "DELETE":
                del entries[key]
                r.fulfill(status=204)
                return True
            if data:
                assert data.get("version", {"number": 1})["number"] == entries.get(key, prop(None, 0))["version"]["number"]+1
                entries[key] = prop(data["value"], data.get("version", {"number": 1})["number"])
            if key not in entries:
                r.fulfill(status=404, json={})
                return True
            result = entries[key]
        else:
            return entity_route(r)
        r.fulfill(json=result)
        return True

    server.route = route
    # 첫 화면과 편집기를 먼저 연 뒤 브라우저가 유휴 작업을 실행하게 한다.
    script = """window.metrics={calls:[],html:0};const realFetch=window.fetch;
      window.fetch=(...args)=>{metrics.calls.push(String(args[0]));return realFetch(...args)};
      window.idles=[];window.requestIdleCallback=f=>window.holdIdle?idles.push(f):setTimeout(f,0);
      window.holdIdle=true;window.releaseIdle=()=>{holdIdle=false;idles.splice(0).forEach(f=>f())}"""
    def open_page():
        page, _, errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props, init_script=script)
        page.wait_for_function("MI_STORE.s.mode==='online'")
        page.evaluate("""window.requests=miRequestStore(MI_STORE,console.warn);
          window.issues=miModuleStore('issues',{hosted:true,toast(){}},MI_STORE)""")
        return page, errors

    page, errors = open_page()
    page.locator('[data-a="go:requests"]').first.click()
    expect(page.get_by_text(original[1]["t"], exact=True).first).to_be_visible()
    assert not server.calls and not scans and not page.evaluate("idles.length")
    page.close()
    editable = True
    page, errors2 = open_page()
    page.locator('[data-a="go:requests"]').first.click()
    page.locator('[data-a="item:R-2501"]').first.click()
    field = page.locator("#rq-who")
    field.fill("합성 편집 중")
    assert page.evaluate("issues.load()") == [issue]
    assert not scans
    # 본문 투영 실패 시 원본 경로에서 계속 편집할 수 있다.
    server.fault = lambda m, p, k, d: 503 if p.endswith("/label") and m == "POST" else None
    page.evaluate("releaseIdle()")
    page.wait_for_function("MI_STORE.s.migrationStatus?.includes('503')", timeout=15000)
    assert "entity" not in props["mi.module.requests"]["value"]
    expect(field).to_have_value("합성 편집 중")
    page.wait_for_function("MI_STORE.s.migrationStatus?.startsWith('이슈 전환 대기')", timeout=15000)
    # 마지막 재독 직전에 다른 클라이언트가 원본을 변경한다.
    def edit_original(method, path, key, data):
        if method == "PUT" and isinstance(data, dict) and "detailssummary" in str(data.get("body")):
            original[0] = {**original[0], "desc": "합성 동시 편집"}
            values["205"]["mi.item"] = prop(original[0], 2)
            server.fault = None
    server.fault = edit_original
    assert "변경" in page.evaluate("requests.migration.run().then(()=>'',e=>e.message)")
    assert "entity" not in props["mi.module.requests"]["value"]
    expect(field).to_have_value("합성 편집 중")
    page.reload()
    page.wait_for_function("idles.length")
    page.evaluate("window.requests=miRequestStore(MI_STORE,console.warn); window.issues=miModuleStore('issues',{hosted:true,toast(){}},MI_STORE)")
    assert page.evaluate("issues.load()") == [issue]
    page.locator('[data-a="go:requests"]').first.click()
    page.locator('[data-a="item:R-2501"]').first.click()
    field.fill("합성 담당")
    page.evaluate("releaseIdle()")
    page.wait_for_function("!MI_STORE.s.migrationStatus && !holdIdle && !document.hidden")
    for _ in range(200):
        if all("entity" in props[k]["value"] for k in ["mi.module.issues", "mi.module.requests"]):
            break
        page.wait_for_timeout(75)
    assert all("entity" in props[k]["value"] for k in ["mi.module.issues", "mi.module.requests"])
    expect(field).to_be_focused()
    expect(field).to_have_value("합성 담당")
    page.evaluate("issues.save([{id:'I-1',title:'합성 수정'}])")
    raw = page.evaluate("""async()=>{const r=MI_ENTITY.open('requests','요청',MI_STORE);
      return [...(await r.snapshot(await r.settled())).items.values()].map(JSON.parse)}""")
    assert raw == original[::-1]
    assert [values[p["id"]]["mi.item"] for p in pages] == [prop(original[0], 2), prop(original[1])]
    listing = next(p for p in server.pages.values() if p["title"] == "MI 요청 목록 · 101")
    assert 'ac:name="detailssummary"' in listing["body"]["storage"]["value"]
    assert all('ac:name="details"' in p["body"]["storage"]["value"] for p in server.pages.values()
               if p["ancestors"][-1]["id"] == listing["id"])
    detail = next(p["body"]["storage"]["value"] for p in server.pages.values() if " · R-2501 · " in p["title"])
    assert "<th>요청자</th><td>합성 요청자</td>" in detail and "<th>스텝</th><td>S-1</td>" in detail
    page.locator('[data-a="reqwho:R-2501"]').click()
    page.wait_for_function("async()=> (await requests.load()).find(r=>r.id==='R-2501').who==='합성 담당'")
    created = page.evaluate("""Promise.all(['합성 추가','합성 동시 등록'].map(t=>
        miRequestStore(MI_STORE,console.warn).create({t,stage:0,requesterKey:'demo'})))""")
    assert sorted(r["id"] for r in created) == ["R-2502", "R-2503"]
    editable = False
    reader, reader_errors = open_page()
    reader.locator('[data-a="go:requests"]').first.click()
    reader.locator('[data-a="ask"]:visible').first.click()
    reader.locator('[data-a="askt:측정 의뢰"]').click()
    reader.locator("#mi-ask-step").fill("합성 1000")
    reader.locator("#mi-ask-desc").fill("새로고침 접수 확인")
    reader.locator('[data-a="askstep:3"]').click()
    reader.locator('[data-a="asksend"]').click()
    expect(reader.locator('.toast')).to_contain_text('R-2504 접수')
    reader.close()
    assert not reader_errors, reader_errors
    editable = True
    page.evaluate("requests.migration.restore('R-2501')")
    page.reload()
    page.evaluate(SWITCH, "requests")
    expect(page.get_by_text("새로고침 접수 확인", exact=True)).to_be_visible()
    expect(page.get_by_text("합성 추가", exact=True)).to_be_visible()
    page.evaluate("releaseIdle()")
    page.wait_for_timeout(150)
    calls = page.evaluate("metrics.calls.length")
    times = [page.evaluate(SWITCH, path)[0] for path in ["today", "requests"]*3]
    assert page.evaluate("metrics.calls.length") == calls and median(times) <= 50, times
    print(f"requests navigation={median(times):.1f}ms, revisit REST=0")
    page.reload()
    page.locator('[data-a="lensmenu"]').click()
    page.locator('[data-a="lens:req"]').click()
    expect(page.get_by_role("button", name=original[1]["t"], exact=False)).to_be_visible()
    expect(page.get_by_role("button", name=original[0]["t"], exact=False)).to_have_count(0)
    expect(page.get_by_role("button", name="합성 추가", exact=False)).to_be_visible()
    page.evaluate("""async()=>{window.requests=miRequestStore(MI_STORE,console.warn);await requests.migration.rollback();
      const s=miModuleStore('issues',{hosted:true,toast(){}},MI_STORE);await s.migration.rollback();
      await s.load();await s.save([{id:'I-1',title:'원본 변경'}]);}""")
    assert page.evaluate("(async()=> (await requests.load()).map(r=>r.id))()") == ["R-2501", "R-2500"]
    page.evaluate("requests.load().then(rows=>requests.update(rows[0],{stage:3}))")
    page.evaluate("releaseIdle()")
    page.wait_for_timeout(200)
    assert not scans
    assert values["206"]["mi.item"]["value"]["stage"] == 3
    assert all("entity" not in props[k]["value"] for k in ["mi.module.issues", "mi.module.requests"])
    # 원본 복귀 상태에서 접수 도중 끊긴 쓰기도 같은 페이지에서 마무리한다.
    fail_label.append(503)
    assert "503" in page.evaluate("requests.create({t:'합성 원본 추가',stage:0}).then(()=>'',e=>e.message)")
    assert props["mi.module.requests"]["value"].get("requestWrite")
    page.reload()
    page.wait_for_function("idles.length")
    page.evaluate("releaseIdle()")
    page.wait_for_function("async()=> (await MI_STORE.requests.load()).some(r=>r.t==='합성 원본 추가')")
    assert sum(p["title"].endswith("합성 원본 추가") for p in pages) == 1
    page.wait_for_function("async()=> !(await MI_STORE.propGet('mi.module.requests')).v.requestWrite")
    assert props["mi.module.requests"]["value"]["retained"]
    assert not errors and not errors2, (errors, errors2)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        verify(browser)
        browser.close()
    print("OK")
