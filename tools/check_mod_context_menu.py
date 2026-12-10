"""합성 미리보기와 빈 사내판에서 위임 메뉴와 기본 편집 메뉴를 검증한다."""
from pathlib import Path

from playwright.sync_api import Error, expect, sync_playwright
from check_products import open_macro


PREVIEW = (Path(__file__).resolve().parents[1] / "preview/mi-platform-v4-mockup.html").as_uri()


def check(browser, query):
    page = browser.new_page(viewport={"width": 1100, "height": 720})
    page.goto(PREVIEW + query)
    menu = page.locator(".mi-context")
    nav = page.locator('.nav [data-a="go:notes"]').first
    expect(nav).to_be_visible()
    expect(menu).to_have_count(0)
    nav.focus()
    page.keyboard.press("ContextMenu")
    expect(menu.get_by_role("menuitem").first).to_be_focused()
    page.keyboard.press("ArrowDown")
    expect(menu.get_by_role("menuitem", name="화면 링크 복사")).to_be_focused()
    page.keyboard.press("Escape")
    expect(nav).to_be_focused()

    def native(node, extra=""):
        return node.evaluate("""el => el.dispatchEvent(new MouseEvent('contextmenu',{
            bubbles:true,cancelable:true,button:2,%s}))""" % extra)

    assert native(nav, "shiftKey:true")
    assert not native(page.locator(".content"), "clientX:1,clientY:1")
    expect(menu.get_by_role("menuitem", name="검색 또는 명령")).to_be_visible()
    page.keyboard.press("Escape")
    widget = page.locator("[data-wid]").first
    assert not native(widget, "clientX:1099,clientY:719")
    box = menu.bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 1100
    assert box["y"] >= 0 and box["y"] + box["height"] <= 720
    menu.get_by_role("menuitem", name="위젯 배치 편집").click()
    expect(page.locator(".wg.ed").first).to_be_visible()

    page.evaluate("""() => {localStorage.setItem('mi4.jr',JSON.stringify({
        '2/3':[{t:'합성 메모',d:0,rich:'<a href="https://example.org/">합성 메모</a>'},
               {t:'',tb:[['가','나'],['다','라']]},
               {t:'',img:{u:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='}}]
    })); MI_STORE.s.reloading=true;}""")
    page.goto(PREVIEW + query + "#/notes/2-3")
    page.reload()
    editor = page.locator(".jr .jt").first
    editor.focus()
    assert native(editor)
    expect(menu).to_have_count(0)
    bullet = page.locator(".jr .jm").first
    bullet.click(button="right")
    menu.get_by_role("menuitem", name="글머리 전환").click()
    cell = page.locator(".jtab [data-r='1'][data-c='1']")
    cell.click(button="right")
    operation = page.locator('.jtable-op option[value="ra"]').text_content()
    menu.get_by_role("menuitem", name=operation, exact=True).click()
    expect(page.locator(".jtab tr")).to_have_count(3)
    cell.click()
    assert native(cell)
    assert bullet.evaluate("""el=>el.dispatchEvent(new KeyboardEvent('keydown',{
        key:'ContextMenu',isComposing:true,bubbles:true,cancelable:true}))""")
    expect(menu).to_have_count(0)
    editor.locator("a").click(button="right")
    expect(menu.get_by_role("menuitem", name="링크 주소 복사")).to_be_visible()
    menu.get_by_role("menuitem", name="링크 해제").click()
    expect(editor.locator("a")).to_have_count(0)
    page.locator(".jimg").click(button="right")
    menu.get_by_role("menuitem", name="사진 확대·편집").click()
    expect(page.locator(".note-photo[open]")).to_be_visible()
    page.close()


def check_step_issue(browser):
    storage = Path(__file__).resolve().parents[1] / "src/mi-platform-v4/mi-platform-v4-storage.xml"
    props = {
        "mi.data.idx": {"value": {"v": 1, "mods": ["기타"], "seq": 2,
                                  "prods": [{"id": "합성제품", "key": "p1"}]}, "version": {"number": 1}},
        "mi.data.p.p1": {"value": {"s": [{"key": "s1",
                          "r": ["S10", "합성 공정", "합성 방식", "기타", 2, "", None, "", "", ""]}]},
                         "version": {"number": 1}},
    }
    page, _, errors, _ = open_macro(browser, storage, props)
    product = page.locator('.nav [data-a="go:product/합성제품"]')
    product.click(button="right")
    page.get_by_role("menuitem", name="열기").first.click()
    page.locator('tr[data-step="s1"] td').first.click(button="right")
    page.get_by_role("menuitem", name="스텝 이슈 보기").click()
    page.locator('[data-a="mod:issues:new"]').click()
    page.get_by_label("증상", exact=True).fill("합성 증상")
    page.get_by_label("증상", exact=True).click(button="right")
    expect(page.locator(".mi-context")).to_have_count(0)
    page.locator('[name="links"][value="s1"]').check()
    page.locator("[data-issue-save]").click()
    page.get_by_role("button", name="합성 증상", exact=True).first.click(button="right")
    page.get_by_role("menuitem", name="증상 편집").click()
    expect(page.get_by_label("증상 바로 편집")).to_have_value("합성 증상")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = pw.chromium.launch()
        for query in ("", "?plain=1"):
            check(browser, query)
        check_step_issue(browser)
        browser.close()
    print("context menu OK")
