"""Exercise the shipped, inline editor in a fresh Edge profile with synthetic records."""
from __future__ import annotations

import argparse
import base64
import json
import tempfile
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parent
FENCE = chr(96) * 3
JIRA = "https://jira.example.test/browse/DEMO-123"
PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO6Xy3sAAAAASUVORK5CYII="


def fence(kind: str, source: str) -> str:
    return "\n".join((FENCE + kind, source, FENCE))


def fixture() -> tuple[str, str]:
    table = {"version": 2, "id": "sample", "columns": ["a", "b"], "rows": [
        {"id": "r1", "cells": [{"displayText": "합성", "value": None},
                              {"displayText": "", "value": None, "formula": {"source": "=2+2", "references": []}}]},
    ]}
    chart = {"version": 1, "id": "summary", "kind": "bar", "source": {
        "tableId": "sample", "rowIds": ["r1"], "xColumnId": "a", "yColumnIds": ["b"], "xAxis": "category",
    }}
    conditional = {"version": 1, "tableId": "sample", "rules": [{
        "id": "high", "rowIds": ["r1"], "columnIds": ["b"], "enabled": True, "stopIfTrue": False,
        "condition": {"kind": "number", "operator": "gte", "operands": [3]},
        "style": {"background-color": "#c7f1e0"},
    }]}
    preserved = "\n\n".join([
        "- [x] 합성 관찰", "<mark>표시</mark>", "| 기준 | 값 |\n| --- | --- |\n| A | 4 |",
        fence("mi-excel-table", json.dumps(table, ensure_ascii=False)),
        fence("mi-excel-chart", json.dumps(chart)),
        fence("mi-excel-conditional", json.dumps(conditional)),
        fence("foreign-fixture", "private-opaque-metadata"),
        "<!-- column -->", "다른 단",
    ])
    return "# 합성 기록\n\n편집 시작\n\n" + preserved, preserved


def mount(page: Page, body: str) -> None:
    page.evaluate("""body => {
      window.ctl?.destroy();
      window.saved = body;
      window.errors = [];
      window.ctl = GPTEditor.mount(document.querySelector('main'), {
        body, onChange(body) {
          if (window.failSave) throw new Error('synthetic quota');
          window.saved = body; localStorage.setItem('synthetic-editor-draft', body);
        }, onError: error => window.errors.push(error.message)
      });
    }""", body)


def test(page: Page, url: str) -> None:
    errors: list[str] = []
    network: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: network.append(request.url) if request.url.startswith(("http:", "https:")) else None)
    page.goto(url)
    body, protected = fixture()
    mount(page, body)
    assert page.evaluate("ctl.flush()") == body
    first = page.locator(".note-editor").first
    assert page.locator(".note-editor").count() == 2
    assert first.locator('[data-excel-visible] td[data-excel-column="b"]').inner_text().strip() == "4"
    assert first.locator('[data-excel-conditional-fill]').count() == 1
    assert first.locator('[data-note-chart-id="summary"] canvas').count() == 1
    first.get_by_text("편집 시작", exact=True).click()
    page.keyboard.press("End")
    page.keyboard.insert_text(" 완료")
    assert page.evaluate("window.saved") == body.replace("편집 시작", "편집 시작 완료")
    page.reload()
    restored = page.evaluate("localStorage.getItem('synthetic-editor-draft')")
    mount(page, restored)
    assert protected in page.evaluate("ctl.flush()")
    assert "private-opaque-metadata" not in page.evaluate("GPTEditor.publishText(ctl.flush())")
    assert "A\t4" in page.evaluate("GPTEditor.publishText(ctl.flush())")

    # Exercise actual selection, native bold/undo and composition lifecycle.
    mount(page, "검증")
    first.click()
    page.keyboard.press("Control+a")
    page.keyboard.press("Control+b")
    assert "**검증**" in page.evaluate("ctl.flush()")
    page.keyboard.press("Control+z")
    assert page.evaluate("ctl.flush()") == "검증"
    page.keyboard.press("End")
    first.dispatch_event("compositionstart")
    page.keyboard.insert_text(" 한글")
    first.dispatch_event("compositionend", {"data": "한글"})
    assert "한글" in page.evaluate("saved")

    # A UI mutation that does not originate from typing must persist as well.
    page.keyboard.press("Alt+Shift+ArrowRight")
    assert page.locator(".note-editor").count() == 2
    layout = page.evaluate("ctl.flush()")
    mount(page, layout)
    assert page.locator(".note-editor").count() == 2
    assert page.evaluate("ctl.flush()") == layout

    mount(page, "")
    first.click()
    first.evaluate("""(el, url) => {
      const data = new DataTransfer(); data.setData('text/plain', url);
      el.dispatchEvent(new ClipboardEvent('paste', {bubbles:true, cancelable:true, clipboardData:data}));
    }""", JIRA)
    assert first.locator("a").get_attribute("href") == JIRA
    assert first.locator("a").inner_text() == "DEMO-123"
    assert page.evaluate("GPTEditor.jiraLinks(ctl.flush())") == [{"key": "DEMO-123", "url": JIRA}]
    assert page.evaluate("GPTEditor.publishText(ctl.flush())") == ""
    page.evaluate("window.open = (...args) => window.testOpen = args")
    first.locator("a").click()
    assert page.evaluate("testOpen") == [JIRA, "_blank", "noopener,noreferrer"]
    assert page.evaluate("""GPTEditor.jiraLinks('[bad](javascript:alert(1))').length""") == 0
    before = page.evaluate("ctl.flush()")
    for unsafe in [
        JIRA + "?token=SYNTHETIC-ONLY", JIRA + "#sample",
        "https://fixture-user@jira.example.test/browse/DEMO-123",
    ]:
        first.evaluate("""(el, url) => {
          const data = new DataTransfer(); data.setData('text/plain', url);
          el.dispatchEvent(new ClipboardEvent('paste', {bubbles:true,cancelable:true,clipboardData:data}));
        }""", unsafe)
        assert page.evaluate("ctl.flush()") == before
        fixture_link = "[private-label](" + unsafe + ")"
        assert page.evaluate("body => GPTEditor.jiraLinks(body)", fixture_link) == []
        assert page.evaluate("body => GPTEditor.publishText(body)", fixture_link) == ""
        assert page.evaluate("url => GPTEditor.publishText(url)", unsafe) == ""
        page.evaluate("url => { window.testOpen = null; GPTEditor.openExternalLink(url); }", unsafe)
        assert page.evaluate("testOpen") is None
    table_link = "| 공개 | 링크 |\n| --- | --- |\n| 관찰 | [private-label](" + JIRA + ") |"
    assert "private-label" not in page.evaluate("body => GPTEditor.publishText(body)", table_link)

    mount(page, "기존")
    page.evaluate("window.failSave = true")
    first.click()
    page.keyboard.press("End")
    page.keyboard.insert_text(" 초안")
    assert page.evaluate("errors") and page.evaluate("saved") == "기존"
    page.evaluate("window.failSave = false")
    assert page.evaluate("ctl.flush()") == "기존 초안"

    # Use the upstream attachment picker; repeat mount must preserve the file bytes.
    page.locator('.note-tools-drawer > summary').click()
    first.click()
    with page.expect_file_chooser() as chooser:
        page.get_by_role("button", name="이미지 삽입").click()
    chooser.value.set_files({
        "name": "fixture.png", "mimeType": "image/png", "buffer": base64.b64decode(PNG),
    })
    image = first.locator("img[data-file]")
    image.wait_for()
    assert image.get_attribute("src") == "data:image/png;base64," + PNG
    with_image = page.evaluate("ctl.flush()")
    mount(page, with_image)
    assert page.evaluate("ctl.flush()") == with_image
    assert first.locator("img[data-file]").get_attribute("src") == "data:image/png;base64," + PNG
    assert PNG not in page.evaluate("GPTEditor.publishText(ctl.flush())")
    assert not errors, errors
    assert not network, network


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", default="msedge")
    args = parser.parse_args()
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    style = "\n".join((ROOT / name).read_text(encoding="utf-8") for name in manifest["styles"])
    domain = ROOT.parent / "domain"
    domain_manifest = json.loads((domain / "manifest.json").read_text(encoding="utf-8"))
    scripts = [domain / name for name in domain_manifest["scripts"]] + [ROOT / name for name in manifest["scripts"]]
    script = "\n".join(path.read_text(encoding="utf-8") for path in scripts)
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as playwright:
        entry = Path(temp) / "fixture.html"
        entry.write_text(f'<meta charset="utf-8"><style>{style}</style><main></main><script>{script}</script>', encoding="utf-8")
        browser = playwright.chromium.launch(channel=args.channel)
        test(browser.new_page(viewport={"width": 1100, "height": 850}), entry.as_uri())
        print(f"PASS {browser.version}: document + columns, formatting/undo, IME events, immediate reload,"
              " safe publish projection, Jira paste/open, failed save/retry, attachment bytes, zero HTTP requests")
        browser.close()


if __name__ == "__main__":
    main()
