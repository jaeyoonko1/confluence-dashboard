"""저장 형식 매크로와 모의 Confluence REST로 월별 사본을 확인한다."""
import json
import re
from urllib.parse import parse_qs, urlsplit
from xml.etree import ElementTree as ET


def check_journal(browser, storage, preview):
    xml = '<root xmlns:ac="urn:ac">' + storage.read_text("utf-8") + '</root>'
    macro = ET.fromstring(xml).find(".//{urn:ac}plain-text-body").text
    url = "https://mi.example.test/pages/101/"
    page = browser.new_page()
    page.add_init_script("""{
      const timer = window.setTimeout;
      window.copyRuns = 0;
      window.setTimeout = (fn, delay, ...args) =>
        fn.name === 'runJournalCopy' ? timer(async () => {await fn(); window.copyRuns++}, 20)
                                    : timer(fn, delay, ...args);
    }""")
    journal = {"2/3": [{"t": "검사 <A> & \"B\"\x01", "m": "todo"}],
               "2/12": [{"t": "완료", "d": 2, "m": "done"},
                        {"t": "", "img": {"n": '검사&".png'}}],
               "3/1": [{"t": "별표", "m": "star"}], "4/1": [{"t": ""}]}
    props = {"mi.jr.demo": {"value": {"d": {"jr": json.dumps(journal)}},
                            "version": {"number": 1}}}
    pages, writes, errors = {}, [], []
    failures = []
    html = macro
    page.on("pageerror", lambda error: errors.append(str(error)))

    def route(r):
        req = r.request
        u = urlsplit(req.url)
        path = u.path.removeprefix("/rest/api/")
        q = parse_qs(u.query)
        method = req.method
        data = req.post_data_json if req.post_data else {}
        if u.path == "/pages/101/":
            return r.fulfill(content_type="text/html; charset=utf-8", body=html)
        if path == "user/current":
            reply = {"username": "demo", "displayName": "합성/사용자"}
        elif path == "content/101":
            reply = {"title": "앱 & 검사", "space": {"key": "TEST"}}
        elif path.startswith("content/101/property"):
            key = data.get("key") or path.rsplit("/", 1)[-1]
            if method != "GET":
                props[key] = {"value": data["value"], "version": data.get("version", {"number": 1})}
            if key not in props:
                return r.fulfill(status=404, json={})
            reply = props[key]
        elif path == "content" and method == "GET":
            reply = {"results": [p for p in pages.values() if p["title"] == q["title"][0]]}
        elif path.endswith("/child/page"):
            reply = {"results": [p for p in pages.values() if p["ancestors"][-1]["id"] == path.split("/")[1]]}
        elif path == "content" and method == "POST":
            if any(p["title"] == data["title"] for p in pages.values()):
                return r.fulfill(status=409, json={})
            pid = str(201 + len(pages))
            pages[pid] = reply = dict(data, id=pid, version={"number": 1}, metadata={"labels": {"results": []}})
            writes.append(method)
        elif path.endswith("/label"):
            pages[path.split("/")[1]]["metadata"]["labels"]["results"] = data
            writes.append(method)
            reply = {}
        elif re.fullmatch(r"content/\d+", path):
            reply = pages[path.split("/")[1]]
            if method == "PUT":
                if failures:
                    return r.fulfill(status=failures.pop(0), json={"message": "모의 충돌 또는 권한 오류"})
                assert data["version"] == {"number": reply["version"]["number"] + 1, "minorEdit": True}
                reply.update(data)
                writes.append(method)
        else:
            errors.append(req.url)
            return r.fulfill(status=404, json={})
        r.fulfill(json=reply)

    page.route("**/*", route)
    page.goto(url)
    page.wait_for_function("window.copyRuns > 0 && !MI_STORE.s.reloading")
    year = page.evaluate("new Date().getFullYear()")
    parent, feb, march = sorted(pages.values(), key=lambda p: p["title"])
    assert parent["title"] == "MI 일지 · 101" and parent["ancestors"] == [{"id": "101"}]
    for month, p in [("02", feb), ("03", march)]:
        assert p["title"] == f"일지 {year}-{month} · 합성 사용자 (demo) · 101"
        assert p["ancestors"] == [{"id": parent["id"]}]
    assert all(p["metadata"]["labels"]["results"][0]["name"] == "mi-journal" for p in pages.values())
    body = ET.fromstring('<root xmlns:ac="urn:ac" xmlns:ri="urn:ri">' + feb["body"]["storage"]["value"] + '</root>')
    assert [h.text for h in body.findall("h2")] == [f"{year}-02-12", f"{year}-02-03"]
    assert body.findall("p")[-1].text == '☐ 검사 <A> & "B"'
    assert body.findall("p")[1].text == "\xa0" * 4 + "☑ 완료"
    assert body.find(".//{urn:ri}attachment").get("{urn:ri}filename") == '검사&".png'
    assert body.find(".//{urn:ri}page").get("{urn:ri}content-title") == "앱 & 검사"
    feb["body"]["storage"]["value"] = feb["body"]["storage"]["value"].replace("&#160;", "&#xa0;")
    writes.clear()
    page.reload()
    page.wait_for_function("window.copyRuns > 0 && !MI_STORE.s.reloading")
    assert not writes

    def push(value):
        runs = page.evaluate("window.copyRuns")
        ok = page.evaluate("""async value => {
          localStorage.setItem('mi4.jr', JSON.stringify(value)); return await MI_STORE.push()
        }""", value)
        page.wait_for_function("runs => window.copyRuns > runs", arg=runs)
        return ok

    journal["3/1"][0]["t"] = "수정한 줄"
    failures.append(403)
    assert push(journal) and not writes
    assert json.loads(props["mi.jr.demo"]["value"]["d"]["jr"]) == journal
    assert not any(k.startswith("journalCopy.") for k in props["mi.pref.demo"]["value"]["d"])
    assert "HTTP 403" in page.locator(".mode").inner_text()
    assert push(journal) and writes == ["PUT"]
    assert not page.evaluate("MI_STORE.s.copyError")
    writes.clear()
    journal["2/3"] = []
    del journal["2/12"]
    failures.append(409)
    assert push(journal) and writes == ["PUT"] and not failures
    assert feb["body"]["storage"]["value"] == "<p>앱이 자동으로 만드는 사본이라 여기서 고치면 덮어써집니다</p>"
    journal["3/1"][0]["t"] = "x" * 33000
    failures.append(403)
    assert not push(journal)
    assert "HTTP 403" in page.locator(".mode").inner_text()
    assert not push(journal) and writes == ["PUT", "PUT"]
    assert journal["3/1"][0]["t"] in march["body"]["storage"]["value"]
    assert not page.evaluate("MI_STORE.s.copyError")
    html = preview.read_text("utf-8")
    page.goto(url + "?plain=1")
    page.evaluate("async () => {await MI_STORE.connect(); await MI_STORE.pull(); await MI_STORE.push()}")
    page.wait_for_timeout(100)
    assert page.evaluate("window.copyRuns") == 0
    assert not errors, errors
    page.close()
