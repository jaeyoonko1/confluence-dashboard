"""Exercise both public synthetic scenarios in the actual, offline standalone artifact."""
from __future__ import annotations

import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def scenario(page, captures: bool = False):
    page.set_default_timeout(4500)
    errors, external = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda req: external.append(req.url) if req.url.startswith(("http:", "https:")) else None)
    page.goto((ROOT / "preview/index.html").as_uri())
    action = lambda key: page.locator(f'button[data-a="{key}"]:visible').first
    def click(key): action(key).click()
    def find(text):
        page.keyboard.press("Control+k")
        page.locator("#query").fill(text)
        page.locator("#query").press("Enter")
    def record_jira():
        click("jira")
        page.locator("#entry").fill("javascript:void(0)")
        click("save-entry")
        expect(page.locator("#dialog-error")).not_to_be_empty()
        page.locator("#entry").fill("https://jira.example.test/browse/DEMO-123")
        click("save-entry")
        expect(page.get_by_role("link", name="DEMO-123")).to_have_attribute("target", "_blank")
    expect(page.get_by_role("heading", name="운영 콘솔")).to_be_visible()
    expect(page.locator(".graphnode")).to_have_count(5)
    for width in [1280, 1920, 620, 1440]:
        page.set_viewport_size({"width": width, "height": 900})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.emulate_media(reduced_motion="reduce")
    click("theme")
    expect(page.locator("html")).to_have_attribute("data-theme", "light")
    click("theme")
    if captures: page.screenshot(path=str(ROOT / "docs/operations.png"))
    for uid in ["prod-1", "prod-2", "prog-1"]:
        page.locator(f'.graphnode[data-id="{uid}"]').click()
        expect(page.locator('aside.stack .item[data-id="inc-1"]')).to_have_count(1)
    find("I-0409")
    expect(page.locator("aside.stack")).to_contain_text("C-0052")
    click("contain")
    expect(page.locator("aside.stack")).to_contain_text("검증 중")
    record_jira()
    page.locator('.tabs [data-id="eval"]').click()
    expect(page.locator(".matrix tbody tr")).to_have_count(6)
    expect(page.locator(".matrix .cellset i")).to_have_count(60)
    click("analysis")
    expect(page.locator("#dialog")).to_contain_text("기록과 일치")
    click("close")
    click("decision")
    page.locator("#entry").fill("대체 설비 한정 운용")
    page.locator("#condition").fill("누락 2회 재검증 후 확대")
    click("save-entry")
    expect(page.locator("#work")).to_contain_text("누락 2회 재검증 후 확대")
    page.locator('.tabs [data-id="eval"]').click()
    click("revise")
    page.locator("#entry").fill("추가 취득 재검토")
    click("save-entry")
    page.locator('.tabs [data-id="decisions"]').click()
    expect(page.locator("#work")).to_contain_text("추가 취득 재검토")
    click("notes")
    expect(page.locator(".note-editor").first).to_be_visible()
    if captures: page.screenshot(path=str(ROOT / "docs/notes.png"))
    click("new")
    page.locator("#field-title").fill("교대 검증 일지")
    click("save-page")
    edit=page.locator(".note-editor").first
    edit.click()
    page.keyboard.insert_text("개인 관찰 전용")
    page.reload()
    expect(page.locator(".note-editor").first).to_contain_text("개인 관찰 전용")
    for ref in ["I-0409", "EV-024", "EVD-008", "대체 설비 한정 운용"]:
        click("bind")
        page.locator("#query").fill(ref)
        page.locator("#query").press("Enter")
    record_jira()
    click("rename")
    page.locator("#field-title").fill("재측정 일지")
    click("save-page")
    click("move")
    page.locator("#parent-page").select_option("note-root")
    click("save-page")
    click("split")
    expect(page.locator(".matrix tbody tr")).to_have_count(6)
    page.locator("#splitter").fill("60")
    page.reload()
    expect(page.locator("#splitter")).to_have_value("60")
    click("split")
    find("I-0409")
    page.locator('aside.stack .item').filter(has_text="재측정 일지").click()
    expect(page.locator(".note-editor").first).to_contain_text("개인 관찰 전용")
    click("publish")
    page.locator("#excerpt").fill("공개 재측정 요약")
    page.locator('input[name="evidence"]').check()
    click("close")
    click("publish")
    expect(page.locator("#excerpt")).to_have_value("공개 재측정 요약")
    click("preview-send")
    expect(page.locator("#dialog")).not_to_contain_text("개인 관찰 전용")
    expect(page.locator("#dialog")).not_to_contain_text("DEMO-123")
    click("confirm-send")
    page.locator('#dialog [data-a="published"]').click()
    expect(page.locator("#dialog")).to_contain_text("검토 대기")
    page.locator("#review-scope").fill("합성 주 검사기")
    click("approve")
    expect(page.locator("#dialog")).not_to_be_visible()
    click("team")
    click("read-team")
    expect(page.locator("#dialog")).to_contain_text("승인")
    expect(page.locator("#dialog")).to_contain_text("합성 주 검사기")
    expect(page.locator("#dialog")).not_to_contain_text("개인 관찰 전용")
    click("close")
    assert not errors, errors
    assert not external, external


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--capture", action="store_true", help="Refresh the two synthetic UI illustrations.")
    parser.add_argument("--channel", default="msedge")
    args = parser.parse_args()
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=args.channel)
        scenario(browser.new_page(viewport={"width":1440, "height":900}), args.capture)
        print("PASS: offline workflows, hosting boundary, decisions, notes, Jira and explicit team review")
        browser.close()
