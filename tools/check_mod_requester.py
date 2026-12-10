"""요청자 렌즈의 사내 시작 화면과 공유 대기 항목을 검사한다."""
from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, ROOT
from check_inhouse import action
from check_products import open_macro


def run_case(browser):
    props = {key: {"value": value, "version": {"number": 1}} for key, value in [
        ("mi.data.idx", {"v": 1, "seq": 2, "mods": ["기타"],
                         "prods": [{"id": "합성 제품", "key": "i1", "parts": 1}]}),
        ("mi.data.p.i1", {"s": [{"key": "i2", "r": ["S10", "표면 검사", "광학", "기타",
                                                    3, "", None, "", "orange", ""]}]}),
        ("mi.item", {"id": "R-2500", "t": "작성자 전용 요청", "requesterKey": "writer-a",
                     "from": "합성 사용자", "stage": 2, "due": "내일"})
    ]}
    storage = ROOT / OUTPUTS[0]

    def open_user(name):
        page, _, errors, _ = open_macro(browser, storage, props, account=name)
        action(page, "lensmenu").click()
        action(page, "lens:req").click()
        expect(page.get_by_role("heading", name="제품별 MI 준비 현황")).to_be_visible()
        expect(page.get_by_text("합성 미리보기")).to_have_count(0)
        expect(action(page, "mod:requester:new")).to_be_visible()
        return page, errors

    def add(page, title):
        action(page, "mod:requester:new").click()
        page.get_by_label("제품", exact=True).fill("합성 제품")
        field = page.get_by_label("기다리는 것", exact=True)
        field.fill(title)
        field.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
        expect(field).to_be_visible()
        field.press("Enter")
        expect(page.get_by_role("button", name=title, exact=True)).to_be_visible()

    first, errors_a = open_user("writer-a")
    second, errors_b = open_user("writer-b")
    expect(first.get_by_role("button", name="작성자 전용 요청", exact=False)).to_be_visible()
    expect(second.get_by_role("button", name="작성자 전용 요청", exact=False)).to_have_count(0)
    first.get_by_role("button", name="준비 예정일 입력").click()
    first.get_by_label("예상 준비일").fill("2027-01-12")
    action(first, "mod:requester:save").click()
    expect(first.get_by_role("button", name="준비 2027-01-12")).to_be_visible()
    add(first, "합성 샘플")
    add(second, "합성 도면")
    expect(second.get_by_role("button", name="합성 샘플", exact=True)).to_be_visible()
    first.get_by_role("button", name="합성 샘플", exact=True).click()
    first.get_by_label("기다리는 것", exact=True).fill("합성 시편")
    action(first, "mod:requester:save").click()
    expect(first.get_by_role("button", name="합성 도면", exact=True)).to_be_visible()
    first.reload()
    expect(first.get_by_role("button", name="준비 2027-01-12")).to_be_visible()
    row = first.get_by_role("row").filter(has_text="합성 시편")
    row.get_by_role("button", name="삭제", exact=True).click()
    expect(row).to_have_count(0)
    action(first, "mod:requester:undo").click()
    expect(row).to_be_visible()
    assert "mi.module.requester" in props
    assert not errors_a and not errors_b, (errors_a, errors_b)
    first.close()
    second.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        run_case(browser)
        browser.close()
    print("OK")
