"""구조 화면의 원본 조회, 셀 편집, 드래그, 복구와 두 계정 병합을 검사한다."""
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, PREVIEW, ROOT
from check_products import open_macro


def check_structure(browser):
    props = {}

    def session(account, storage=ROOT / OUTPUTS[0]):
        page, _, errors, _ = open_macro(browser, storage, props, account=account)
        page.locator('[data-a="go:mod-structure"]').click()
        expect(page.get_by_role("button", name="일 추가")).to_be_enabled()
        return page, errors

    def button(page, name):
        return page.locator("mi-structure").get_by_role("button", name=name, exact=True)

    def row(page, name):
        return page.locator("[data-row]").filter(has=page.get_by_role("button", name=name, exact=True))

    def create(page, name):
        button(page, "일 추가").click()
        editor = page.get_by_label("새 일 이름")
        editor.fill(name)
        editor.press("Enter")
        expect(row(page, name)).to_be_visible()

    a, errors_a = session("user-a")
    b, errors_b = session("user-b")
    expect(a.locator("[data-row]")).to_have_count(0)
    create(a, "합성 검사")
    create(b, "합성 분석")
    expect(b.locator("[data-row]")).to_have_count(2)
    a.reload()
    expect(row(a, "합성 분석")).to_be_visible()
    row(a, "합성 검사").locator('[data-field="t"]').click()
    editor = a.get_by_label("이름 편집", exact=True)
    editor.fill("한글 조합 검사")
    editor.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    expect(editor).to_be_focused()
    editor.press("Enter")
    expect(row(a, "한글 조합 검사")).to_be_visible()
    row(b, "합성 검사").locator('[data-field="t"]').click()
    stale = b.get_by_label("이름 편집", exact=True)
    stale.fill("충돌한 초안")
    stale.press("Enter")
    expect(b.locator(".toast")).to_contain_text("변경")
    expect(stale).to_have_value("충돌한 초안")
    stale.press("Escape")
    row(a, "한글 조합 검사").locator('[data-field="st"]').click()
    a.get_by_label("상태 편집").select_option("완료")
    button(a, "담당 › 상태").click()
    done = a.locator("[data-group]").filter(has=a.get_by_text("완료", exact=True))
    row(a, "합성 분석").drag_to(done)
    expect(row(a, "합성 분석").locator('[data-field="st"]')).to_have_text("완료")
    button(a, "되돌리기").click()
    expect(row(a, "합성 분석").locator('[data-field="st"]')).to_have_text("대기")
    row(a, "한글 조합 검사").get_by_title("일 상세").click()
    a.get_by_role("button", name="일 삭제").click()
    expect(row(a, "한글 조합 검사")).to_have_count(0)
    button(a, "되돌리기").click()
    expect(row(a, "한글 조합 검사")).to_be_visible()
    b.reload()
    expect(row(b, "한글 조합 검사").locator('[data-field="st"]')).to_have_text("완료")
    assert not errors_a + errors_b, errors_a + errors_b
    a.close()
    b.close()

    # 제품과 요청은 기존 저장 형식을 그대로 사용한다.
    for k, v in [
        ("mi.data.idx", {"v": 1, "seq": 2, "mods": [], "prods": [{"id": "합성 제품", "key": "i1"}]}),
        ("mi.data.p.i1", {"s": [{"key": "i2", "r": ["S10", "합성 스텝", "", "", 1, "", None, "", "", ""]}]}),
        ("mi.item", {"id": "R-2500", "t": "합성 요청", "p": "합성 제품", "pk": "i1", "stage": 0}),
        ("mi.jr.user-c", {"d": {"todos": json.dumps([{"id": "T-0531", "t": "합성 할일", "who": "나"}])}}),
    ]:
        props[k] = {"value": v, "version": {"number": 1}}
    p, errors = session("user-c")
    expect(row(p, "합성 스텝")).to_be_visible()
    row(p, "합성 요청").locator('[data-field="who"]').click()
    p.get_by_label("담당 편집").fill("합성 담당")
    p.get_by_label("담당 편집").press("Enter")
    expect(row(p, "합성 요청")).to_contain_text("합성 담당")
    assert props["mi.item"]["value"]["who"] == "합성 담당"
    row(p, "합성 스텝").locator('[data-field="who"]').click()
    p.get_by_label("담당 편집").fill("스텝 담당")
    p.get_by_label("담당 편집").press("Enter")
    expect(row(p, "합성 스텝")).to_contain_text("스텝 담당")
    row(p, "합성 할일").locator('[data-field="st"]').click()
    p.get_by_label("상태 편집").select_option("완료")
    expect(row(p, "합성 할일").locator('[data-field="st"]')).to_have_text("완료")
    p.reload()
    expect(row(p, "합성 스텝")).to_contain_text("스텝 담당")
    expect(row(p, "합성 할일").locator('[data-field="st"]')).to_have_text("완료")
    assert not errors, errors
    p.close()

    # 독립 모듈을 붙인 매크로에서도 같은 화면이 해당 모듈 저장소를 조회한다.
    probe = """MI_MODULES.register({id:'issue',label:'합성 이슈',render(){return '';}});"""
    with TemporaryDirectory() as directory:
        fixture = Path(directory) / "macro.xml"
        fixture.write_text((ROOT / OUTPUTS[0]).read_text("utf-8").replace(
            "var D=MI_DATA;", probe + "var D=MI_DATA;", 1), encoding="utf-8")
        payload = json.dumps([{"id": "item", "title": "연결된 합성 이슈", "status": "진행"}]).encode()
        props["mi.module.issue"] = {"value": {"tag": "test", "count": 1}, "version": {"number": 1}}
        props["mi.module.issue.test.0"] = {"value": base64.b64encode(payload).decode(), "version": {"number": 1}}
        p, errors = session("user-d", fixture)
        expect(p.locator("[data-row]").filter(has_text="연결된 합성 이슈")).to_contain_text("진행")
        assert not errors, errors
        p.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        check_structure(browser)
        page = browser.new_page()
        page.goto((ROOT / PREVIEW).as_uri() + "#/structure")
        expect(page.locator("mi-structure")).to_contain_text("합성 미리보기")
        browser.close()
