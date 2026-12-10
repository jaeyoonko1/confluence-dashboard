"""python tools/screenshots.py <출력폴더> — 모의 사내판의 라이트·다크 화면 10장."""
import argparse
from pathlib import Path

from playwright.sync_api import Error, expect, sync_playwright

from check_inhouse import action, import_samples
from check_products import open_macro


def capture(browser, output):
    storage = Path(__file__).resolve().parents[1] / "src/mi-platform-v4/mi-platform-v4-storage.xml"
    page, _, errors, _ = open_macro(browser, storage, {}, app_window=True)
    import_samples(page)
    action(page, "guideoff").click()
    output.mkdir(parents=True, exist_ok=True)
    for theme in ("light", "dark"):
        if page.locator("#mi").get_attribute("data-theme") != theme:
            action(page, "theme").click()
        expect(page.locator("#mi")).to_have_attribute("data-theme", theme)
        for screen in ("today", "product", "import"):
            if screen == "today":
                action(page, "go:today").click()
                expect(page.locator('.wg[data-wid="lots"]')).to_contain_text("접합 검사")
            elif screen == "product":
                page.locator(".nav .ni").filter(has_text="PKG").click()
                expect(page.locator('[data-field="plan"]')).to_have_text("파트-A")
            else:
                action(page, "imp").click()
                expect(action(page, "impsource:PKG")).to_have_attribute("aria-pressed", "true")
            page.mouse.move(0, 0)
            page.locator(".toast.on").wait_for(state="hidden")
            page.screenshot(path=output / f"{theme}-{screen}.png", animations="disabled")
        page.keyboard.press("Escape")
        action(page, "go:notes").first.click()
        editor = page.locator(".jt").first
        if theme == "light":
            editor.fill("검사 계획")
            editor.press("Control+3")
            editor.press("End")
            editor.press("Enter")
            page.keyboard.insert_text("반복 측정 결과 확인")
            page.keyboard.press("Control+1")
        for state in ("expanded", "collapsed"):
            if state == "collapsed":
                action(page, "collapse").click()
            page.mouse.move(0, 0)
            page.screenshot(path=output / f"{theme}-notes-{state}.png", animations="disabled")
        action(page, "collapse").click()
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = playwright.chromium.launch()
        capture(browser, args.output)
        browser.close()
