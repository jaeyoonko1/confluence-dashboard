"""모의 Confluence에서 캡처·메일·복구와 두 사용자 저장을 검증한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, ROOT
from check_products import open_macro


def action(page, value):
    return page.locator(f'[data-a="mod:drafts:{value}"]:visible').first


def capture(page, kind, title):
    action(page, "capture").click()
    page.get_by_label("유형").select_option(kind)
    page.get_by_label("메신저 대화 또는 메일 본문").fill(
        f"제목: {title}\n증상: 합성 신호 편차\n요청 내용: 합성 측정 의뢰\n원문 전용 줄")
    page.get_by_role("button", name="항목 확인", exact=True).click()
    expect(page.get_by_label("제목", exact=True)).to_have_value(title)
    field = "증상" if kind == "지식" else "요청 내용"
    expect(page.get_by_label(field, exact=True)).to_have_value(
        "합성 신호 편차" if kind == "지식" else "합성 측정 의뢰")
    page.get_by_role("button", name="확인한 항목 저장").click()
    expect(page.get_by_role("button", name=title, exact=True)).to_be_visible()


def check(browser):
    props = {}
    a, _, errors_a, _ = open_macro(browser, ROOT / OUTPUTS[0], props, "a")
    b, _, errors_b, _ = open_macro(browser, ROOT / OUTPUTS[0], props, "b")
    for page in (a, b):
        page.locator('[data-a="go:mod-drafts"]').click()
        expect(page.get_by_text("저장한 초안이 없습니다.")).to_be_visible()
    capture(a, "지식", "합성 지식")
    capture(b, "요청", "합성 요청")
    expect(b.get_by_role("button", name="합성 지식", exact=True)).to_be_visible()
    a.reload()
    a.get_by_role("button", name="합성 지식", exact=True).click()
    a.get_by_label("제목", exact=True).fill("수정한 지식")
    a.get_by_role("button", name="확인한 항목 저장").click()
    expect(a.get_by_role("button", name="수정한 지식", exact=True)).to_be_visible()
    a.reload()
    row = a.locator(".row-f").filter(has=a.get_by_role("button", name="수정한 지식", exact=True)).last
    for name in ("회신", "독촉"):
        row.get_by_role("button", name=name, exact=True).click()
        mail = a.get_by_label("복사할 메일")
        assert f"[{name}] 수정한 지식" in mail.input_value()
        a.context.grant_permissions(["clipboard-read", "clipboard-write"])
        mail.fill("수정한 합성 메일")
        a.get_by_role("button", name="복사", exact=True).click()
        assert a.evaluate("navigator.clipboard.readText()") == "수정한 합성 메일"
        a.keyboard.press("Escape")
    row.get_by_role("button", name="삭제", exact=True).click()
    expect(a.get_by_role("button", name="수정한 지식", exact=True)).to_have_count(0)
    action(a, "undo").click()
    expect(row).to_be_visible()
    a.reload()
    expect(row).to_be_visible()
    expect(a.get_by_role("button", name="합성 요청", exact=True)).to_be_visible()
    assert not errors_a + errors_b, errors_a + errors_b


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        check(browser)
        browser.close()
