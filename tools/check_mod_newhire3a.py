"""합성 매크로에서 계정 연결, Ctrl+F 색인, 스텝 설명·요청 초안을 확인한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check_mod_perf import STORAGE, fixture
from check_products import open_macro


def check(browser):
    page, _, errors, _ = open_macro(browser, STORAGE, fixture(2, 1))
    account_reads = []

    def lookup(route):
        account_reads.append(route.request.url)
        if route.request.url.endswith("missing"):
            return route.fulfill(status=404, json={})
        route.fulfill(json={"username": "demo", "displayName": "합성 사용자"})

    page.route("**/rest/api/user?username=*", lookup)

    def action(value):
        return page.locator(f'[data-a="{value}"]:visible').first

    action("go:product/P0").click()
    action("prodf:mine").click()
    expect(action("stepcard:s0-0")).to_have_count(0)
    action("imp").click()
    action("ownermap").click()
    page.get_by_label("담당", exact=True).fill("missing")
    action("ownersave").click()
    expect(action("ownersave")).to_be_enabled()
    expect(page.get_by_label("담당", exact=True)).to_have_value("missing")
    page.get_by_label("담당", exact=True).fill("demo")
    assert len(account_reads) == 1
    action("ownersave").click()
    action("stepcard:s0-0").click()
    assert len(account_reads) == 2
    expect(action("stepcard:s1-0")).to_be_visible()
    action("stepexplain:s0-0").click()
    expect(page.locator("#mi-ask-step")).to_have_value("P0 · FAB › 합성 상세 › S000")
    expect(page.locator("#mi-ask-desc")).to_contain_text("S000")
    action("askstep:3").click()
    action("asksend").click()
    expect(page.locator(".modal.on")).to_have_count(0)
    requests = page.evaluate("MI_STORE.requests.load()")
    assert any(r.get("sk") == "s0-0" and r.get("who") == "담당" and
               r.get("ownerKey") == "demo" for r in requests), requests
    action("stepcard:s0-0").click()
    action("stepwrite:s0-0").click()
    page.get_by_label("쉬운 설명").fill("표면 이상 확인")
    page.get_by_label("별칭 (쉼표로 구분)").fill("범프 스텝, 표면 점검")
    action("stepsave:s0-0").click()
    expect(page.locator(".sh-b")).to_contain_text("표면 이상 확인")
    expect(action("stepexplain:s0-0")).to_have_count(0)
    action("closesheet").click()
    page.keyboard.press("Control+f")
    query = page.get_by_role("textbox", name="통합 검색어")
    for word in ("표면 이상", "범프 스텝", "ㅂㅅ", "ㅂㅍ", "성-A"):
        query.fill(word)
        expect(page.locator("[data-row]").first).to_contain_text("P0")
    page.keyboard.press("Escape")
    action("imp").click()
    page.locator("#mi-imp-ta").fill("제품\tSTEP\tSTEP DESC\t담당\nP0\tS051\t합성 검사\t담당")
    action("impnext").click()
    page.locator("#mi-imp-pv summary").click()
    expect(page.get_by_label("담당", exact=True)).to_have_value("demo")
    action("impgo").click()
    expect(page.locator('[data-field="code"]:visible').filter(has_text="S051")).to_be_visible()
    assert len(account_reads) == 2
    assert not errors, errors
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
