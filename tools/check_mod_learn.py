"""모의 Confluence에서 실제 공부 화면 두 세션으로 편집·병합을 검증한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check import ROOT, OUTPUTS, PREVIEW
from check_inhouse import import_samples
from check_products import open_macro


def button(page, label):
    return page.get_by_role("button", name=label, exact=True)


def save(page, body):
    field = page.get_by_role("textbox", name="내용")
    field.fill(body)
    field.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    expect(field).to_have_value(body)
    button(page, "저장").click()
    expect(field).to_have_count(0)


def check(browser):
    props = {}
    storage = ROOT / OUTPUTS[0]
    a, _, errors_a, _ = open_macro(browser, storage, props, "alpha")
    nav = '[data-a="go:mod-learn"]'
    a.locator(nav).click()
    expect(a.get_by_text("등록된 용어가 없습니다.")).to_be_visible()
    expect(a.locator(".view")).not_to_contain_text("HBM4-A")
    import_samples(a)
    a.locator(nav).click()
    button(a, "설명 입력").first.click()
    save(a, "합성 스텝의 검사 조건")
    b, _, errors_b, _ = open_macro(browser, storage, props, "beta")
    b.locator(nav).click()
    button(b, "합성 스텝의 검사 조건").wait_for()
    button(b, "용어 추가").click()
    b.get_by_role("textbox", name="용어").fill("합성 용어")
    button(a, "읽을거리 추가").click()
    a.get_by_role("textbox", name="제목").fill("합성 광학")
    save(a, "합성 카드 본문")
    save(b, "합성 정의")
    expect(b.locator(".view")).to_contain_text("합성 카드 본문")
    a.reload()
    button(a, "합성 용어 합성 정의").click()
    save(a, "수정한 설명 <검증>")
    button(a, "합성 용어 삭제").click()
    expect(a.get_by_text("등록된 용어가 없습니다.")).to_be_visible()
    button(a, "용어 변경 되돌리기").click()
    expect(a.locator(".view")).to_contain_text("수정한 설명 <검증>")
    b.reload()
    expect(b.locator(".view")).to_contain_text("수정한 설명 <검증>")
    expect(b.locator(".view")).to_contain_text("합성 스텝의 검사 조건")
    expect(b.locator(".view")).to_contain_text("합성 카드 본문")
    assert "mi.module.learn" in props and not errors_a and not errors_b
    preview = browser.new_page()
    preview.goto((ROOT / PREVIEW).as_uri() + "#/learn")
    expect(preview.get_by_text("미리보기 · 기본 제품과 스텝은 합성 예시입니다.")).to_be_visible()
    expect(preview.locator(".view")).not_to_contain_text("수정한 설명")


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        try:
            check(browser)
        finally:
            browser.close()
    print("OK")
