"""18장 첫 묶음. 두 데이터 모드와 쓰기 권한 진단의 화면 경로를 확인한다."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from check import PREVIEW, ROOT, SRC
from check_products import open_macro


def action(page, value):
    return page.locator(f'[data-a="{value}"]:visible').first


def add_widget(page):
    expect(page.locator('[data-wid="inspections"]')).to_have_count(0)
    action(page, "wedit").click()
    action(page, "wgallery:side").first.click()
    action(page, "wput:inspections:side").click()
    action(page, "wedit").click()


def check_preview(browser, plain):
    page = browser.new_page()
    requests = []
    page.on("request", lambda r: requests.append(r.url))
    page.goto((ROOT / PREVIEW).as_uri() + ("?plain=1" if plain else ""))
    expect(action(page, "conn")).to_contain_text("단독 미리보기")
    assert not any("/rest/" in url for url in requests)
    add_widget(page)
    if plain:
        expect(page.locator('[data-wid="inspections"]')).to_contain_text("없어요")
    page.keyboard.press("n")
    expect(page.locator(".landing-new button")).to_have_text(["문제", "시험", "부탁", "메모"])
    expect(action(page, "imp")).to_be_visible()
    page.get_by_role("button", name="문제", exact=True).click()
    expect(page.locator("[data-issue-save]")).to_be_visible()
    page.keyboard.press("Escape")
    action(page, "newmenu").click()
    page.get_by_role("button", name="시험", exact=True).click()
    expect(page.locator('[data-eval-field="title"]')).to_be_visible()
    action(page, "newmenu").click()
    page.get_by_role("button", name="부탁", exact=True).click()
    expect(action(page, "askt:결과 확인")).to_be_visible()
    page.keyboard.press("Escape")
    action(page, "newmenu").click()
    page.get_by_role("button", name="메모", exact=True).click()
    expect(page.locator(".nmain .jt").first).to_be_visible()
    action(page, "ui:open").click()
    page.get_by_label("안내 줄이기").check()
    page.reload()
    expect(page.locator(".jhint")).to_be_hidden()
    expect(action(page, "newmenu")).to_have_attribute("title", "새로 만들기 (N)")
    page.goto((ROOT / PREVIEW).as_uri() + ("?plain=1" if plain else "") + "#/today")
    expect(action(page, "guideoff")).to_have_count(0)
    page.close()


def check_macro(browser, screenshots):
    props = {}
    step = {"key": "i2", "r": ["S10", "합성 스텝", "합성 검사", "기타", 3, "합성 사용자", None,
                               "v1", "", ""], "ppid": ["P-01"], "lot": "2026-12-10",
            "link": "https://example.test/edm/sample"}
    for key, value in [
        ("mi.data.idx", {"v": 1, "seq": 3, "mods": ["기타"], "prods": [
            {"id": "합성 제품", "key": "i1", "parts": 1}]}),
        ("mi.data.p.i1", {"s": [step, {**step, "key": "i3", "r": [*step["r"][:5], "다른 담당", *step["r"][6:]]}]})
    ]:
        props[key] = {"value": value, "version": {"number": 1}}
    page, _, errors, _ = open_macro(browser, ROOT / SRC / "mi-platform-v4-storage.xml", props,
                                     hold_requests=False, app_window=True)
    expect(action(page, "go:product/합성 제품")).to_be_visible()
    page.evaluate("""() => {MI_STORE.s.name='합성 사용자 / 검사'; Object.defineProperty(navigator,
        'clipboard',{value:{writeText:async s=>window.copied=s}})}""")
    add_widget(page)
    widget = page.locator('[data-wid="inspections"]')
    expect(widget.locator(".landing-point")).to_have_count(1)
    expect(widget.locator(".stg i")).to_have_count(6)
    widget.get_by_role("button", name="P-01").click()
    assert page.evaluate("window.copied") == "P-01"
    if screenshots:
        screenshots.mkdir(parents=True, exist_ok=True)
        for theme in ["light", "dark"]:
            if page.locator("#mi").get_attribute("data-theme") != theme:
                action(page, "theme").click()
            widget.screenshot(path=str(screenshots / f"landing-{theme}.png"))
    action(page, "go:product/합성 제품").click()
    page.get_by_role("button", name="권한 신청 문장 복사").first.click()
    assert step["link"] in page.evaluate("window.copied")
    action(page, "conn").click()
    action(page, "adminCopy").click()
    assert "TEST 공간" in page.evaluate("window.copied")
    page.route("**/rest/api/content/101/property", lambda r: r.fulfill(status=403, json={}))
    action(page, "dg:prop").click()
    expect(action(page, "conn")).to_contain_text("속성 편집 권한 필요")
    page.route("**/rest/api/content", lambda r: r.fulfill(status=403, json={}))
    action(page, "dg:page").click()
    expect(action(page, "conn")).to_contain_text("하위 페이지 추가")
    page.route("**/rest/api/user/current", lambda r: r.fulfill(status=403, json={}))
    action(page, "dg:basic").click()
    expect(action(page, "conn")).to_contain_text("REST 접근 확인")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for plain in [False, True]:
            check_preview(browser, plain)
        check_macro(browser, args.screenshots)
        browser.close()
