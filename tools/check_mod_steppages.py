"""제품 사본 REST 모형과 실제 매크로의 저장·새로고침 회귀 검사."""
from urllib.parse import parse_qs, urlsplit


class CopyPages:
    def __init__(self):
        self.pages = {}
        self.writes = []

    def route(self, route):
        url = urlsplit(route.request.url)
        path = url.path.removeprefix("/rest/api/content")
        query = parse_qs(url.query)
        method = route.request.method
        if path == "" and query.get("title", [""])[0].startswith("스텝·MI 포인트 · "):
            result = {"results": [p for p in self.pages.values() if p["title"] == query["title"][0]]}
        elif path.endswith("/child/page") and path.split("/")[1] in self.pages:
            rows = [p for p in self.pages.values() if p["ancestors"][-1]["id"] == path.split("/")[1]]
            start = int(query["start"][0])
            result = {"results": rows[start:start + 100], "_links": {"next": start + 100 < len(rows)}}
        elif method == "POST" and path == "" and (route.request.post_data_json or {}).get("type") == "page":
            result = route.request.post_data_json
            if any(p["title"] == result["title"] for p in self.pages.values()):
                route.fulfill(status=409, json={})
                return True
            result.update(id=str(1000 + len(self.pages)), version={"number": 1})
            self.pages[result["id"]] = result
            self.writes.append((method, result["id"]))
        elif path.strip("/") in self.pages:
            result = self.pages[path.strip("/")]
            if method == "PUT":
                patch = route.request.post_data_json
                assert patch["version"] == {"number": result["version"]["number"] + 1, "minorEdit": True}
                result.update(patch)
                self.writes.append((method, result["id"]))
            else:
                assert method == "GET"
        else:
            return False
        route.fulfill(json=result)
        return True


def verify(browser):
    from check_products import open_macro
    from check_mod_perf import fixture, STORAGE
    props, copies = fixture(5, 300), CopyPages()
    page, _, errors, failures = open_macro(browser, STORAGE, props, copy_pages=copies)
    other, _, other_errors, _ = open_macro(browser, STORAGE, props, account="second", copy_pages=copies)
    def edit(tab, key, value):
        tab.locator('[data-a="go:product/P0"]').first.click()
        tab.locator(f'[data-grid="{key}"][data-field="name"]').click()
        tab.locator(".grid-input").fill(value)
        with tab.expect_response(lambda r: r.request.method == "PUT" and r.url.endswith("/property/mi.data.idx")):
            tab.locator(".grid-input").press("Enter")

    edit(page, "s0-0", "합성 & <검사>")
    edit(other, "s0-1", "두 번째 검사")
    assert not copies.writes
    page.reload()
    page.locator('[data-a="go:product/P0"]').first.click()
    assert page.locator('[data-grid="s0-1"][data-field="name"]').inner_text() == "두 번째 검사"
    copies.writes.clear()
    edit(page, "s0-0", "최종 검사")
    edit(page, "s0-0", "마지막 검사")
    failures.append(403)
    edit(page, "s0-0", "임시 저장 검사")
    page.wait_for_function("document.querySelector('.mode').textContent.includes('403')")
    edit(other, "s0-1", "다른 사용자 수정")
    page.reload()
    page.get_by_role("button", name="저장 재시도", exact=True).wait_for()
    with page.expect_response(lambda r: r.request.method == "PUT" and r.url.endswith("/property/mi.data.idx")):
        page.get_by_role("button", name="저장 재시도", exact=True).click()
    page.reload()
    page.locator('[data-a="go:product/P0"]').first.click()
    assert page.locator('[data-grid="s0-0"][data-field="name"]').inner_text() == "임시 저장 검사"
    assert page.locator('[data-grid="s0-1"][data-field="name"]').inner_text() == "다른 사용자 수정"
    with page.expect_response(lambda r: r.request.method == "PUT" and r.url.endswith("/property/mi.data.idx")):
        page.locator('[data-a="rowdel:s0-0"]').click()
    assert page.locator('[data-grid="s0-0"][data-field="name"]').count() == 0
    with page.expect_response(lambda r: r.request.method == "PUT" and r.url.endswith("/property/mi.data.idx")):
        page.get_by_role("button", name="되돌리기", exact=True).click()
    assert not copies.pages and not copies.writes
    assert page.locator('[data-grid="s0-0"][data-field="name"]').inner_text() == "임시 저장 검사"
    assert not errors and not other_errors, (errors, other_errors)
    page.close()
    other.close()


if __name__ == "__main__":
    from playwright.sync_api import Error, sync_playwright
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        verify(browser)
        browser.close()
