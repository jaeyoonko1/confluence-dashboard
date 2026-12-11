"""팀 공유 명단 저장과 접속자별 기본 렌즈를 매크로에서 확인한다."""
from playwright.sync_api import expect, sync_playwright

from check import ROOT, SRC
from check_products import open_macro


def check_groups(browser):
    props = {}
    storage = ROOT / SRC / "mi-platform-v4-storage.xml"
    page, _, errors, _ = open_macro(browser, storage, props)
    page.locator('[data-a="conn"]').first.click()
    form = page.locator("#mi-groups")
    form.get_by_label("MI", exact=True).fill("김MI, 합성 사용자")
    form.get_by_label("TD", exact=True).fill("최TD\n합성사용자 / 합성팀")
    form.get_by_label("TL", exact=True).fill("합 성 사용자")
    form.get_by_role("button", name="그룹 저장").click()
    expect(page.locator(".toast")).to_contain_text("사용자 그룹을 저장")
    names = props["mi.userGroups"]["value"]
    assert names == {"MI": ["김MI", "합성 사용자"], "TD": ["최TD", "합성사용자 / 합성팀"],
                     "TL": ["합 성 사용자"]}
    endpoint = "**/property/mi.userGroups"
    for status in (403, 409):
        page.route(endpoint, lambda route: route.fulfill(status=status, json={}))
        form.get_by_label("MI", exact=True).fill("다른MI")
        form.get_by_role("button", name="그룹 저장").click()
        expect(page.locator(".toast")).to_contain_text("그룹 저장 실패")
        if status == 403:
            expect(form.get_by_label("MI", exact=True)).to_have_value("다른MI")
        else:
            expect(form.get_by_role("button", name="그룹 저장")).to_be_disabled()
        page.unroute(endpoint)
    assert props["mi.userGroups"]["version"]["number"] == 1
    page.reload()
    lens = page.locator('[data-a="lensmenu"]')
    expect(lens).to_contain_text("리더")
    assert page.evaluate("localStorage.getItem('mi4.lens')") is None
    assert page.locator("#mi-names-TD option").evaluate_all("(opts)=>opts.map(o=>o.value)") == names["TD"]
    lens.click()
    page.locator('[data-a="lens:work"]').click()
    page.goto(page.url.split("#")[0])
    page.reload()
    expect(page.locator("#mi-names-MI option")).to_have_count(2)
    expect(lens).to_contain_text("실무")
    assert page.evaluate("JSON.parse(localStorage.getItem('mi4.lens'))") == "work"
    assert not errors, errors
    page.close()
    names["TL"] = []
    page, _, errors, _ = open_macro(browser, storage, {"mi.userGroups": props["mi.userGroups"]})
    lens = page.locator('[data-a="lensmenu"]')
    expect(lens).to_contain_text("요청자")
    base = page.url.split("?")[0].split("#")[0]
    page.goto(base + "?lens=work")
    expect(page.locator("#mi-names-TD option")).to_have_count(2)
    expect(lens).to_contain_text("실무")
    page.evaluate("localStorage.setItem('mi4.start.work',JSON.stringify('notes'))")
    page.goto(base)
    expect(page.locator(".nmain")).to_be_visible()
    expect(lens).to_contain_text("실무")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        check_groups(browser)
        browser.close()
