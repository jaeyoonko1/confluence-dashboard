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
    journal = {"2/3": [{"t": "", "tb": [["=2+3", ""]], "spans": [[0, 0, 1, 2]]}, {"t": "검사 <A> & \"B\"\x01", "m": "todo"}],
               "2/12": [{"t": "완료", "d": 2, "m": "done", "col": 60},
                        {"t": "", "col": 40, "img": {"n": '검사&".png', "width": 125, "caption": "회전한 사진"}}],
               "3/1": [{"t": "별표", "m": "star"}], "4/1": [{"t": ""}]}
    props = {"mi.jr.demo": {"value": {"d": {"jr": json.dumps(journal)}},
                            "version": {"number": 1}}}
    pages, writes, errors = {}, [], []
    failures, part_failures = [], []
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
            if method == "DELETE":
                props.pop(key, None)
                return r.fulfill(status=204)
            if method != "GET":
                if part_failures and key.startswith("mi.jr.demo.") and key.endswith(".1"):
                    return r.fulfill(status=part_failures.pop(), json={})
                assert len(json.dumps(data["value"], ensure_ascii=False).encode()) <= 32768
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
    merged = body.find(".//table/tbody/tr/th[@colspan='2']")
    assert merged is not None and merged.text == "5"
    cells = body.findall(".//table/tbody/tr/td")
    assert [cell.get("style") for cell in cells] == ["width:60%", "width:40%"]
    assert cells[0].find("p").text == "\xa0" * 4 + "☑ 완료"
    assert "회전한 사진" in "".join(cells[1].itertext())
    assert cells[1].find(".//{urn:ac}image").get("{urn:ac}width") == "125"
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
    journal["3/1"][0]["t"] = "한" * 33000
    old_head = props["mi.jr.demo"].copy()
    part_failures.append(503)
    ok = page.evaluate("""async value => {
        localStorage.setItem('mi4.jr', JSON.stringify(value)); return await MI_STORE.push()
    }""", journal)
    assert not ok and props["mi.jr.demo"] == old_head and not part_failures
    assert "503" in page.locator(".mode").inner_text()
    failures.append(403)
    assert push(journal)
    assert "HTTP 403" in page.locator(".mode").inner_text()
    assert push(journal) and writes == ["PUT", "PUT"]
    assert journal["3/1"][0]["t"] in march["body"]["storage"]["value"]
    assert not page.evaluate("MI_STORE.s.copyError")
    head = props["mi.jr.demo"]["value"]
    assert head["parts"] > 1
    restored = "".join(props[f'mi.jr.demo.{head["generation"]}.{i}']["value"] for i in range(head["parts"]))
    assert json.loads(json.loads(restored)["d"]["jr"]) == journal
    # push(value) 주입에 앞선 메모리 상태가 pagehide에서 새 픽스처를 덮지 않도록 한다.
    page.evaluate("MI_STORE.s.reloading=true; localStorage.clear()")
    page.reload()
    page.wait_for_function("window.copyRuns > 0 && !MI_STORE.s.reloading")
    page.locator('.nav [data-a="go:notes"]').click()
    page.locator('[data-a="go:notes/3-1"]').click()
    editor = page.locator(".jt").first
    editor.click()
    editor.press("Control+Home")
    editor.press("Shift+ArrowRight")
    editor.press("Control+i")
    editor.press("Control+End")
    page.keyboard.insert_text("끝")
    assert page.evaluate("MI_STORE.push()")
    page.wait_for_function("!MI_STORE.s.copyError")
    page.wait_for_function("window.copyRuns >= 2 && !MI_STORE.s.copyError")
    rich_body = ET.fromstring("<root>" + march["body"]["storage"]["value"] + "</root>")
    assert rich_body.find(".//em").text == "한"
    assert "".join(rich_body.itertext()).endswith("끝")
    html = preview.read_text("utf-8")
    page.goto(url + "?plain=1")
    page.evaluate("async () => {await MI_STORE.connect(); await MI_STORE.pull(); await MI_STORE.push()}")
    page.wait_for_timeout(100)
    assert page.evaluate("window.copyRuns") == 0
    assert not errors, errors
    page.close()

def check_editor(browser, storage):
    from check_products import open_macro
    from playwright.sync_api import expect

    props = {}
    page, _, errors, _ = open_macro(browser, storage, props)
    page.wait_for_function("localStorage.getItem('mi4.owner') && !MI_STORE.s.reloading")
    page.locator('.nav [data-a="go:notes"]').click()
    page.locator('.content [data-a="newnote"]').click()
    page.locator('#mi-nt').fill("합성 기록")
    page.locator('[data-a^="notesave:"]').click()
    line = page.locator('.jt').first
    line.click()
    line.press("Control+b")
    page.keyboard.insert_text("측정 조건")
    line.press("Control+b")
    line.press("Enter")
    page.keyboard.insert_text("세부 기록")
    page.keyboard.press("Tab")
    page.locator('button.jfold').first.click()
    expect(page.locator('.jt')).to_have_count(1)
    expect(line.locator('strong')).to_have_text("측정 조건")
    name = page.locator('.note-node').filter(has_text="합성 기록")
    date = page.locator('.note-node').filter(has_not_text="합성 기록").first
    name.drag_to(date)
    expect(name).to_have_attribute("style", "--level:1")
    page.keyboard.press("Control+Alt+s")
    expect(page.locator('#mi')).to_have_class(re.compile("collapsed"))
    assert page.evaluate("MI_STORE.push()")
    # 기기 캐시가 없는 브라우저에서도 속성만으로 복원되어야 한다.
    route = page.url
    page.close()
    page, _, second_errors, _ = open_macro(browser, storage, props)
    page.wait_for_function("localStorage.getItem('mi4.noteTree') && !MI_STORE.s.reloading")
    page.goto(route)
    expect(page.locator('#mi')).to_have_class(re.compile("collapsed"))
    expect(page.locator('.jt')).to_have_count(1)
    page.locator('[data-a="collapse"]').click()
    expect(page.locator('.note-node').filter(has_text="합성 기록")).to_have_attribute('style', '--level:1')
    page.locator('button.jfold').click()
    last = page.locator('.jt').last
    expect(last).to_have_text("세부 기록")
    last.click()
    last.press("End")
    last.evaluate("""el => {
      const data = new DataTransfer();
      data.setData('text/html', '<strong title="discard" onclick="discard">검사</strong><a href="file:///discard">주소</a><iframe></iframe>');
      el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
    }""")
    expect(last).to_contain_text("검사주소")
    expect(last.locator('iframe,[title],[onclick],a')).to_have_count(0)
    assert page.evaluate("MI_STORE.push()")
    # 실제 선택과 툴바 클릭. IME 이벤트는 조합 중 편집 명령 차단만 검사한다.
    last.press("Home")
    last.press("Shift+End")
    for command in ("italic", "underline", "strikeThrough"):
        page.locator(f'[data-jcmd="{command}"]').click()
    page.locator('[data-jcmd="hiliteColor"]').click()
    page.get_by_role("button", name="노랑", exact=True).click()
    page.locator('[data-jcmd="foreColor"]').click()
    page.get_by_role("button", name="파랑", exact=True).click()
    page.once("dialog", lambda dialog: dialog.accept("https://example.test/record"))
    page.locator('[data-jcmd="link"]').click()
    last.press("End")
    last.press("Enter")
    stored = page.evaluate("""Object.values(JSON.parse(localStorage.getItem('mi4.jr'))).flat().find(l => l.t.includes('검사주소')).rich""")
    for token in ("<em>", "<u>", "<s>", "background-color:", "color:", 'href="https://example.test/record"'):
        assert token in stored, (token, stored)
    last = page.locator(".jt").last
    page.keyboard.insert_text("항목")
    page.locator('[data-jcmd="number"]').click()
    expect(page.locator(".jm").last).to_have_text("1.")
    last.dispatch_event("keydown", {"key":"Enter", "isComposing":True})
    expect(page.locator(".jt")).to_have_count(3)
    page.locator('[data-jcmd="table"]').click()
    cell = page.locator(".jtab th").first
    cell.fill("표 머리")
    page.locator('[data-a="noterename"]').click()
    page.locator("#mi-nt").fill("바꾼 이름")
    page.locator('[data-a^="notesave:"]').click()
    expect(page.locator(".note-node").filter(has_text="바꾼 이름")).to_have_count(1)
    page.locator('[data-a="notedelete"]').click()
    expect(page.locator(".note-node").filter(has_text="바꾼 이름")).to_have_count(0)
    page.locator(".toast button").click()
    expect(page.locator(".note-node").filter(has_text="바꾼 이름")).to_have_count(1)
    expect(page.locator(".jtab th").first).to_have_text("표 머리")
    # 가운데 드롭 후 위쪽 가장자리로 옮기면 다시 루트 형제가 된다.
    moved = page.locator('.note-node').filter(has_text="바꾼 이름")
    target = page.locator('.note-node').filter(has_not_text="바꾼 이름").first
    moved.drag_to(target, target_position={"x":35, "y":2})
    expect(moved).to_have_attribute("style", "--level:0")
    expect(page.locator(".note-node").first).to_contain_text("바꾼 이름")
    page.locator('.content [data-a="go:notes"]').click()
    expect(page.locator(".nhd")).to_contain_text("일 일지")
    heading = page.locator(".jt").first
    heading.fill("첫 구역")
    heading.press("Control+3")
    heading.press("End")
    heading.press("Enter")
    page.keyboard.insert_text("구역 본문")
    page.keyboard.press("Enter")
    page.keyboard.insert_text("다음 구역")
    page.keyboard.press("Control+3")
    page.locator("button.jfold").first.click()
    expect(page.locator(".jt")).to_have_count(2)
    expect(page.locator(".jt").last).to_have_text("다음 구역")
    page.locator("button.jfold").first.click()
    expect(page.locator(".jt")).to_have_count(3)
    assert not errors and not second_errors, errors+second_errors
    page.close()
