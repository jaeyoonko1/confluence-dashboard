"""합성 페이지의 실제 관리 화면에서 버전·백업·파일 복원을 검사한다."""
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import Error, expect, sync_playwright
from check import ROOT, OUTPUTS
from check_products import open_macro


def check(browser):
    key = "mi.example"
    props = {key: {"value": {"메모": "이전"}, "version": {"number": 1}}}
    probe = """window.adminCalls=[];const original=window.fetch;
    window.fetch=(url,...rest)=>{adminCalls.push(String(url));return original(url,...rest)}"""
    page, _, errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props, init_script=probe)
    page.wait_for_function("adminCalls.some(p=>p.includes('/property/mi.jr.'))")
    assert not page.evaluate("adminCalls.some(p=>/\\/property\\?|\\/label\\?|\\/child\\/comment\\?/.test(p))")
    fail_backup = False

    def route(request):
        path = urlsplit(request.request.url).path
        if path.endswith("/property") and request.request.method == "GET":
            return request.fulfill(json={"results": [{"key": k, **v} for k, v in props.items()]})
        if path.endswith(("/label", "/child/comment")):
            return request.fulfill(json={"results": []})
        if path.endswith("/property") and fail_backup and request.request.method == "POST":
            if request.request.post_data_json["key"].startswith("mi.admin.backups"):
                return request.fulfill(status=403, json={"message": "합성 백업 거부"})
        request.fallback()

    page.route("**/rest/api/**", route)
    page.on("dialog", lambda dialog: dialog.accept())
    page.locator('.side-ft [data-a="go:mod-data-admin"]').click()
    row = page.locator("[data-admin]").get_by_role("button", name=key, exact=True)
    row.click()
    field = page.locator("[data-field=value]:visible")
    review = page.locator("[data-review]")
    save = page.locator("[data-save]")
    alert = page.locator("[data-admin-error]")
    field.fill("{")
    review.click()
    expect(alert).not_to_be_empty()
    expect(save).to_be_disabled()
    field.fill("[]")
    review.click()
    expect(alert).to_contain_text("자료형")
    field.fill('{"메모":"변경"}')
    review.click()
    expect(page.locator("[data-diff]")).to_contain_text("이전")
    props[key]["version"]["number"] += 1
    save.click()
    expect(alert).to_contain_text("충돌")
    assert props[key]["value"] == {"메모": "이전"}
    page.locator('[data-a="closemodal"]:visible').last.click()
    page.get_by_role("button", name="새로고침", exact=True).click()
    row.click()
    field.fill('{"메모":"변경"}')
    review.click()
    fail_backup = True
    save.click()
    expect(alert).to_contain_text("403")
    assert props[key]["value"] == {"메모": "이전"}
    fail_backup = False
    with page.expect_navigation():
        save.click()
    expect(row).to_be_visible()
    assert props[key]["value"] == {"메모": "변경"}
    with TemporaryDirectory() as temp:
        with page.expect_download() as download:
            page.get_by_role("button", name="전체 내보내기").click()
        path = Path(temp) / "sample.json"
        download.value.save_as(path)
        data = json.loads(path.read_text("utf-8"))
        assert any(r["value"] == {"메모": "변경"} for r in data["items"])
        page.get_by_role("button", name="백업 기록").click()
        page.locator('[data-a="mod:data-admin:undo:0"]').click()
        page.locator('input[type="checkbox"]:visible').check()
        with page.expect_navigation():
            page.locator("[data-restore]").click()
        expect(row).to_be_visible()
        assert props[key]["value"] == {"메모": "이전"}
        page.get_by_role("button", name="가져오기", exact=True).click()
        page.locator('input[type="file"]:visible').set_input_files(path)
        page.locator('input[type="checkbox"]:visible:enabled').check()
        with page.expect_navigation():
            page.locator("[data-restore]").click()
        expect(row).to_be_visible()
        assert props[key]["value"] == {"메모": "변경"}
    # 이미 존재하는 모듈 색인을 화면 하나로 열고 다중 바이트 경계까지 왕복한다.
    module = "mi.module.sample"
    part = module + ".seed.0"
    before = [{"id": "A", "text": "합성"}]
    props[module] = {"value": {"tag": "seed", "count": 1}, "version": {"number": 1}}
    props[part] = {"value": base64.b64encode(json.dumps(before).encode()).decode(),
                   "version": {"number": 1}}
    page.get_by_role("button", name="새로고침", exact=True).click()
    module_row = page.locator("[data-admin]").get_by_role("button", name=module, exact=True)
    module_row.click()
    assert json.loads(field.input_value()) == before
    after = [{"id": "A", "text": "합성값" * 9500}]
    field.fill(json.dumps(after, ensure_ascii=False))
    review.click()
    with page.expect_navigation():
        save.click()
    head = props[module]["value"]
    assert head["count"] > 1 and part not in props
    chunks = [props[f"{module}.{head['tag']}.{i}"]["value"] for i in range(head["count"])]
    assert all(len(chunk) + 2 <= 32768 for chunk in chunks)
    assert json.loads(b"".join(map(base64.b64decode, chunks))) == after
    module_row.click()
    assert json.loads(field.input_value()) == after
    page.locator("[data-delete]").click()
    expect(module_row).to_have_count(0)
    assert module not in props
    assert not errors, errors
    page.close()


def check_preview(browser):
    page = browser.new_page()
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto((ROOT / OUTPUTS[1]).as_uri() + "#/mod-data-admin")
    table = page.locator("[data-admin]")
    copy = table.get_by_role("button", name="합성 월간 일지 사본")
    copy.click()
    expect(page.get_by_role("heading", name="원본을 고치세요")).to_be_visible()
    page.get_by_role("button", name="원본 열기").click()
    expect(page.get_by_role("heading", name="mi.jr.demo")).to_be_visible()
    page.locator('[data-a="closemodal"]:visible').last.click()
    for title in ("합성 검사 요청", "합성 의견"):
        table.get_by_role("button", name=title).click()
        page.locator("[data-field=title]").fill(title + " 변경")
        page.locator("[data-field=body]").fill("<p>수정한 합성 본문</p>")
        page.locator("[data-review]").click()
        with page.expect_navigation():
            page.locator("[data-save]").click()
        expect(table.get_by_role("button", name=title + " 변경")).to_be_visible()
    table.get_by_role("button", name="mi-demo").click()
    page.locator("[data-field=value]").fill("mi-test")
    page.locator("[data-review]").click()
    with page.expect_navigation():
        page.locator("[data-save]").click()
    expect(table.get_by_role("button", name="mi-test")).to_be_visible()
    table.locator("select").select_option("label")
    table.get_by_role("button", name="검색", exact=True).click()
    expect(table.locator("tbody tr")).to_have_count(1)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="chrome")
        except Error:
            browser = playwright.chromium.launch()
        check(browser)
        check_preview(browser)
        browser.close()
    print("OK")
