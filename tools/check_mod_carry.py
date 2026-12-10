"""합성 개인 일지 두 세션의 이월·메모 병합과 재접속 후 복구."""
from datetime import date, timedelta
import json
from pathlib import Path

from playwright.sync_api import Error, expect, sync_playwright

from check_products import open_macro


STORAGE = Path(__file__).resolve().parents[1] / "src/mi-platform-v4/mi-platform-v4-storage.xml"


def check_preview(browser):
    preview = STORAGE.parents[2] / "preview/mi-platform-v4-mockup.html"
    page = browser.new_page()
    page.goto(preview.as_uri() + "#/notes")
    first = page.locator(".jr .jt").first
    first.press("End")
    page.keyboard.insert_text(" 합성 편집 초안")
    page.keyboard.press("Alt+Shift+p")
    field = page.locator("dialog[open] input")
    field.fill("취소 메모")
    field.press("Escape")
    expect(first).to_be_focused()
    page.keyboard.press("Alt+Shift+p")
    field.fill("독립 미리보기")
    field.press("Enter")
    page.reload()
    content = page.locator(".jr")
    expect(content).to_contain_text("합성 편집 초안")
    expect(content).to_contain_text(" · 독립 미리보기")
    expect(content).not_to_contain_text("취소 메모")
    page.close()


def check(browser):
    now = date.today()

    def day(offset):
        value = now + timedelta(days=offset)
        return f"{value.month}/{value.day}"

    initial = {
        day(0): [{"t": "기존 줄", "m": "todo"}],
        day(-1): [{"t": "합성 측정", "m": "star"}, {"t": "교정 → T-0512", "m": "urg"},
                  {"t": "마친 줄", "m": "done"}, {"t": "기존 줄", "m": "urg"}],
        day(-2): [{"t": "합성 측정", "m": "todo"}],
        day(-14): [{"t": "제외할 줄", "m": "todo"}],
        day(-15): [{"t": "오래된 줄", "m": "todo"}],
        "note-private": [{"t": "이름 있는 노트", "m": "todo"}],
    }
    task = {"id": "T-0512", "day": day(-1), "who": "나", "t": "교정", "done": False}
    key = "mi.jr.demo"
    props = {key: {"value": {"d": {"jr": json.dumps(initial), "todos": json.dumps([task])}},
                   "version": {"number": 1}}}

    def device(account="demo"):
        p, _, errors, _ = open_macro(browser, STORAGE, props, account=account)
        p.wait_for_function("MI_STORE.journalVersion() !== undefined && !MI_STORE.s.reloading")
        return p, errors

    def select(p, action):
        p.locator(f'[data-jcapture="{action}"]').click()
        return p.locator("dialog[open]")

    a, errors_a = device()
    b, errors_b = device()
    for p in (a, b):
        dialog = select(p, "carry")
        expect(dialog.get_by_role("checkbox")).to_have_count(3)
        dialog.get_by_label("제외할 줄", exact=False).uncheck()
        dialog.locator("[type=submit]").click()
        expect(p.locator(".jr")).to_contain_text("교정 → T-0512")

    def memo(p, value):
        p.locator("#mi").press("Alt+Shift+p")
        dialog = p.locator("dialog[open]")
        field = dialog.get_by_role("textbox")
        field.fill(value)
        field.dispatch_event("compositionstart")
        field.press("Enter")
        expect(dialog).to_be_visible()
        field.dispatch_event("compositionend")
        field.press("Enter")
        expect(dialog).to_have_count(0)

    a.locator('.nav [data-a="go:overview"]').click()
    memo(a, "첫 기기 메모")
    assert a.url.endswith("/overview")
    memo(b, "둘째 기기 메모")
    assert a.evaluate("MI_STORE.push()") and b.evaluate("MI_STORE.push()")
    published = props[key]["value"]["d"]
    lines = json.loads(published["jr"])
    texts = [line["t"] for line in lines[day(0)]]
    assert texts.count("합성 측정") == texts.count("교정 → T-0512") == 1
    assert sum(t.endswith("첫 기기 메모") for t in texts) == sum(t.endswith("둘째 기기 메모") for t in texts) == 1
    assert json.loads(published["todos"])[0]["day"] == day(0)
    b.reload()
    b.wait_for_function("MI_STORE.journalVersion() !== undefined && !MI_STORE.s.reloading")
    retry = select(b, "carry")
    expect(retry.get_by_role("checkbox")).to_have_count(1)
    retry.get_by_text("닫기", exact=True).click()
    undo = select(b, "undo")
    expect(undo.get_by_role("checkbox")).to_have_count(2)
    undo.locator("[type=submit]").click()
    assert b.evaluate("MI_STORE.push()")
    saved = props[key]["value"]["d"]
    restored = json.loads(saved["jr"])
    assert [l["t"] for l in restored[day(-1)]] == [l["t"] for l in initial[day(-1)]]
    assert len(restored[day(0)]) == 3 and json.loads(saved["todos"]) == [task]
    other, errors_other = device("demo-b")
    memo(other, "별도 계정")
    assert other.evaluate("MI_STORE.push()")
    assert "별도 계정" in props["mi.jr.demo-b"]["value"]["d"]["jr"]
    assert "별도 계정" not in props[key]["value"]["d"]["jr"]
    assert not errors_a + errors_b + errors_other
    for p in (a, b, other):
        p.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = pw.chromium.launch()
        check_preview(browser)
        check(browser)
        browser.close()
    print("journal capture OK")
