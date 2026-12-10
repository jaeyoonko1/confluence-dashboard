"""평가 모듈의 사내판 편집, 단계 이력, 두 사용자 병합 및 복원을 확인한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, ROOT
from check_products import open_macro


def button(page, name):
    return page.locator("[data-eval-page]").get_by_role("button", name=name, exact=True)


def field(page, label):
    return page.locator("[data-eval-page]").get_by_label(label, exact=True)


def open_list(page):
    page.locator('[data-a="go:mod-evals"]').first.click()
    expect(button(page, "새 평가")).to_be_visible()


def main():
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        props = {}
        a, _, errors_a, _ = open_macro(browser, ROOT / OUTPUTS[0], props)
        b, _, errors_b, _ = open_macro(browser, ROOT / OUTPUTS[0], props, account="other")
        for page in (a, b):
            open_list(page)
            expect(page.get_by_text("등록된 평가가 없습니다.")).to_be_visible()

        for page, title in ((a, "합성 평가 가"), (b, "합성 평가 나")):
            button(page, "새 평가").click()
            name = field(page, "평가 건")
            name.fill(title)
            name.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
            expect(name).to_be_focused()
            field(page, "설비").fill("합성 설비")
            field(page, "도달 단계").select_option("측정 2차")
            field(page, "진행판").fill("합성 설비\t합성 샘플\t측정 대기")
            button(page, "저장").click()
            expect(page.get_by_text(title, exact=True)).to_be_visible()
        expect(b.get_by_text("합성 평가 가", exact=True)).to_be_visible()

        button(a, "상태 편집").click()
        field(a, "상태").select_option("종료")
        field(a, "결과").select_option("중단")
        button(a, "저장").click()
        expect(field(a, "결론 · 중단 이유")).to_be_visible()
        field(a, "결론 · 중단 이유").fill("합성 샘플 부족")
        field(a, "이어서 하려면").fill("샘플 보충 후 측정")
        button(a, "저장").click()
        expect(a.locator(".seg5 i.stop")).to_have_count(1)
        a.reload()
        open_list(a)
        row = a.get_by_role("row").filter(has_text="합성 평가 가").first
        expect(row).to_contain_text("합성 샘플 부족")
        expect(a.get_by_text("합성 평가 나", exact=True)).to_be_visible()
        row.get_by_role("button", name="상세", exact=True).click()
        history = a.get_by_role("table", name="이력", exact=True)
        expect(history.locator("tbody tr")).to_have_count(2)
        expect(history.locator("tbody tr").first).to_contain_text("샘플 보충 후 측정")
        button(a, "진행판").click()
        expect(a.get_by_role("table", name="진행판")).to_contain_text("측정 대기")
        row.get_by_role("button", name="삭제", exact=True).click()
        expect(row).to_have_count(0)
        a.reload()
        open_list(a)
        button(a, "삭제함").click()
        button(a, "복원").click()
        expect(button(a, "복원")).to_have_count(0)
        button(a, "평가 목록").click()
        expect(row).to_contain_text("측정 2차")
        stale = b.get_by_role("row").filter(has_text="합성 평가 가").first
        stale.get_by_role("button", name="설비 편집").click()
        field(b, "설비").fill("합성 설비 수정")
        button(b, "저장").click()
        expect(button(b, "확인 후 저장")).to_be_visible()
        expect(field(b, "설비")).to_have_value("합성 설비 수정")
        expect(field(b, "결과")).to_have_value("중단")
        button(b, "확인 후 저장").click()
        expect(stale).to_contain_text("합성 설비 수정")
        expect(stale).to_contain_text("합성 샘플 부족")
        assert not errors_a and not errors_b, (errors_a, errors_b)
        browser.close()


if __name__ == "__main__":
    main()

