"""합성 REST 응답으로 조회·쓰기 점검 매크로와 로컬 게시 경로를 확인한다."""
import sys
from pathlib import Path
from unittest.mock import Mock
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from playwright.sync_api import Error, expect, sync_playwright
from check_mod_entity import fixture_for
from check_products import open_macro

ROOT = Path(__file__).resolve().parents[1]


def check_dotted_properties(browser):
    key = "mi.module.requests"
    route = {"value": {"retained": True}, "version": {"number": 3}}
    props = {"mi.versionAudience": {"value": ["합성 사용자"], "version": {"number": 2}},
             "mi.module.issues": {"value": {"count": 1}, "version": {"number": 1}}, key: route}
    server = fixture_for(browser, props)
    page, _, errors, _ = open_macro(browser, ROOT / "src/mi-platform-v4/mi-platform-v4-storage.xml",
                                    props, operations=[])
    version = page.locator("#mi").get_attribute("data-version")
    assert version
    expect(page.locator(".mode").first).to_contain_text(version)
    assert page.evaluate("MI_STORE.s.legacyModules.includes('issues')")
    assert page.evaluate("MI_STORE.s.requestRoute") == route
    read = ("GET", "101/property/" + key, key)
    page.wait_for_load_state("networkidle")
    reads = server.calls.count(read)
    assert page.evaluate("MI_STORE.connect()")
    assert server.calls.count(read) == reads + 1
    del props[key]
    assert page.evaluate("MI_STORE.connect()")
    assert page.evaluate("MI_STORE.s.requestRoute === undefined")
    assert server.calls.count(read) == reads + 1
    assert not errors, errors
    page.close()


def check_publish():
    sys.path.insert(0, str(ROOT / "tools/local-confluence"))
    from publish import SPACE, put_page

    api = Mock()
    api.page.return_value = None
    api.request.return_value.data.return_value = {"homepage": {"id": "10"}, "id": "11"}
    assert put_page(api, "합성 페이지", "<p/>") == "11"
    lookup, create = api.request.call_args_list
    assert lookup.args == ("space/" + SPACE,) and lookup.kwargs == {"query": {"expand": "homepage"}}
    assert create.kwargs["payload"]["ancestors"] == [{"id": "10"}]
    api.page.return_value = {"id": "11", "version": {"number": 1}}
    api.request.reset_mock()
    put_page(api, "합성 페이지", "<p/>")
    assert api.request.call_count == 1 and "ancestors" not in api.request.call_args.kwargs["payload"]


def check_probe(browser, kind, prefix, big_status=413):
    page = browser.new_page()
    xml = (ROOT / f"src/tools/space-{kind}-check.xml").read_text("utf-8")
    html = ET.fromstring('<root xmlns:ac="urn:ac">' + xml + '</root>').find(".//{urn:ac}plain-text-body").text

    def route(r):
        path = urlsplit(r.request.url).path
        if path == "/":
            return r.fulfill(content_type="text/html; charset=utf-8", body=html)
        if "metadata.properties.mi-entity-2" in r.request.url:
            return r.fulfill(status=500, content_type="text/html", body="<html>500</html>")
        if path.endswith("/property") and r.request.method == "POST" and r.request.post_data_json["key"] == "mi.wc.big":
            return r.fulfill(status=big_status, json={})
        if path.endswith("/property/mi.wc.big") and r.request.method == "DELETE":
            return r.fulfill(status=403, json={"message": "jsonproperty.invalid.key"})
        r.fulfill(json={"id": "11", "version": {"number": 1}, "results": [], "value": {"a": 1, "t": "한글"}})

    page.route("**/*", route)
    page.goto("https://example.com/")
    page.fill(f"#{prefix}-space", "TEST")
    page.fill(f"#{prefix}-page", "10")
    page.click(f"#{prefix}-run")
    name = "하이픈 속성 키 펼치기" if kind == "access" else "큰 속성 삭제"
    row = page.locator(".row").filter(has=page.get_by_text(name, exact=True))
    level = "확인 필요" if kind == "access" else "OK" if big_status == 413 else "실패"
    expect(row.locator(".meta")).to_contain_text(level)
    page.close()


if __name__ == "__main__":
    check_publish()
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        check_dotted_properties(browser)
        check_probe(browser, "access", "tm")
        check_probe(browser, "write", "tw")
        check_probe(browser, "write", "tw", big_status=403)
        browser.close()
