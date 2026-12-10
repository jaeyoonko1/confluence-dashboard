"""모의 Confluence 사내 매크로에서 제품 추이와 사용자 간 병합을 확인한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, ROOT
from check_products import open_macro


def check_trends(browser):
    product = {"id": "합성 제품", "key": "i1", "parts": 1, "plan": None}
    steps = [{"key": f"s{i}", "r": [str(i), "합성 공정", "검사", "기타", stage,
                                      "", None, "", "", ""]} for i, stage in enumerate([3, 4, 5])]
    props = {key: {"value": val, "version": {"number": 1}} for key, val in [
        ("mi.data.idx", {"v": 1, "seq": 5, "mods": ["기타"], "prods": [product]}),
        ("mi.data.p.i1", {"s": steps}),
    ]}

    def open_user(user):
        page, _, errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props, user)
        page.locator('[data-a="go:mod-trends"]').click()
        expect(page.get_by_role("button", name="이번 주 기록")).to_be_visible()
        return page, errors

    def click(page, label):
        page.get_by_role("button", name=label, exact=True).click()

    a, errors_a = open_user("user-a")
    b, errors_b = open_user("user-b")
    click(a, "이번 주 기록")
    expect(a.get_by_label("계획 %")).to_have_value("")
    expect(a.get_by_label("PRP 연동 이상")).to_have_value("2")
    expect(a.get_by_label("필요 포인트")).to_have_value("3")
    a.get_by_label("기준 주").fill("2027-01-06")
    a.get_by_label("계획 %").fill("75")
    click(a, "저장")
    expect(a.get_by_role("button", name="2027-01-04")).to_be_visible()
    click(b, "마일스톤 추가")
    name = b.get_by_label("마일스톤 이름")
    name.fill("첫 합성 Lot")
    name.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    expect(name).to_have_value("첫 합성 Lot")
    click(b, "저장")
    expect(b.get_by_role("button", name="실제 67% (2/3)")).to_be_visible()
    click(a, "계획 75%")
    expect(a.get_by_label("계획 %")).to_be_focused()
    a.get_by_label("계획 %").fill("80")
    click(a, "저장")
    expect(a.get_by_role("button", name="첫 합성 Lot")).to_be_visible()
    click(b, "계획 75%")
    b.get_by_label("계획 %").fill("50")
    click(b, "저장")
    expect(b.get_by_role("button", name="초안 닫기")).to_be_visible()
    expect(b.get_by_label("계획 %")).to_have_value("50")
    click(b, "초안 닫기")
    expect(b.get_by_role("button", name="계획 80%")).to_be_visible()
    row = a.locator(".row-f").filter(has=a.get_by_role("button", name="첫 합성 Lot"))
    row.get_by_role("button", name="삭제").click()
    expect(a.get_by_role("button", name="첫 합성 Lot")).to_have_count(0)
    click(a, "되돌리기")
    expect(a.get_by_role("button", name="첫 합성 Lot")).to_be_visible()
    a.reload()
    expect(a.get_by_role("button", name="계획 80%")).to_be_visible()
    chart = a.get_by_role("img", name="주별 계획과 실제 셋업률 및 마일스톤")
    expect(chart.locator("circle")).to_have_count(2)
    expect(chart.locator("g title")).to_contain_text("첫 합성 Lot")
    click(a, "이번 주 기록")
    a.get_by_label("기준 주").fill("2027-01-11")
    a.get_by_label("계획 %").fill("90")
    click(a, "저장")
    expect(a.get_by_role("button", name="계획 90%")).to_be_visible()
    series = chart.locator('path[stroke-width="2"]')
    assert all("L" in path.get_attribute("d") for path in series.all())
    click(a, "되돌리기")
    expect(a.get_by_role("button", name="계획 90%")).to_have_count(0)
    assert "mi.module.trends" in props
    assert not errors_a and not errors_b, (errors_a, errors_b)


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        check_trends(browser)
        browser.close()
    print("OK")
