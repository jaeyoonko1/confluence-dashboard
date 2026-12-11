"""템플릿과 질문의 저장, 메뉴 진입 경로를 실제 매크로와 미리보기에서 검사한다."""
import re
from pathlib import Path

from playwright.sync_api import Error, expect, sync_playwright
from check_mod_entity import fixture_for
from check_mod_perf import fixture
from check_products import open_macro

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = (ROOT / "preview/mi-platform-v4-mockup.html").as_uri()
STORAGE = ROOT / "src/mi-platform-v4/mi-platform-v4-storage.xml"


def check_question(page):
    page.locator('[data-a="go:requests"]').first.click()
    page.locator('[data-a="ask"]').last.click()
    page.locator('[data-a="askt:질문"]').click()
    page.get_by_label("받는 선배").fill("합성 선배")
    page.locator("#mi-ask-desc").fill("표준 시편은 언제 확인하나요?")
    page.locator('[data-a="askstep:3"]').click()
    page.locator('[data-a="asksend"]').click()
    row = page.locator(".rw").filter(has_text="표준 시편은 언제")
    expect(row).to_contain_text("합성 선배")
    row.click(button="right")
    labels = page.get_by_role("menuitem").all_text_contents()
    page.keyboard.press("Escape")
    row.locator(".mi-more").click()
    assert page.get_by_role("menuitem").all_text_contents() == labels
    page.get_by_role("menuitem", name="상세 열기").click()
    expect(page.get_by_role("button", name="용어/FAQ로 남기기")).to_have_count(0)
    area = page.get_by_label("질문 답변")
    area.fill("합성 답변")
    page.get_by_label("회신 틀 넣기").click()
    expect(area).to_have_value(re.compile("합성 답변[\\s\\S]*확인한 사실"))
    page.get_by_role("button", name="답변 저장").click()
    keep = page.get_by_role("button", name="용어/FAQ로 남기기")
    for kind in ("faq", "term"):
        page.get_by_label("남길 유형").select_option(kind)
        keep.click()
        expect(keep).to_be_enabled()
        keep.click()
        expect(keep).to_be_enabled()


def check_journal_templates(page):
    page.locator('[data-a="go:notes"]').first.click()
    for key, text in [("day", "결정 사항"), ("lot", "대상 Lot와 스텝")]:
        page.locator('[data-writing-template="'+key+'"]').first.click()
        expect(page.locator(".jr").first).to_contain_text(text)
    row = page.locator(".jr .jl").first
    row.locator(".mi-more").click()
    expect(page.get_by_role("menuitem", name="굵게")).to_contain_text("Ctrl+B")
    page.keyboard.press("Escape")


def check_editors(page):
    for route, action, selector, key, expected in [
        ("mod-cases", "mod:cases:new", '[name=symptom]', "case", "관찰한 현상"),
        ("mod-evals", "mod:evals:new", '[data-eval-field=conclusion]', "evaluation", "판정 근거"),
        ("mod-drafts", "mod:drafts:reply", '[name=mail]', "reply", "문의 요약"),
    ]:
        page.goto(PREVIEW + "#/" + route)
        page.locator('[data-a="'+action+'"]').click()
        area = page.locator(selector)
        area.fill("기존 입력")
        page.locator('[data-writing-template="'+key+'"]').click()
        expect(area).to_have_value(re.compile("기존 입력[\\s\\S]*"+expected))
        page.reload()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = pw.chromium.launch()
        for query in ("", "?plain=1"):
            page = browser.new_page()
            page.goto(PREVIEW + query)
            check_journal_templates(page)
            check_question(page)
            page.close()
        page = browser.new_page()
        check_editors(page)
        page.close()
        props = fixture(1, 2)
        server = fixture_for(browser, props)
        page, _, errors, _ = open_macro(browser, STORAGE, props)
        assert not any("mi.module."+k in props for k in ("tpl", "term", "faq"))
        page.locator('[data-a="go:product/P0"]').first.click()
        step = page.locator('tr[data-step]').first
        step.locator('td').first.hover()
        more = page.get_by_role("button", name="상황별 메뉴", exact=True).filter(visible=True)
        more.click()
        actions = page.get_by_role("menuitem").all_text_contents()
        page.keyboard.press("Escape")
        step.dispatch_event("contextmenu")
        assert actions == page.get_by_role("menuitem").all_text_contents()
        page.keyboard.press("Escape")
        check_question(page)
        for kind in ("tpl", "term", "faq"):
            assert props["mi.module."+kind]["value"]["entity"]
        for key, expected_id in (("mi.faq", "answer-R-2500"), ("mi.term", "표준 시편은 언제 확인하나요?")):
            heads = [bag[key]["value"] for bag in server.properties.values() if key in bag]
            assert [h["id"] for h in heads if h.get("current")] == [expected_id]
        assert not errors, errors
        page.close()
        browser.close()
    print("OK")
