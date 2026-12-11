"""사내 매크로의 제품 표, 가져오기, 속성 저장을 브라우저에서 확인한다."""
import json
from html import escape
from urllib.parse import parse_qs, urlsplit
from xml.etree import ElementTree as ET

from playwright.sync_api import expect

from check_mod_steppages import CopyPages
from check_mod_entity import fixture_for


def open_macro(browser, storage, props, account="demo", hold_requests=False, app_window=False,
               init_script=None, copy_pages=None, operations=None, fail_expand=False):
    xml = '<root xmlns:ac="urn:ac">' + storage.read_text("utf-8") + '</root>'
    macro = ET.fromstring(xml).find(".//{urn:ac}plain-text-body").text
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.set_default_timeout(5000)
    errors, failures = [], []
    pending_requests = []

    page.on("pageerror", lambda error: errors.append(str(error)))
    url = "https://example.com/pages/101/"

    copies = copy_pages or CopyPages()
    entities = fixture_for(browser, props)

    def route(r):
        if entities.route(r) or copies.route(r):
            return
        path = urlsplit(r.request.url).path
        method = r.request.method
        if path == "/pages/101/":
            identity = '<meta name="ajs-remote-user" content="'+escape(account, quote=True)+'">'
            return r.fulfill(content_type="text/html; charset=utf-8", body=identity+macro)
        if path.endswith("/user/current"):
            value = {"username": account, "displayName": "합성 사용자"}
        elif path.endswith("/content/101") and fail_expand and "metadata.properties" in r.request.url:
            return r.fulfill(status=500, content_type="text/html", body="<html><style>* { box-sizing: border-box; }</style>500 Error</html>")
        elif path.endswith("/content/101"):
            value = {"title": "합성 앱", "space": {"key": "TEST"}}
            expand = parse_qs(urlsplit(r.request.url).query).get("expand", [""])[0].split(",")
            prefix = "metadata.properties."
            keys = [part[len(prefix):] for part in expand if part.startswith(prefix)]
            if keys:
                properties = {key: props[key] for key in keys if "." not in key and key in props}
                properties["_expandable"] = {key.replace(".", "_"): "" for key in props if "." in key}
                value["metadata"] = {"properties": properties}
            if operations is not None:
                value["operations"] = list(operations)
        elif path.endswith("/child/page"):
            value = {"results": [{"id": "201", "title": "R-2500 합성 요청",
                                  "metadata": {"labels": {"results": [{"name": "mi-req"}]}}}] if "mi.item" in props else []}
            if hold_requests and not pending_requests:
                pending_requests.append((r, value))
                return
        elif "/property" in path:
            body = r.request.post_data_json or {}
            key = body.get("key", path.split("/")[-1])
            if method == "DELETE":
                if key not in props:
                    return r.fulfill(status=403, json={"message": "jsonproperty.invalid.key"})
                props.pop(key)
                return r.fulfill(status=204)
            if method in ("PUT", "POST"):
                if key == "mi.data.idx" and failures:
                    return r.fulfill(status=failures.pop(), json={})
                size = len(json.dumps(body["value"], ensure_ascii=False, separators=(",", ":")).encode())
                assert size <= 32768
                version = body.get("version", {"number": 1})
                assert version["number"] == props.get(key, {"version": {"number": 0}})["version"]["number"] + 1
                props[key] = {"value": body["value"], "version": version}
            if key not in props:
                return r.fulfill(status=404, json={})
            value = props[key]
        else:
            errors.append(path)
            return r.fulfill(status=404)
        r.fulfill(json=value)

    page.route("**/*", route)
    if init_script:
        page.add_init_script(init_script)
    page.goto(url + ("?mih=app" if app_window else ""))
    return page, pending_requests, errors, failures


def check_products(browser, storage):
    product = {"id": "합성세대", "key": "i1", "parts": 1, "plan": 40}
    legacy = {"key": "i2", "r": ["S10", "합성 공정", "합성 방식", "기타", 3, "담당A",
                                 None, "v1", "orange", "기존 메모"], "lot": "2027-01-10"}
    props = {}
    for key, value in [
        ("mi.data.idx", {"v": 1, "seq": 2, "mods": ["기타"], "prods": [product]}),
        ("mi.data.p.i1", {"s": [legacy]}),
        ("mi.item", {"id": "R-2500", "t": "합성 요청", "p": "합성세대", "s": "S10",
                     "pk": "i1", "sk": "i2", "stage": 0, "due": "내일"}),
    ]:
        props[key] = {"value": value, "version": {"number": 1}}
    viewer, _, viewer_errors, _ = open_macro(browser, storage, props, account="demo-reader", operations=[])
    viewer.locator('[data-a="go:product/합성세대"]').first.click()
    expect(viewer.locator(".mode").first).to_contain_text("읽기 권한 · 내 일지는 이 기기에만 저장")
    for selector in ('[data-a^="prodedit:"]', '[data-a="detailadd"]', '[data-a^="rowadd:"]',
                     '[data-grid="i2"][data-field="name"]', '[aria-label="상세 이름 편집"]', '[data-a="imp"]'):
        viewer.locator(selector + ":visible").first.click()
        expect(viewer.get_by_text("이 페이지 편집 권한이 없어 제품·스텝은 읽기만 돼요", exact=True)).to_be_visible()
        expect(viewer.locator(".grid-input, #mi-imp-ta, #pe-type")).to_have_count(0)
    assert not viewer.evaluate("MI_STORE.s.expandFallback")
    assert viewer.evaluate("MI_STORE.propDelete('missing').catch(e=>e.status)") == 404
    viewer.route("**/201/property/restricted", lambda r: r.fulfill(status=403, json={}))
    assert viewer.evaluate("MI_STORE.propDeleteOn('201','restricted').catch(e=>e.status)") == 403
    assert viewer.evaluate("MI_STORE.propDeleteOn('201','missing').catch(e=>e.status)") == 404
    viewer.route("**/101/property/existing", lambda r: r.fulfill(status=403, json={}) if r.request.method == "DELETE"
                 else r.fulfill(json={"value": "합성 값", "version": {"number": 1}}))
    assert viewer.evaluate("MI_STORE.propDelete('existing').catch(e=>e.status)") == 403
    assert not viewer_errors
    viewer.close()
    page, pending_requests, errors, failures = open_macro(browser, storage, props, hold_requests=True)
    nav = page.locator('[data-a="go:product/합성세대"]').first
    nav.click()
    editor = page.locator(".grid-input")

    def cell(key, field):
        return page.locator(f'[data-grid="{key}"][data-field="{field}"]')

    def edit(key, field, value, end="Enter"):
        cell(key, field).click()
        editor.fill(value)
        editor.press(end)

    def published():
        return page.expect_response(lambda r: r.request.method == "PUT"
                                    and r.url.endswith("/property/mi.data.idx"))

    expect(page.get_by_role("button", name="상세 이름 편집")).to_have_text("미분류")
    cell("i2", "name").click()
    editor.fill("취소할 값")
    assert pending_requests
    for request, reply in pending_requests:
        request.fulfill(json=reply)
    page.wait_for_function("document.querySelector('.grid-input') === document.activeElement")
    expect(editor).to_have_value("취소할 값")
    editor.press("Escape")
    expect(cell("i2", "name")).to_have_text("합성 공정")
    with published():
        edit("i2", "name", "수정한 내용", "Tab")
    expect(editor).to_have_attribute("aria-label", "EQP TYPE 편집")
    editor.fill("합성 장비")
    editor.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    expect(editor).to_have_value("합성 장비")
    with published():
        editor.press("Enter")
    with published():
        edit("i2", "ppid", "합성-A, 합성-B\n합성-C")
    expect(cell("i2", "ppid").locator(".chip")).to_have_count(3)
    edit("i2", "link", "javascript:void(0)")
    expect(editor).to_be_visible()
    expect(page.locator(".detail-grid a")).to_have_count(0)
    editor.fill("https://example.com/spec")
    with published():
        editor.press("Enter")
    link = page.locator('a[href="https://example.com/spec"]')
    expect(link).to_have_attribute("target", "_blank")
    expect(link).to_have_attribute("rel", "noopener noreferrer")
    with published():
        page.locator('[data-a="rowdel:i2"]').click()
    expect(cell("i2", "code")).to_have_count(0)
    with published():
        page.get_by_role("button", name="되돌리기").click()
    page.evaluate("localStorage.removeItem('mi4.data')")
    page.reload()
    nav.click()
    expect(cell("i2", "name")).to_have_text("수정한 내용")
    expect(cell("i2", "ppid").locator(".chip")).to_have_count(3)
    expect(link).to_be_visible()

    tsv = ("제품\t상세\tPLAN\tSTEP\tSTEP DESC\tEQP TYPE\tPPID\tPPID\t한도견본\t상세 한도견본\n"
           "합성세대\t미분류\t계획-A\tS10\t\t\t\t\t\t\n"
           "합성세대\t탑코어\t계획-B\tS10\t두 번째\t합성-B\tR1,R2\tR3\thttps://example.com/b\thttps://example.com/detail")
    def paste():
        page.locator('[data-a="imp"]').last.click()
        page.locator("#mi-imp-ta").fill(tsv)
        page.locator('[data-a="impnext"]').click()

    paste()
    expect(page.locator('[data-col="7"]')).to_have_value("ppid")
    with published():
        page.locator("#mi-imp-go").click()
    expect(cell("i2", "name")).to_have_text("수정한 내용")
    expect(cell("i2", "stage")).to_have_text("검증")
    top = page.locator(".detail-grid").filter(has=page.get_by_role("button", name="상세 이름 편집").filter(has_text="탑코어"))
    expect(top.locator('[data-field="ppid"] .chip')).to_have_count(3)
    expect(top.locator('[data-field="plan"]')).to_have_text("계획-B")
    expect(top.locator('a[href="https://example.com/detail"]')).to_have_count(1)
    paste()
    expect(page.get_by_text("저장된 열 짝 맞춤 적용")).to_be_visible()
    page.locator('[data-a="closemodal"]').first.click()
    top.get_by_role("button", name="＋ 행 추가").click()
    editor.fill("S20")
    with published():
        editor.press("Enter")
    row = top.locator("tr").filter(has=page.get_by_text("S20", exact=True))
    with published():
        row.get_by_title("행 위로").click()
    assert top.locator('[data-field="code"]').first.inner_text() == "S20"
    with published():
        row.locator("[data-move]").select_option(label="미분류")
    expect(top.locator('[data-field="code"]')).to_have_count(1)
    page.locator('[data-a="go:requests"]').first.click()
    page.locator('[data-a="item:R-2500"]').first.click()
    page.locator('[data-a="gridrow:i2"]').click()
    expect(editor).to_have_value("S10")
    assert editor.locator("..").locator('[data-grid="i2"]').count() == 1
    editor.press("Escape")
    failures.append(403)
    previous = props["mi.data.idx"]["value"]
    edit("i2", "note", "실패 복구 확인")
    expect(page.locator(".mode")).to_contain_text("HTTP 403")
    assert props["mi.data.idx"]["value"] == previous
    edit("i2", "note", "가" * 12000)
    expect(page.locator(".mode")).to_contain_text("32KB")
    assert props["mi.data.idx"]["value"] == previous
    page.reload()
    nav.click()
    expect(cell("i2", "note")).to_have_text("가" * 12000)
    expect(page.locator(".mode")).to_contain_text("복원")
    with published():
        edit("i2", "note", "가" * 5600)
    second = top.locator('[data-field="code"]').get_attribute("data-grid")
    with published():
        edit(second, "note", "나" * 5600)
    manifest = props["mi.data.idx"]["value"]["prods"][0]
    assert len(manifest["chunks"]) >= 2
    assert all("mi.data.p." + key in props for key in manifest["chunks"])
    page.get_by_role("button", name="상세 추가", exact=True).click()
    editor.fill("합성 베이스")
    with published():
        editor.press("Enter")
    detail = page.get_by_role("button", name="상세 이름 편집").filter(has_text="합성 베이스")
    detail_key = detail.get_attribute("data-grid")
    with published():
        edit(detail_key, "plan", "계획-C")
    with published():
        edit(detail_key, "link", "http://example.com/base")
    with published():
        edit(detail_key, "name", "합성 베이스 수정")
    page.once("dialog", lambda dialog: dialog.accept())
    with published():
        page.locator(f'[data-a="detaildel:{detail_key}"]').click()
    expect(cell(detail_key, "name")).to_have_count(0)
    assert not errors, errors
    page.close()
