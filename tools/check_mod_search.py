"""통합 검색의 지연 요청, 단축키, 서버 페이지와 항목 열기를 합성 매크로에서 검사한다."""
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import Error, expect, sync_playwright

from check_products import open_macro
from check_mod_perf import fixture


ROOT = Path(__file__).resolve().parents[1]
STORAGE = ROOT / "src/mi-platform-v4/mi-platform-v4-storage.xml"


def check(browser):
    page, _, errors, _ = open_macro(browser, STORAGE, fixture(1, 2))
    page.wait_for_function("MI_DATA.byUid['s0-1']")
    calls, pending = [], []

    def search(route):
        params = parse_qs(urlsplit(route.request.url).query)
        if any(key.startswith("metadata.properties.") and "-" in key for key in params["expand"][0].split(",")):
            route.fulfill(status=500, content_type="text/html", body="<html>500</html>")
            return
        calls.append(params)
        cql = params["cql"][0]
        if "지연" in cql:
            pending.append(route)
            return
        if "오류" in cql:
            route.fulfill(status=503)
            return
        result = {"id": "901", "type": "page", "title": "합성 <요청>", "ancestors": [{"id": "101"}],
                  "metadata": {"labels": {"results": [{"name": "mi-req"}]}}}
        second = params["start"] != ["0"]
        if "사본" in cql:
            result = {"id": "904", "type": "page", "title": "합성 구버전 사본", "metadata": {"labels": {"results": [{"name": "mi-entity-products"}]}},
                      "ancestors": [{"id": "101"}, {"id": "903"}]}
        if second:
            result = {"id": "902", "type": "page", "title": "합성 문서", "_links": {"webui": "/pages/902"}}
        route.fulfill(json={"results": [result], "_links": {} if second else {"next": "/next"}})

    page.route("**/904/property/mi-entity-owner", lambda r: r.fulfill(json={
        "value": {"type": "products", "dashboard": "101", "itemKey": "s:p0/s0-1"}}))
    page.route("**/content/search?*", search)
    page.route("**/901/property/mi.item", lambda r: r.fulfill(json={"value": {"id": "R-2501", "t": "합성 상세"}}))
    root = page.locator("#mi")
    root.focus()
    page.keyboard.press("Control+f")
    field = page.get_by_role("textbox", name="통합 검색어")
    expect(field).to_be_focused()
    assert not calls
    assert field.evaluate("""el => el.dispatchEvent(new KeyboardEvent('keydown',
        {key:'f',metaKey:true,bubbles:true,cancelable:true}))""")
    field.dispatch_event("compositionstart")
    field.fill("지연")
    page.wait_for_timeout(330)
    assert not calls
    field.dispatch_event("compositionend")
    page.wait_for_event("request", predicate=lambda r: "/content/search?" in r.url)
    field.fill('합성"\\')
    page.get_by_role("button", name="전체 Confluence", exact=True).click()
    expect(page.get_by_text("1–1번째 결과")).to_be_visible()
    assert len(calls) == 2 and calls[0]["cql"] == ['space="TEST" AND text ~ "지연"']
    assert calls[-1]["cql"] == [r'text ~ "합성\"\\"']
    pending[0].fulfill(json={"results": [{"title": "기한 지난 결과"}]})
    expect(page.get_by_text("기한 지난 결과")).to_have_count(0)
    field.fill("오류")
    expect(page.get_by_role("status").filter(has_text="503")).to_be_visible()
    field.fill("합성")
    expect(page.locator(".pal mark").first).to_have_text("합성")
    page.get_by_role("button", name="다음 페이지").click()
    expect(page.get_by_role("button", name="합성 문서")).to_be_visible()
    assert calls[-1]["start"] == ["1"]
    with page.expect_popup() as popup:
        page.get_by_role("button", name="합성 문서").click()
    assert popup.value.url.endswith("/pages/902")
    popup.value.close()
    root.focus()
    page.keyboard.press("Meta+f")
    field.fill("합성")
    page.get_by_role("button", name="합성 <요청>").click()
    expect(page.locator(".sh-t")).to_have_text("합성 상세")
    page.keyboard.press("Escape")
    root.focus()
    page.keyboard.press("Control+f")
    field.fill("R-2501")
    expect(page.locator(".pal mark").first).to_have_text("R-2501")
    field.press("ArrowDown")
    field.press("Enter")
    expect(page.locator(".sh-t")).to_have_text("합성 상세")
    root.focus()
    page.keyboard.press("Control+f")
    field.press("Escape")
    expect(field).to_have_count(0)
    page.keyboard.press("Control+f")
    field.fill("사본")
    page.get_by_role("button", name="합성 구버전 사본").click()
    assert page.url.endswith("#/product/P0")
    assert not errors, errors
    page.close()

    page = browser.new_page()
    page.goto((ROOT / "preview/mi-platform-v4-mockup.html").as_uri())
    page.keyboard.press("Control+f")
    page.get_by_role("textbox", name="통합 검색어").fill("3150")
    expect(page.locator(".pal mark").first).to_have_text("3150")
    expect(page.get_by_text("Confluence 연결 후 서버 결과를 볼 수 있습니다")).to_be_visible()
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = pw.chromium.launch()
        check(browser)
        browser.close()
