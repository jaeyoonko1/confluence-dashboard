"""실제 매크로에서 출처별 가져오기와 개인 렌즈를 검증한다."""
from playwright.sync_api import expect

from check_products import open_macro


FAB = ("제품\t상세\tSTEP\tSTEP DESC\tEQP TYPE\tPPID\tLot 도착일\t단계\n"
       "합성-A\t전면\tS10\t표면 검사\t광학-A\tF-01\tD-2\t검증\n"
       "합성-B\t후면\tS20\t두께 측정\t광학-B\tF-02\tD-4\t안정")
PKG = ("PKG CODE\tPART ID\tSTEP\tSTEP DESC\tEQP TYPE\tPPID\tLot 도착일\t단계\n"
       "합성-A\t파트-A\tS10\t접합 검사\t광학-C\tP-01,P-02\tD-3\t샘플 대기")


def action(page, key):
    return page.locator(f'[data-a="{key}"]:visible').first


def paste_table(page, table):
    field = page.locator("#mi-imp-ta")
    field.fill(table)
    field.press("Control+a")
    field.press("Control+x")
    field.press("Control+v")
    expect(page.locator("#mi-imp-go")).to_be_visible()


def import_samples(page):
    for source, table in (("FAB", FAB), ("PKG", PKG)):
        action(page, "imp").click()
        action(page, "impsource:" + source).click()
        paste_table(page, table)
        for index, field in enumerate(("prod", "detail", "code", "name", "eqp", "ppid")):
            expect(page.locator(f'select[data-col="{index}"]')).to_have_value(field)
        with page.expect_response(lambda r: r.request.method in ("POST", "PUT")
                                  and r.url.endswith(("/101/property", "/101/property/mi.data.idx"))
                                  and (r.request.post_data_json or {}).get("key") == "mi.data.idx"):
            page.locator("#mi-imp-go").click()
    expect(page.locator('.nav [data-a^="go:product/"]')).to_have_count(3)


def check_inhouse(browser, storage):
    props = {}
    page, _, errors, _ = open_macro(browser, storage, props)
    import_samples(page)
    products = props["mi.data.idx"]["value"]["prods"]
    assert [(p["source"], p["id"]) for p in products] == [
        ("FAB", "합성-A"), ("FAB", "합성-B"), ("PKG", "합성-A")]
    package = page.locator(".nav .ni").filter(has_text="PKG")
    package.click()
    expect(page.locator('[data-field="plan"]')).to_have_text("파트-A")
    expect(page.locator('[data-field="name"]').last).to_have_text("접합 검사")
    expect(page.locator('[data-field="ppid"] .chip')).to_have_count(2)
    action(page, "go:product/합성-A").click()
    expect(page.locator('[data-field="name"]').last).to_have_text("표면 검사")

    def lens(key):
        action(page, "lensmenu").click()
        action(page, "lens:" + key).click()

    nav = page.locator(".nav .ni")
    for key, start in (("work", "today"), ("setup", "product/합성-A"), ("eval", "today"),
                       ("pl", "overview"), ("lead", "overview"), ("learn", "notes"), ("req", "requests")):
        lens(key)
        expect(nav.first).to_have_attribute("data-a", "go:" + start)
        expect(nav.first).to_have_attribute("aria-current", "page")
        for index in range(7):
            page.keyboard.press(str(index + 1))
            expect(nav.nth(index)).to_have_attribute("aria-current", "page")
        action(page, "go:today").click()
        expect(page.locator(".wg")).to_have_count(4)
        assert set(page.locator(".wg").evaluate_all("els => els.map(e => e.dataset.wid)")) == {
            "queue", "lots", "myprod", "journal"}
    action(page, "wedit").click()
    action(page, "whide:lots").click()
    action(page, "wedit").click()
    lens("work")
    expect(page.locator('.wg[data-wid="lots"]')).to_be_visible()
    lens("req")
    action(page, "go:today").click()
    expect(page.locator('.wg[data-wid="lots"]')).to_have_count(0)
    page.keyboard.press("?")
    expect(page.get_by_text("1~7", exact=True)).to_be_visible()
    page.keyboard.press("Escape")
    page.wait_for_function("!MI_STORE.s.dirty")
    prefs = props["mi.pref.demo"]["value"]["d"]
    assert prefs["lens"] == '"req"' and prefs["impSource"] == '"PKG"'
    assert {"impmap", "impmap.PKG", "layout.req"} <= prefs.keys()
    page.reload()
    expect(action(page, "lensmenu")).to_contain_text("요청자")
    expect(page.locator(".wg")).to_have_count(3)
    for source, table in (("PKG", PKG), ("FAB", FAB)):
        action(page, "imp").click()
        if source == "PKG":
            expect(action(page, "impsource:PKG")).to_have_attribute("aria-pressed", "true")
            page.locator("#mi-imp-ta").press("2")
            expect(page.locator("#mi-imp-ta")).to_have_value("2")
        else:
            action(page, "impsource:FAB").click()
        paste_table(page, table)
        expect(page.get_by_text("저장된 열 짝 맞춤 적용")).to_be_visible()
        page.keyboard.press("Escape")
    assert not errors, errors
    page.close()
    other, _, errors, _ = open_macro(browser, storage, props, account="other")
    expect(action(other, "lensmenu")).to_contain_text("실무")
    action(other, "imp").click()
    expect(action(other, "impsource:FAB")).to_have_attribute("aria-pressed", "true")
    paste_table(other, FAB)
    expect(other.get_by_text("저장된 열 짝 맞춤 적용")).to_have_count(0)
    assert not errors, errors
    other.close()
