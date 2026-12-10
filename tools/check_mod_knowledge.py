"""모의 Confluence에서 노하우 카드의 저장, 검색, 충돌 및 복원을 확인한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check import ROOT, OUTPUTS
from check_products import open_macro


def main():
    product = {"id": "합성제품", "key": "i1", "parts": 1, "plan": 1}
    step = {"key": "i2", "r": ["S10", "합성단계 A", "합성 방식", "기타", 0,
                               "", None, "", "", ""]}
    props = {k: {"version": {"number": 1}, "value": v} for k, v in (
        ("mi.data.idx", {"v": 1, "seq": 2, "mods": ["기타"], "prods": [product]}),
        ("mi.data.p.i1", {"s": [step]}))}
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        a, _, errors_a, _ = open_macro(browser, ROOT / OUTPUTS[0], props)
        b, _, errors_b, _ = open_macro(browser, ROOT / OUTPUTS[0], props, account="other")

        def click(page, label):
            page.get_by_role("button", name=label, exact=True).click()

        def add(page, title):
            click(page, "카드 추가")
            page.get_by_label("제목", exact=True).fill(title)

        def save(page, title, label="저장"):
            click(page, label)
            expect(page.get_by_role("button", name=title, exact=True)).to_be_visible()

        def reload(page):
            page.reload()
            expect(page.get_by_role("button", name="카드 추가")).to_be_visible()

        for page in (a, b):
            page.locator('[data-a="go:mod-knowledge"]').click()
            expect(page.get_by_text("등록된 노하우 카드가 없어요.")).to_be_visible()
            expect(page.get_by_text("합성 예시")).to_have_count(0)
        add(a, "합성 표면 비교")
        step_label = a.locator("#mi-knowledge-steps option").first.get_attribute("value")
        a.get_by_label("제품 · 스텝").fill(step_label)
        a.get_by_label("설비", exact=True).fill("합성 광학기")
        a.get_by_label("결함", exact=True).fill("합성 줄무늬")
        a.get_by_label("단계", exact=True).select_option("가설")
        field = a.get_by_label("관찰 · 가설")
        field.fill("조명 방향을 바꾸어 비교")
        field.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
        expect(field).to_be_focused()
        save(a, "합성 표면 비교")
        add(b, "합성 기준 비교")
        save(b, "합성 기준 비교")
        reload(a)
        rows = a.locator("[data-knowledge-row]:visible")
        expect(rows).to_have_count(2)
        click(a, "연결 스텝 열기")
        expect(a.locator(".grid-input")).to_have_value("S10")
        expect(a.locator('[data-grid="i2"][data-field="name"]')).to_have_text("합성단계 A")
        a.keyboard.press("Escape")
        a.locator('[data-a="go:mod-knowledge"]').click()
        for term in ("합성단계 A", "합성 광학기", "합성 줄무늬", "가설", "조명 방향"):
            a.get_by_label("지식 검색").fill(term)
            expect(rows).to_have_count(1)
            expect(rows).to_contain_text("합성 표면 비교")
        a.get_by_label("지식 검색").fill("")
        click(a, "합성 표면 비교")
        click(b, "합성 표면 비교")
        a.get_by_label("단계", exact=True).select_option("검증")
        a.get_by_label("검증 근거 · 조치").fill("반복 관찰 결과")
        save(a, "합성 표면 비교")
        b.get_by_label("제목", exact=True).fill("보존할 초안")
        click(b, "저장")
        expect(b.get_by_label("제목", exact=True)).to_have_value("보존할 초안")
        save(b, "보존할 초안", "새 카드로 저장")
        click(b, "되돌리기")
        expect(b.locator("[data-knowledge-row]")).to_have_count(2)
        reload(a)
        expect(rows.filter(has_text="합성 표면 비교")).to_contain_text("반복 관찰 결과")
        click(a, "합성 표면 비교")
        a.get_by_label("제목", exact=True).fill("임시 제목")
        save(a, "임시 제목")
        click(a, "되돌리기")
        click(a, "합성 표면 비교")
        click(a, "삭제")
        expect(rows).to_have_count(1)
        click(a, "되돌리기")
        expect(rows).to_have_count(2)
        reload(b)
        expect(b.locator("[data-knowledge-row]").filter(has_text="합성 표면 비교")).to_contain_text("검증")
        assert not (errors_a or errors_b), (errors_a, errors_b)
        browser.close()


if __name__ == "__main__":
    main()
