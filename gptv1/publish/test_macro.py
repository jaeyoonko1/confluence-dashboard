"""Exercise the generated Confluence macro in Chrome against an intercepted DC host.

Run after building GPTv1: python gptv1/publish/test_macro.py
"""
from __future__ import annotations

import argparse
import json
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import Route, expect, sync_playwright

HOST = "https://confluence.example.test"
VIEW = "/wiki/pages/viewpage.action?pageId=100"
REST = "/wiki/rest/api"
XML = Path(__file__).resolve().parents[1] / "preview" / "confluence-storage.xml"


class MockDC:
    def __init__(self, macro: str) -> None:
        self.macro = macro
        self.pages: dict[str, dict] = {}
        self.writes: list[dict] = []
        self.external: list[str] = []
        self.drop_next = False
        self.deny_read = False
        self.deny_write = False
        self.user = "synthetic-host-user"

    def route(self, route: Route) -> None:
        req = route.request
        url = urlsplit(req.url)
        path = url.path
        if f"{url.scheme}://{url.netloc}" != HOST:
            self.external.append(req.url)
            return route.abort()
        if path == "/wiki/pages/viewpage.action":
            content = (
                '<!doctype html><html lang="ko"><head><meta charset="utf-8">'
                '<meta name="ajs-context-path" content="/wiki"><meta name="ajs-page-id" content="100">'
                '<title>합성 Confluence 테스트 페이지</title></head><body><main>'
                + self.macro + '</main></body></html>'
            )
            return route.fulfill(content_type="text/html; charset=utf-8", body=content)
        if path == REST + "/user/current":
            return route.fulfill(json={"userKey": self.user, "displayName": "합성 검토자", "type": "known"})
        if path == REST + "/content/100":
            return route.fulfill(json={"id": "100", "title": "합성 GPTv1 부모", "type": "page", "space": {"key": "DEMO"}})
        if not path.startswith(REST + "/content"):
            return route.fulfill(status=404, json={})
        if req.method == "GET":
            if self.deny_read:
                return route.fulfill(status=403, json={})
            if path.endswith("/child/page"):
                return route.fulfill(json={"results": list(self.pages.values())})
            if path == REST + "/content":
                title = parse_qs(url.query)["title"][0]
                return route.fulfill(json={"results": [p for p in self.pages.values() if p["title"] == title]})
            data = self.pages.get(path.split("/")[-1])
            return route.fulfill(status=200 if data else 404, json=data or {})
        if self.deny_write:
            return route.fulfill(status=403, json={})
        payload = req.post_data_json
        if req.method == "POST":
            if any(p["title"] == payload["title"] for p in self.pages.values()):
                return route.fulfill(status=400, json={})
            assert payload["ancestors"] == [{"id": "100"}] and payload["space"]["key"] == "DEMO"
            key = str(101 + len(self.pages))
            result = dict(payload, id=key, version={"number": 1})
        else:
            assert req.method == "PUT"
            key = path.split("/")[-1]
            current = self.pages[key]
            if payload["version"]["number"] != current["version"]["number"] + 1:
                return route.fulfill(status=409, json={})
            result = {**current, **payload}
        self.pages[key] = result
        self.writes.append(payload)
        if self.drop_next:
            self.drop_next = False
            return route.abort("connectionreset")
        return route.fulfill(json=result)


def run(channel: str) -> None:
    macro = ET.parse(XML).getroot()[0].text
    assert macro and "<iframe" in macro
    host = MockDC(macro)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=channel, headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900}, locale="ko-KR")
        context.route("**/*", host.route)
        tab = context.new_page()
        errors: list[str] = []
        tab.on("pageerror", lambda exc: errors.append(str(exc)))
        tab.goto(HOST + VIEW)
        app = tab.frame_locator("iframe").first
        expect(app.locator("#rail button").first).to_be_visible()
        app.locator('[data-a="notes"]').first.click()
        app.locator('[data-a="publish"]').first.click()
        app.locator("#excerpt").fill("합성 공개 시연 문단")
        app.locator('[data-a="preview-send"]').click()
        host.deny_write = True
        app.locator('[data-a="confirm-send"]').click()
        expect(app.get_by_text("접근할 수 없음", exact=True)).to_be_visible()
        assert not host.writes
        host.deny_write = False
        tab.reload()
        expect(app.locator("#rail button").first).to_be_visible()
        app.locator('[data-a="notes"]').first.click()
        app.locator('[data-a="publish"]').first.click()
        expect(app.locator("#excerpt")).to_have_value("합성 공개 시연 문단")
        app.locator('[data-a="preview-send"]').click()
        app.locator('[data-a="confirm-send"]').click()
        expect(app.get_by_text("팀 게시 완료", exact=True)).to_be_visible()
        assert len(host.pages) == 1 and "합성 공개 시연 문단" in json.dumps(host.writes, ensure_ascii=False)
        print("PASS  배포 XML에서 노트 → 공개 문단 선택 → 게시 403 → 재실행 후 초안 복구 → 팀 게시")
        app.locator('#dialog [data-a="published"]').click()
        expect(app.get_by_text("검토 대기", exact=True)).to_be_visible()
        expect(app.locator("#reviewer")).to_have_value("합성 검토자")
        app.locator("#review-scope").fill("합성 검증 범위 A")
        app.locator('[data-a="approve"]').click()
        expect(app.locator("#dialog")).not_to_be_visible()
        app.locator('[data-a="team"]').first.click()
        app.locator('[data-a="read-team"]').first.click()
        expect(app.get_by_text("검토 승인 기록 있음", exact=True)).to_be_visible()
        assert host.pages["101"]["version"]["number"] == 2
        print("PASS  검토 대기 → 근거·범위 명시 승인 → 팀 목록에서 승인 버전 열기")

        def frame():
            return next(f for f in tab.frames if f.url == "about:srcdoc")

        tab.reload()
        expect(app.locator("#rail button").first).to_be_visible()
        frame().evaluate("""async () => {
          window.p = await GPTPublish.connect({embedded:true});
          window.fields = {noteId:"note-probe", title:"합성 증거", text:"선택한 조사 결과",
            evidence:["합성 평가 v2"], jira:["https://jira.example.test/browse/DEMO-123"],
            wholeDraft:"UNSELECTED_PRIVATE_MARKER"};
          window.preview = await p.prepare(fields);
        }""")
        assert frame().evaluate("(async()=> (await p.list()).length)()") == 1
        host.drop_next = True
        assert frame().evaluate("(async()=> (await p.publish(preview)).version)()") == 1
        assert frame().evaluate("(async()=> (await p.publish(preview)).version)()") == 1
        assert len(host.writes) == 3
        print("PASS  재실행 후 팀 문서 열기, POST 응답 유실과 같은 작업 재시도")
        frame().evaluate("""async () => {
          window.old = await p.prepare({...fields, text:"오래된 초안"});
          window.fresh = await p.prepare({...fields, text:"새 공동 편집"});
        }""")
        host.deny_write = True
        assert frame().evaluate("(async()=> {try {await p.publish(fresh)} catch(e){return e.status}})()") == 403
        host.deny_write = False
        host.drop_next = True
        assert frame().evaluate("(async()=> (await p.publish(fresh)).version)()") == 2
        assert frame().evaluate("(async()=> {try {await p.publish(old)} catch(e){return e.status}})()") == 409
        assert frame().evaluate("old.text") == "오래된 초안"
        print("PASS  403 후 초안 유지, 개정 PUT 응답 유실, 구 버전 게시 409")
        host.user = "synthetic-second-reviewer"
        receipt = frame().evaluate("""async () => {
          window.peer = await GPTPublish.connect({embedded:true});
          const row = (await peer.list()).find(x => x.noteId === "note-probe");
          const doc = await peer.readPage(row.pageId);
          return peer.review({noteId:doc.noteId,pageId:doc.pageId,version:doc.version,reviewer:"합성 검토자",
            scope:"시연 표본 A",evidence:["합성 평가 결과 r2"]});
        }""")
        assert receipt["approval"]["sourceVersion"] == 2 and receipt["version"] == 3
        assert receipt["approval"]["scope"] == "시연 표본 A"
        host.user = "synthetic-host-user"
        assert frame().evaluate("(async()=> (await p.read(fields.noteId)).approval.reviewer)()") == "합성 검토자"
        print("PASS  다른 권한 사용자 계정의 명시적 검토 승인과 작성자 재조회")
        host.deny_read = True
        assert frame().evaluate("(async()=> {try {await p.list()} catch(e){return e.status}})()") == 403
        assert frame().evaluate("(async()=> {try {await p.read(fields.noteId)} catch(e){return e.status}})()") == 403
        host.user = "synthetic-different-account"
        assert frame().evaluate("(async()=> {try {await p.read(fields.noteId)} catch(e){return e.status}})()") == 401
        assert "UNSELECTED_PRIVATE_MARKER" not in json.dumps(host.writes)
        assert not host.external and not errors, (host.external, errors)
        print("PASS  접근 회수 및 사용자 전환, 미선택 본문 전송 0건, 외부 요청 0건")
        print("Chromium", browser.version, "· synthetic intercepted Confluence host")
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel", default="msedge", help="Installed Chromium channel (e.g. msedge, chrome)")
    run(parser.parse_args().channel)
