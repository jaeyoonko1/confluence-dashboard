"""모의 Confluence 두 계정의 설비사 요청과 오늘 위젯을 확인한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, ROOT
from check_products import open_macro


def action(page, value):
    return page.locator(f'[data-a="mod:vendor:{value}"]')


def create(page, vendor, title):
    action(page, "new").click()
    page.get_by_label("설비사", exact=True).fill(vendor)
    field = page.get_by_label("요청 내용")
    field.fill(title)
    field.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    expect(field).to_be_focused()
    page.get_by_label("기한", exact=True).fill("2027-01-20")
    action(page, "save").click()
    expect(page.get_by_role("button", name=title, exact=True)).to_be_visible()


def check(browser):
    props = {}
    first, _, first_errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props)
    second, _, second_errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props, account="other")
    for page in (first, second):
        page.evaluate("location.hash='/vendor'")
        expect(page.get_by_text("등록된 설비사 요청이 없습니다.")).to_be_visible()
    create(first, "합성 설비사 가", "합성 기한 확인")
    create(second, "합성 설비사 나", "합성 회신 확인")
    expect(second.locator("[data-vendor-row]")).to_have_count(2)
    first.get_by_role("button", name="합성 기한 확인").click()
    first.get_by_label("요청 내용").fill("합성 일정 변경")
    action(first, "save").click()
    expect(first.locator("[data-vendor-row]")).to_have_count(2)
    first.reload()
    row = first.locator("[data-vendor-row]").filter(has_text="합성 일정 변경")
    expect(row).to_contain_text("2027-01-20")
    row.get_by_role("button", name="삭제").click()
    expect(row).to_have_count(0)
    action(first, "undo").click()
    expect(row).to_be_visible()
    second.get_by_role("button", name="합성 기한 확인").click()
    second.get_by_label("요청 내용").fill("합성 충돌 초안")
    action(second, "save").click()
    expect(second.get_by_role("alert")).to_be_visible()
    expect(second.get_by_label("요청 내용")).to_have_value("합성 충돌 초안")
    action(second, "cancel").click()
    expect(second.get_by_role("button", name="합성 일정 변경")).to_be_visible()
    row.get_by_role("button", name="요청", exact=True).click()
    first.get_by_label("진행 단계").select_option("종결")
    action(first, "save").click()
    expect(row).to_contain_text("종결")
    first.locator('[data-a="go:today"]').first.click()
    first.locator('[data-a="wedit"]').first.click()
    first.locator('[data-a="wgallery:side"]').first.click()
    first.locator('[data-a="wput:mod-vendor:side"]').click()
    widget = first.locator('[data-wid="mod-vendor"]')
    expect(widget).to_contain_text("합성 회신 확인")
    expect(widget).not_to_contain_text("합성 일정 변경")
    first.locator('[data-a="wedit"]').first.click()
    widget.get_by_role("button", name="합성 설비사 나", exact=False).click()
    expect(first.locator("[data-vendor-row]")).to_have_count(1)
    assert not first_errors + second_errors, first_errors + second_errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="chrome")
        except Error:
            browser = playwright.chromium.launch()
        check(browser)
        browser.close()
