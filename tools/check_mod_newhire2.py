"""공유 콘텐츠를 실제 화면에서 편집하고, 합성 Confluence의 지연 조회와 개정을 검증한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, PREVIEW, ROOT
from check_mod_entity import fixture_for
from check_mod_perf import fixture
from check_products import open_macro


def click(page, selector):
    page.locator(selector).first.click()


def library(page):
    click(page, '[data-a="go:mod-learn"]')
    click(page, '[data-a="nh:library"]')
    return page.locator('[data-library]')


def local(browser):
    page = browser.new_page(viewport={"width": 1440, "height": 960})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    url = (ROOT / PREVIEW).as_uri()
    page.goto(url + "#/today")
    assert page.locator('[data-wid="firstmonth"],[data-wid="fillcontent"]').count() == 0
    box = library(page)
    click(box, '[data-lib="pack"]')
    expect(box.locator('[data-lib^="edit/"]')).to_have_count(50)
    click(box, '[data-lib="pack"]')
    expect(page.locator(".toast")).to_contain_text("0개")
    click(page, '.modal [data-a="closemodal"]')
    click(page, '[data-a="go:today"]')
    df = page.locator('.view [data-t="DF"]').first
    df.hover()
    expect(page.locator('.tip.on')).to_contain_text("초안")
    expect(df).to_have_class("term nh-read")
    page.reload()
    expect(page.locator('.view [data-t="DF"]').first).to_have_class("term nh-read")
    page.goto(url + "?plain=1#/mod-learn")
    click(page, '[data-a="nh:library"]')
    expect(box.locator("[data-lib-list]")).to_have_text("일치하는 항목이 없습니다.")
    assert not errors, errors
    page.close()


def hosted(browser):
    props = fixture(1, 1)
    page, _, errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props)
    pages = fixture_for(browser, props)
    click(page, '[data-a="go:product/P0"]')
    expect(page.locator('tr[data-step]')).to_have_count(1)
    assert not any(key in {"mi.module.term", "mi.module.exit", "mi.module.tpl", "mi.module.faq"}
                   for _, _, key in pages.calls)
    box = library(page)
    click(box, '[data-lib="paste"]')
    area = box.locator("textarea")
    area.fill("뜻\t우리 예\t용어\n측정 기준을 비교합니다.\t합성 예\tPPID\n또 다른 뜻\t예\tPPID")
    click(box, '[data-lib="save"]')
    expect(box.locator('[role="status"]')).to_contain_text("중복")
    area.fill("뜻\t우리 예\t용어\n식별자 예시\t합성 예\tPPID\n로트 예시\t묶음 예\tLot\n합성 비율\t예\tS/N")
    click(box, '[data-lib="save"]')
    click(box, '[data-lib="edit/ppid"]')
    box.locator('select[name="status"]').select_option("게시")
    click(box, '[data-lib="save"]')
    expect(box.locator('[data-lib-list]')).to_contain_text("게시")
    click(box, '[data-lib="reload"]')
    expect(box.locator('[data-lib="edit/s/n"]')).to_have_text("S/N")
    for kind in ("tpl", "faq"):
        click(box, f'[data-lib="tab/{kind}"]')
        click(box, '[data-lib="add"]')
        box.locator('[name="title"]').fill("합성 항목")
        box.locator('[name="body"]').fill("합성 본문")
        click(box, '[data-lib="save"]')
        expect(box.locator("[data-lib-list]")).to_contain_text("합성 항목")
    click(box, '[data-lib="tab/exit"]')
    click(box, '[data-lib="add"]')
    box.locator('[name="title"]').fill("검사")
    box.locator('[name="stage0"]').fill("위치 확인\n대상 확인\n기준 기록")
    click(box, '[data-lib="save"]')
    expect(box.locator("[data-lib-list]")).to_contain_text("검사")
    for kind in ("term", "exit", "tpl", "faq"):
        assert props["mi.module." + kind]["value"]["entity"]["list"]
        assert any("mi." + kind in values for values in pages.properties.values())
    page.evaluate("localStorage.setItem('mi4.reduceGuidance','true')")
    page.reload()
    click(page, '[data-a="go:product/P0"]')
    th = page.locator('th [data-t="PPID"]').first
    pages.calls.clear()
    th.hover()
    tip = page.locator(".tip.on")
    expect(tip).to_contain_text("식별자 예시")
    expect(tip).to_contain_text("합성 예")
    expect(th).to_have_class("term nh-read")
    lot_page = next(pid for pid, values in pages.properties.items()
                    if values.get("mi.term", {}).get("value", {}).get("id") == "lot")
    assert not any(path.startswith(lot_page + "/") for _, path, _ in pages.calls)
    stage = page.locator('[data-grid][data-field="stage"]').first
    stage.hover()
    expect(tip).to_contain_text("위치 확인")
    check = tip.get_by_role("checkbox").first
    check.check()
    stage.hover()
    expect(check).to_be_checked()
    tip.get_by_label("끝 조건 단계").select_option("5")
    expect(tip).to_contain_text("무이슈 Lot 0/3")
    click(tip, '[data-a="nh:lots"]')
    page.locator(".modal textarea").fill("시험-A\n시험-B")
    click(page, "[data-save-lots]")
    expect(page.locator(".modal.on")).to_have_count(0)
    stage.hover()
    tip.get_by_label("끝 조건 단계").select_option("5")
    expect(tip).to_contain_text("무이슈 Lot 2/3")
    stage.click()
    expect(page.locator(".grid-input")).to_be_visible()
    page.locator(".grid-input").press("Escape")
    click(page, '[data-a="rowstage:s0-0"]')
    expect(stage).to_have_text("샘플 대기")
    expect(page.locator("[data-nh-prompt]")).to_have_count(0)
    page.locator('th [data-t="PRP"]').first.hover()
    click(tip, '[data-a="nh:request"]')
    expect(page.locator(".toast")).to_contain_text("뜻 요청을 남겼습니다")
    click(page, '[data-a="go:today"]')
    click(page, '[data-a="wedit"]')
    for widget in ("firstmonth", "fillcontent"):
        click(page, '[data-a="wgallery:side"]')
        click(page, f'[data-a^="wput:{widget}:"]')
    click(page, '[data-a="wedit"]')
    expect(page.locator('[data-wid="fillcontent"]')).to_contain_text("PRP")
    click(page, '[data-a="nh:week/0"]')
    page.reload()
    expect(page.locator('[data-a="nh:week/0"]')).to_have_attribute("aria-pressed", "true")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        try:
            local(browser)
            hosted(browser)
        finally:
            browser.close()
    print("OK")
