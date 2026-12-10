"""Exercise reload, split view, stale writers and quota recovery through the shipped UI."""
from __future__ import annotations

import argparse
from pathlib import Path

from playwright.sync_api import Browser, BrowserContext, Page, expect, sync_playwright

PREVIEW = (Path(__file__).resolve().parents[1] / "preview/index.html").as_uri()
EDIT = "#editor .note-editor"
VIEW = {"width": 1440, "height": 900}


def note(context: BrowserContext) -> Page:
    page = context.new_page()
    page.goto(PREVIEW)
    page.locator('[data-a=open][data-id="note-1"]').first.click()
    expect(page.locator(EDIT)).to_be_visible()
    return page


def replace(page: Page, text: str) -> None:
    edit = page.locator(EDIT)
    edit.click()
    page.keyboard.press("Control+a")
    page.keyboard.insert_text(text)


def recover_copy(page: Page, content: str) -> None:
    page.locator("#recover-btn").click()
    page.locator('[data-a=recover-copy]').click()
    expect(page.locator(".notehead h2")).to_contain_text("복구")
    expect(page.locator(EDIT)).to_have_text(content)


def reload_position(browser: Browser) -> None:
    with browser.new_context(viewport=VIEW) as context:
        page = note(context)
        page.locator('[data-a=split]').click()
        slider = page.locator("#splitter")
        slider.focus()
        page.keyboard.press("ArrowRight")
        width = slider.input_value()
        content = "\n".join(f"합성 측정 {i + 1:02} · 동일 조건에서 관찰" for i in range(90))
        replace(page, content)
        # Place a real selection in a mid-document line and record where the viewport ended.
        target = page.locator(EDIT).get_by_text("합성 측정 46 · 동일 조건에서 관찰", exact=True)
        target.click()
        page.keyboard.press("Home")
        page.keyboard.press("ArrowRight")
        page.keyboard.press("ArrowRight")
        position = """() => {
          const s=getSelection();
          return {text:s.anchorNode?.textContent, offset:s.anchorOffset, scroll:window.scrollY};
        }"""
        before = page.evaluate(position)
        assert before["scroll"] > 0 and before["offset"] == 2, before
        page.reload()
        expect(page.locator(EDIT)).to_contain_text("합성 측정 90")
        expect(slider).to_have_value(width)
        page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        after = page.evaluate(position)
        assert before["text"] == after["text"] and before["offset"] == after["offset"], (before, after)
        assert abs(before["scroll"] - after["scroll"]) <= 2, (before, after)
        print(f"PASS split width {width}, caret {before['offset']}, scroll {before['scroll']}/{after['scroll']}")
        # No unrelated operations or timer wait between input and reload.
        replace(page, "즉시 복원 합성 기록")
        page.reload()
        expect(page.locator(EDIT)).to_have_text("즉시 복원 합성 기록")
        print("PASS immediate reload")


def stale_writer(browser: Browser) -> None:
    with browser.new_context(viewport=VIEW) as context:
        first = note(context)
        second = note(context)
        replace(first, "첫 번째 탭의 확정 기록")
        expect(first.locator("#save-status")).to_have_text("이 브라우저에 저장됨")
        replace(second, "두 번째 탭의 조사 초안")
        expect(second.locator("#recover-btn")).to_be_visible()
        second.reload()
        expect(second.locator(EDIT)).to_have_text("첫 번째 탭의 확정 기록")
        recover_copy(second, "두 번째 탭의 조사 초안")
        second.locator('[data-a=open][data-id="note-1"]').first.click()
        expect(second.locator(EDIT)).to_have_text("첫 번째 탭의 확정 기록")
        print("PASS two active tabs: stale edit recovered to a new page, original kept")


def quota(browser: Browser) -> None:
    with browser.new_context(viewport=VIEW) as context:
        page = note(context)
        original = page.locator(EDIT).inner_text()
        page.evaluate("""() => {
          const write = Storage.prototype.setItem;
          Storage.prototype.setItem = function(key, value) {
            if (this === localStorage && (key.includes('.draft.') || key.includes(':body:')))
              throw new DOMException('synthetic quota', 'QuotaExceededError');
            return write.call(this, key, value);
          };
        }""")
        replace(page, "용량 초과 뒤 복구할 합성 본문")
        expect(page.locator("#recover-btn")).to_be_visible()
        page.reload()
        expect(page.locator(EDIT)).to_have_text(original, use_inner_text=True)
        recover_copy(page, "용량 초과 뒤 복구할 합성 본문")
        page.locator('[data-a=open][data-id="note-1"]').first.click()
        expect(page.locator(EDIT)).to_have_text(original, use_inner_text=True)
        print("PASS injected local quota: persisted tab recovery and intact original")


def multiple_recoveries(browser: Browser) -> None:
    with browser.new_context(viewport=VIEW) as context:
        page = note(context)
        page.evaluate("""() => {
          const write = Storage.prototype.setItem;
          Storage.prototype.setItem = function(key, value) {
            if (this === localStorage && (key.includes('.draft.') || key.includes(':body:')))
              throw new DOMException('synthetic quota', 'QuotaExceededError');
            return write.call(this, key, value);
          };
        }""")
        replace(page, "첫 개인 페이지의 실패한 초안")
        expect(page.locator("#recover-btn")).to_be_visible()
        page.locator('#rail [data-id="note-root"]').click()
        expect(page.locator("#recover-btn")).to_be_hidden()
        replace(page, "둘째 개인 페이지의 실패한 초안")
        page.reload()
        recover_copy(page, "둘째 개인 페이지의 실패한 초안")
        page.locator('#rail [data-id="note-1"]').click()
        recover_copy(page, "첫 개인 페이지의 실패한 초안")
        print("PASS two quota failures recovered independently across page switch + reload")


def memory_only(browser: Browser) -> None:
    with browser.new_context(viewport=VIEW) as context:
        page = note(context)
        page.evaluate("""() => {
          const write = Storage.prototype.setItem;
          window.blockStorage = true;
          Storage.prototype.setItem = function(key, value) {
            if(window.blockStorage)throw new DOMException('synthetic quota', 'QuotaExceededError');
            return write.call(this, key, value);
          };
        }""")
        replace(page, "열린 편집기에서 보존된 합성 초안")
        page.locator('#rail [data-id="note-root"]').click()
        expect(page.locator(EDIT)).to_have_text("열린 편집기에서 보존된 합성 초안")
        expect(page.locator("#save-status")).to_contain_text("저장 공간 부족")
        assert page.evaluate("""() => !dispatchEvent(new Event('beforeunload',{cancelable:true}))""")
        page.evaluate("window.blockStorage = false")
        recover_copy(page, "열린 편집기에서 보존된 합성 초안")
        print("PASS double quota: navigation retained live DOM, beforeunload guard, recovery after space returned")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", default="msedge")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=args.channel)
        for scenario in (reload_position, stale_writer, quota, multiple_recoveries, memory_only):
            scenario(browser)
        browser.close()
