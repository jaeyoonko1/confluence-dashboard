"""노트 편집 입력, 배치 및 독립 기기 간 개인 속성 병합 회귀 검사."""
import json
from pathlib import Path

from playwright.sync_api import Error, expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
PREVIEW = ROOT / "preview/mi-platform-v4-mockup.html"
DAY = "2/3"


def editor_checks(browser):
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(PREVIEW.as_uri() + "?plain=1")
    page.evaluate("""() => localStorage.setItem('mi4.jr',JSON.stringify({'2/3':[
      {t:'alpha'},{t:'bravo'},{t:'charlie'},
      {t:'',img:{u:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='}}]}))""")
    # pagehide saves the old document. Disable that flush only while installing this fixture.
    page.evaluate("MI_STORE.s.reloading=true")
    page.goto(PREVIEW.as_uri() + "?plain=1#/notes/2-3")
    page.reload()
    line = page.locator(".jr .jt")
    expect(line.first).to_have_text("alpha")
    line.first.click()
    a, b = line.first.bounding_box(), line.nth(1).bounding_box()
    page.mouse.move(a["x"] + 5, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(b["x"] + 120, b["y"] + b["height"] / 2, steps=9)
    page.mouse.up()
    page.locator('[data-jcmd="bold"]').click()
    expect(line.first.locator("strong")).to_have_text("alpha")
    expect(line.nth(1).locator("strong")).to_have_text("bravo")
    page.keyboard.press("Tab")
    page.keyboard.press("Control+c")
    page.keyboard.press("Delete")
    expect(line).to_have_count(2)
    page.keyboard.press("Control+v")
    expect(line).to_have_count(3)
    expect(line.nth(1)).to_have_text("bravo")
    page.keyboard.press("Control+z")
    expect(line).to_have_count(2)
    page.keyboard.press("Control+y")
    expect(line).to_have_count(3)
    line.nth(1).click()
    page.locator('[data-jcmd="column"]').click()
    cols = page.locator(".note-column")
    expect(cols).to_have_count(2)
    divider = page.locator(".note-divider").bounding_box()
    x, y = divider["x"] + 3, divider["y"] + 8
    before = cols.first.bounding_box()["width"]
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 74, y, steps=8)
    page.mouse.up()
    assert cols.first.bounding_box()["width"] > before + 45
    page.keyboard.press("Control+z")
    assert abs(cols.first.bounding_box()["width"] - before) < 2
    page.keyboard.press("Control+y")
    assert cols.first.bounding_box()["width"] > before + 45
    page.locator(".jl .jm").first.click(button="right")
    page.get_by_role("menuitem", name="열을 오른쪽으로").click()
    expect(cols.last.locator(".jt").first).to_have_text("alpha")
    cols.first.locator(".jm").first.click(button="right")
    page.get_by_role("menuitem", name="줄을 오른쪽 열로").click()
    expect(cols.last.locator(".jt").last).to_have_text("bravo")
    page.locator(".jimg").click()
    dialog = page.locator(".note-photo")
    dialog.get_by_role("button", name="두 배 확대").click()
    assert dialog.locator("img").evaluate("im=>im.width===2*im.naturalWidth")
    dialog.get_by_label("설명").fill("합성 사진")
    dialog.get_by_label("표시 폭(px)").fill("125")
    dialog.get_by_role("button", name="오른쪽 회전").click()
    dialog.get_by_role("button", name="적용").click()
    page.reload()
    expect(cols).to_have_count(2)
    expect(page.locator(".jimg")).to_have_attribute("alt", "합성 사진")
    assert page.locator(".jimg").evaluate("el=>el.style.width") == "125px"
    cols.last.locator(".jm").first.click(button="right")
    page.get_by_role("menuitem", name="인접 열 병합").click()
    expect(cols).to_have_count(0)
    page.keyboard.press("Control+z")
    expect(cols).to_have_count(2)
    line.first.click()
    page.keyboard.press("Home")
    page.keyboard.press("Shift+ArrowDown")
    cdp = page.context.new_cdp_session(page)
    cdp.send("Input.imeSetComposition", {"text": "ㅎ", "selectionStart": 1, "selectionEnd": 1})
    cdp.send("Input.imeSetComposition", {"text": "한", "selectionStart": 1, "selectionEnd": 1})
    cdp.send("Input.insertText", {"text": "한"})
    expect(line.first).to_contain_text("한")
    expect(line).to_have_count(2)
    page.keyboard.press("Control+z")
    expect(line).to_have_count(3)
    texts = line.all_text_contents()
    line.first.press("Home")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Shift+ArrowDown")
    page.keyboard.press("Backspace")
    expect(line.first).to_have_text(texts[0][:2] + texts[1][2:])
    page.keyboard.press("Control+z")
    assert line.all_text_contents() == texts
    assert not errors, errors
    page.close()


def device_checks(browser):
    initial = {DAY: [{"t": "첫 줄"}, {"t": "둘째 줄"}], "2/4": [{"t": "기록"}], "named": [{"t": "노트"}]}
    tree = [{"id": "named", "title": "합성 노트", "parent": "", "month": "2030-02"}]
    key = "mi.jr.demo"
    props = {key: {"value": {"d": {"jr": json.dumps(initial), "noteTree": json.dumps(tree)}}, "version": {"number": 1}}}
    race = []

    def route(r):
        if "/property" not in r.request.url:
            return r.fulfill(content_type="text/html; charset=utf-8", body=PREVIEW.read_text("utf-8"))
        req = r.request
        if req.method == "GET":
            item = props.get(req.url.rsplit("/", 1)[-1])
            return r.fulfill(status=200 if item else 404, json=item or {})
        data = req.post_data_json
        if race and data["key"] == key:
            race.pop()
            source = props[key]["value"]["d"]
            docs = json.loads(source["jr"])
            docs["2/4"][0]["t"] += " 서버"
            source["jr"] = json.dumps(docs)
            props[key]["version"]["number"] += 1
        old = props.get(data["key"], {}).get("version", {}).get("number", 0)
        version = data.get("version", {"number": 1})
        if version["number"] != old + 1:
            return r.fulfill(status=409, json={})
        props[data["key"]] = {"value": data["value"], "version": version}
        r.fulfill(json=props[data["key"]])

    def connect(p):
        p.evaluate("""async () => {
          Object.assign(MI_STORE.s,{mode:'online',user:'demo',pid:'101'});
          await MI_STORE.pull(); MI_STORE.applyNotes({jr:localStorage.getItem('mi4.jr'), noteTree:localStorage.getItem('mi4.noteTree')});
        }""")

    def device():
        p = browser.new_page()
        p.route("**/*", route)
        p.goto("https://notes.example.test/?plain=1#/notes/2-3")
        connect(p)
        return p

    a, b = device(), device()
    dialogs = []

    def choose(dialog):
        dialogs.append(dialog.message)
        dialog.accept("3")

    b.on("dialog", choose)

    def append(p, i, text):
        p.locator(".jt").nth(i).press("End")
        p.keyboard.insert_text(text)

    append(a, 0, " A")
    append(b, 1, " B")
    assert a.evaluate("MI_STORE.push()") and b.evaluate("MI_STORE.push()")
    assert [l["t"] for l in json.loads(props[key]["value"]["d"]["jr"])[DAY]] == ["첫 줄 A", "둘째 줄 B"]
    assert not dialogs
    append(a, 0, " 한쪽")
    append(b, 0, " 다른쪽")
    assert a.evaluate("MI_STORE.push()") and b.evaluate("MI_STORE.push()")
    assert len(dialogs) == 1
    saved = json.loads(props[key]["value"]["d"]["jr"])
    assert {l["t"] for l in saved[DAY]} == {"첫 줄 A 한쪽", "첫 줄 A 다른쪽", "둘째 줄 B"}
    assert saved["2/4"][0]["t"] == "기록"
    append(b, 0, " 계속")
    assert b.evaluate("MI_STORE.push()")
    assert "계속" in props[key]["value"]["d"]["jr"]
    a.evaluate("location.hash='/notes/named'")
    expect(a.locator(".jt").first).to_have_text("노트")
    a.evaluate("MI_STORE.s.mode='local'")
    append(a, 0, " 초안")
    a.reload()
    expect(a.locator(".jt").first).to_have_text("노트 초안")
    connect(a)
    race.append(True)
    assert a.evaluate("MI_STORE.push()")
    final = json.loads(props[key]["value"]["d"]["jr"])
    assert not race and final["named"][0]["t"] == "노트 초안"
    assert final["2/4"][0]["t"] == "기록 서버"
    assert any("계속" in l["t"] for l in final[DAY])
    a.close()
    b.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = pw.chromium.launch()
        editor_checks(browser)
        device_checks(browser)
        browser.close()
    print("notes2 OK")
