"""합성 Confluence에서 실제 매크로의 항목 저장과 전환을 검증한다."""
import base64
import json
from urllib.parse import parse_qs, urlsplit
from xml.etree import ElementTree as ET
from statistics import median

from playwright.sync_api import Error, expect, sync_playwright


class EntityPages:
    def __init__(self, dashboard):
        self.dashboard = dashboard
        self.pages = {}
        self.properties = {}
        self.calls = []
        self.fault = None
        self.page_limit = 2

    def route(self, route):
        url = urlsplit(route.request.url)
        if not url.path.startswith("/rest/api/content"):
            return False
        path = url.path.removeprefix("/rest/api/content").strip("/")
        query = parse_qs(url.query)
        if any(part.startswith("metadata.properties.") and "-" in part
               for part in query.get("expand", [""])[0].split(",")):
            route.fulfill(status=500, content_type="text/html", body="<html>500</html>")
            return True
        method = route.request.method
        data = route.request.post_data_json if "application/json" in route.request.headers.get("content-type", "") else None
        parts = path.split("/")
        page = self.pages.get(parts[0])
        title = query.get("title", [""])[0] or (data.get("title", "") if isinstance(data, dict) else "")
        key = data.get("key", parts[-1]) if isinstance(data, dict) else parts[-1]
        dashboard_prop = parts[:2] == ["101", "property"] and key.startswith(("mi.module.", "mi.entity.", "mi.part."))
        entity_title = title.startswith("MI ") and (" 목록 · " in title or title.count(" · ") >= 3)
        if not (page or dashboard_prop or (not path and entity_title)):
            return False
        self.calls.append((method, path, key))

        def send(value=None, status=200):
            if status == 204:
                route.fulfill(status=status)
            else:
                route.fulfill(status=status, json=value or {})
            return True

        if self.fault:
            status = self.fault(method, path, key, data)
            if status:
                return send(status=status)
        if parts[1:2] == ["property"]:
            props = self.dashboard if dashboard_prop else self.properties[parts[0]]
            old = props.get(key)
            if method == "GET":
                return send(old, 200 if old else 404)
            if method == "DELETE":
                if not old:
                    return send({"message": "jsonproperty.invalid.key"}, 403)
                props.pop(key)
                return send(status=204)
            version = data.get("version", {"number": 1})
            if version["number"] != (old["version"]["number"] if old else 0) + 1:
                return send(status=409)
            assert len(json.dumps(data["value"], ensure_ascii=False, separators=(",", ":")).encode()) <= 32768
            props[key] = {"key": key, "version": version, "value": data["value"]}
            return send(props[key])
        if not path:
            found = [p for p in self.pages.values() if p["title"] == title]
            if method == "GET":
                return send({"results": found})
            if found:
                return send(status=409)
            pid = str(8000 + len(self.pages))
            self.pages[pid] = {**data, "id": pid, "version": {"number": 1}, "metadata": {"labels": {"results": []}}}
            self.properties[pid] = {}
            return send(self.pages[pid])
        if parts[1:] == ["child", "page"]:
            rows = [p for p in self.pages.values() if p["ancestors"][-1]["id"] == parts[0]]
            start = int(query.get("start", ["0"])[0])
            # 작은 페이지 크기로 실제 페이지네이션을 검증한다.
            limit = min(self.page_limit, int(query.get("limit", ["100"])[0]))
            expanded = query.get("expand", [""])[0].removeprefix("metadata.properties.")
            results = [{"id": p["id"], "title": p["title"], "metadata": {"properties": {
                k: v for k, v in self.properties[p["id"]].items() if k == expanded}}}
                       for p in rows[start:start + limit]]
            return send({"results": results, "_links": {"next": start + limit < len(rows)}})
        if parts[1:] == ["label"]:
            labels = page["metadata"]["labels"]["results"]
            if method == "POST":
                labels.extend(l for l in data if l not in labels)
            else:
                labels[:] = [l for l in labels if l["name"] != query["name"][0]]
            return send({"results": labels})
        assert len(parts) == 1
        if method == "PUT":
            if data["version"]["number"] != page["version"]["number"] + 1:
                return send(status=409)
            assert data["version"]["minorEdit"]
            page.update(data)
        return send(page)


def fixture_for(browser, props):
    # 같은 합성 대시보드를 여는 두 브라우저 세션은 페이지와 속성을 공유한다.
    if not hasattr(browser, "_mi_entities"):
        browser._mi_entities = {}
    if id(props) not in browser._mi_entities:
        browser._mi_entities[id(props)] = EntityPages(props)
    return browser._mi_entities[id(props)]


def verify(browser):
    from check import ROOT, OUTPUTS
    from check_products import open_macro

    key = "mi.module.issues"
    source = [{"id": "합성<1>", "title": "측정 & <확인>", "memo": "가😀" * 10200},
              {"id": "B", "title": "합성 B"}, {"id": "C", "title": "합성 C"}]
    for item in source:
        item.update(links=[], created="2026-12-01", phase=0, kind="레시피", state="열림", severity="S2")
    raw = json.dumps(source, ensure_ascii=False).encode()
    chunks = [base64.b64encode(raw[i:i+24000]).decode() for i in range(0, len(raw), 24000)]
    props = {key: {"value": {"tag": "legacy", "count": len(chunks)}, "version": {"number": 1}}}
    for i, chunk in enumerate(chunks):
        props[f"{key}.legacy.{i}"] = {"value": chunk, "version": {"number": 1}}
    server = fixture_for(browser, props)
    page, _, errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props)
    page.wait_for_function("MI_STORE.s.mode==='online'")
    assert not server.calls
    page.locator('[data-a="conn"]').click()
    page.locator('[data-a="entitytools"]').click()
    run = page.get_by_role("button", name="전환 · 이어서")
    output = page.locator("output[role=status]")
    server.fault = lambda m, p, k, d: 503 if m == "POST" and isinstance(d, dict) and " · B · " in d.get("title", "") else None
    run.click()
    expect(output).to_contain_text("503")
    assert "entity" not in props[key]["value"]
    define = """() => {
      window.make = () => miModuleStore('issues',{hosted:true,toast(){}},MI_STORE);
      window.a=make();window.b=make();
    }"""
    page.evaluate(define)
    assert page.evaluate("a.load()") == source
    item_a = next(p for p in server.pages.values() if p["ancestors"][-1]["id"] != "101")
    saved_chunks = sum(k.startswith("mi.part.") for k in server.properties[item_a["id"]])
    assert saved_chunks > 1
    server.fault = None
    prop = next(v for k, v in server.properties[item_a["id"]].items() if k.startswith("mi.part."))
    original = prop["value"]
    prop["value"] = base64.b64encode(b'{"incorrect":true}').decode()
    run.click()
    expect(run).to_be_enabled()
    expect(output).not_to_contain_text("전환 완료")
    assert "entity" not in props[key]["value"]
    prop["value"] = original
    # 중단된 구버전 전환을 재개할 때 같은 제목의 페이지와 항목을 그대로 이어 쓴다.
    for entries in server.properties.values():
        for new in list(entries):
            if new.startswith("mi.entity."):
                entries[new.replace("mi.entity.", "mi-entity-")] = entries.pop(new)
    peer, _, peer_errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props, account="synthetic-b")
    peer.wait_for_function("MI_STORE.s.mode==='online'")
    peer.evaluate(define)
    run.click()
    assert peer.evaluate("b.migration.run()") == 3
    expect(output).to_contain_text("전환 완료 · 3건")
    assert not peer_errors
    peer.close()
    assert len(server.pages) == 4
    assert sum(k.startswith("mi.part.") for k in server.properties[item_a["id"]]) == saved_chunks
    assert [props[f"{key}.legacy.{i}"]["value"] for i in range(len(chunks))] == chunks
    assert page.evaluate("a.load()") == source
    page.evaluate("b.load()")
    assert "직전 값이 없습니다" in page.evaluate("b.migration.restore('C').then(()=>'',e=>e.message)")
    calls = len(server.calls)
    assert page.evaluate("a.inspect(false)") == source and len(server.calls) == calls
    page.evaluate("a.inspect(true)")
    assert not any(k.startswith("mi.part.") for _, _, k in server.calls[calls:])
    def wait_head(page_id, predicate):
        for _ in range(100):
            if predicate(server.pages[page_id]):
                return
            page.wait_for_timeout(75)
        raise AssertionError(server.pages[page_id]["title"])

    labels = lambda p: [l["name"] for l in p["metadata"]["labels"]["results"]]
    wait_head(item_a["id"], lambda p: "mi-entity-issues" in labels(p))
    ns = "{urn:ac}"
    def macro(p):
        return ET.fromstring('<r xmlns:ac="urn:ac">'+p["body"]["storage"]["value"]+'</r>')[0]
    details = macro(item_a)
    assert details.get(ns + "name") == "details" and source[0]["title"] in list(details.itertext())
    listing = server.pages[item_a["ancestors"][-1]["id"]]
    report = macro(listing)
    assert report.get(ns + "name") == "detailssummary"
    cql = report.find(ns + "parameter").text
    assert "mi-entity-issues" in cql and "ancestor = " + listing["id"] in cql

    # 전환된 대시보드도 첫 화면에서 모듈을 읽지 않는다. 실 화면의 재방문 시간을 측정한다.
    from check_mod_perf import SWITCH, PROBE
    before = len(server.calls)
    visit, _, visit_errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props, init_script=PROBE)
    visit.wait_for_function("MI_STORE.s.mode==='online' && !metrics.pending && performance.now()-metrics.last>350")
    assert len(server.calls) == before
    visit.locator('[data-a="go:mod-issues"]').first.click()
    expect(visit.get_by_role("button", name=source[0]["title"], exact=True)).to_be_visible()
    before = len(server.calls)
    times = [visit.evaluate(SWITCH, path)[0] for path in ["today", "mod-issues"] * 3]
    assert len(server.calls) == before and median(times) <= 50, times
    assert not visit_errors, visit_errors
    visit.close()
    print(f"entity navigation={median(times):.1f}ms, startup/revisit entity REST=0")

    page.evaluate("""() => {
      window.activeEntity=0;window.peakEntity=0;
      const real=MI_STORE.http;
      MI_STORE.http=async(...args)=>{
        peakEntity=Math.max(peakEntity,++activeEntity);
        try{return await real(...args);}finally{activeEntity--;}
      };
    }""")

    def throttle(method, path, prop, data):
        if method == "GET" and prop.startswith("mi.entity.index."):
            server.fault = None
            return 429
    server.fault = throttle
    page.evaluate("""Promise.all([a.save([{id:'B',title:'첫째'}]),b.save([{id:'C',title:'둘째'}])])""")
    rows = page.evaluate("a.load()")
    assert [r["title"] for r in rows[1:]] == ["첫째", "둘째"]
    page.evaluate("b.load()")
    page.evaluate("a.save([{id:'B',title:'셋째'}])")
    assert "변경" in page.evaluate("b.save([{id:'B',title:'충돌'}]).then(()=>'',e=>e.message)")
    summary, urls = page.evaluate("""async () => {
      const urls=[],repo=MI_ENTITY.open('issues','이슈',{s:MI_STORE.s,http:(method,url,body)=>{
        urls.push(url);return MI_STORE.http(method,url,body);
      }});
      return [await repo.summary(),urls];
    }""")
    assert any(row["title"] == "셋째" for row in summary)
    assert all(url.startswith("/rest/api/content/101/property/") for url in urls)
    target = next(p for p in server.pages.values() if " · B · " in p["title"])
    server.fault = lambda m, p, k, d: 503 if k.startswith("mi.entity.") and m=="PUT" and (d or {}).get("value", {}).get("deleted") else None
    assert page.evaluate("a.save([],['B']).then(()=>false,()=>true)")
    assert props[key]["value"]["entity"].get("tx")
    server.fault = None
    assert {r["id"] for r in page.evaluate("b.load()")} == {"합성<1>", "C"}
    wait_head(target["id"], lambda p: "mi-entity-issues-deleted" in labels(p) and "mi-entity-issues" not in labels(p))
    assert "삭제됨" in list(macro(target).itertext())
    page.evaluate("a.migration.restore('B')")
    wait_head(target["id"], lambda p: "mi-entity-issues" in labels(p) and "mi-entity-issues-deleted" not in labels(p))
    assert "셋째" in list(macro(target).itertext())
    idx = next(k for k in props if k.startswith("mi.entity.index.issues"))
    for missing in (False, True):
        if missing:
            del props[idx]
        else:
            props[idx]["value"]["rows"].pop()
        assert page.evaluate("b.load()")[1]["title"] == "셋째"
        assert len(props[idx]["value"]["rows"]) == 3
    page.evaluate("a.migration.rollback()")
    assert page.evaluate("make().load()") == source
    assert page.evaluate("b.save([{id:'B',title:'옛 탭'}]).then(()=>false,()=>true)")
    assert page.evaluate("peakEntity") <= 4
    assert props["mi.entity.legacy.issues.2"]["value"] == {"tag": "legacy", "count": len(chunks)}

    # 복귀 후 원래 경로의 편집은 보관한 조각을 건드리지 않는다. 전환 순간의 레거시 쓰기도 유실되지 않는다.
    page.evaluate("a.load().then(()=>a.save([],['C']))")
    def race(method, path, prop_key, data):
        if method == "PUT" and prop_key == key and data["value"].get("entity"):
            props[key]["version"]["number"] += 1
            server.fault = None
            return 409
    server.fault = race
    assert "기존 원본이 변경" in page.evaluate("a.migration.run().then(()=>'',e=>e.message)")
    assert "entity" not in props[key]["value"]
    assert page.evaluate("a.migration.run()") == 2
    assert len([p for p in server.pages.values() if p["ancestors"][-1]["id"] == listing["id"]]) == 3
    assert all(props[f"{key}.legacy.{i}"]["value"] == chunks[i] for i in range(len(chunks)))
    epoch = props[key]["value"]["entity"]["epoch"]
    absent = next(p for p in server.pages.values() if " · C · " in p["title"])
    assert f'mi-entity-issues-v{epoch}' not in labels(absent) and f'mi-entity-issues-v{epoch}' in macro(listing).find(ns+"parameter").text
    # 긴 합성 키로 32 KiB를 넘는 요약 색인과 동일한 제목 접두사를 만든다.
    page.evaluate("""async () => {
      window.wide=MI_ENTITY.open('sample','합성 측정',MI_STORE);
      const values=Array.from({length:9},(_,i)=>({id:'값'.repeat(1300)+i,title:'합성 측정 '+i}));
      await wide.migrate({n:0,head:null,items:new Map(values.map(x=>[x.id,JSON.stringify(x)]))});
      if((await wide.snapshot(await wide.settled())).items.size!==9)throw Error('큰 색인 복원 실패');
    }""")
    large_index = props["mi.entity.index.sample.1"]["value"]
    assert large_index["parts"]["count"] > 1
    del props["mi.part." + large_index["parts"]["token"] + ".0"]
    assert len(page.evaluate("wide.summary()")) == 9
    assert not errors, errors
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
