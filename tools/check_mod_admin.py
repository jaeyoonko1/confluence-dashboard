"""등록되지 않은 두 합성 유형으로 관리 화면의 항목 단위 왕복을 검사한다."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import Error, expect, sync_playwright
from check import ROOT, OUTPUTS
from check_products import open_macro


def check(browser):
    props = {}
    page, _, errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props)
    page.wait_for_function("MI_STORE.s.mode==='online'")
    page.evaluate("""async()=>{
      for(const type of ['sample-alpha','sample-beta']){
        const repo=MI_ENTITY.open(type,type,MI_STORE);
        const value={id:'A',title:type+' 합성 항목',memo:'값'.repeat(5000)};
        await repo.migrate({n:0,head:null,items:new Map([['A',JSON.stringify(value)]])});
      }
    }""")

    def route(req):
        path = urlsplit(req.request.url).path
        if path.endswith("/101/property") and req.request.method == "GET":
            req.fulfill(json={"results": [{"key": k, **v} for k, v in props.items()]})
        elif path.endswith(("/101/label", "/101/child/comment")):
            req.fulfill(json={"results": []})
        else:
            req.fallback()

    page.route("**/rest/api/**", route)
    page.on("dialog", lambda d: d.accept())
    page.locator('.side-ft [data-a="go:mod-data-admin"]').click()
    table = page.locator("[data-admin]")
    alpha = table.get_by_role("button", name="sample-alpha · A", exact=True)
    beta = table.get_by_role("button", name="sample-beta · A", exact=True)
    expect(beta).to_be_visible()
    table.locator("input").fill("sample-alpha 합성")
    table.get_by_role("button", name="검색", exact=True).click()
    expect(beta).to_have_count(0)
    expect(alpha).to_be_visible()
    link = table.get_by_role("link", name="페이지 열기")
    link_url = link.get_attribute("href")
    page_id = link_url.split("pageId=")[1]
    assert page_id.isdecimal()
    with TemporaryDirectory() as temp:
        with page.expect_download() as download:
            table.get_by_role("button", name="전체 내보내기").click()
        path = Path(temp) / "backup.json"
        download.value.save_as(path)
        records = json.loads(path.read_text("utf8"))["items"]
        items = [r for r in records if r["kind"] == "entity"]
        assert {r["type"] for r in items} == {"sample-alpha", "sample-beta"}
        assert len(items) == 2 and all(r["value"]["memo"] == "값"*5000 for r in items)
        assert not any(r["key"].startswith(("mi.entity.", "mi.module.sample-", "mi.part.")) for r in records)
        alpha.click()
        field = page.locator("[data-field=value]")
        value = json.loads(field.input_value())
        field.fill(json.dumps({**value, "id": "B"}))
        page.locator("[data-review]").click()
        expect(page.locator("[data-save]")).to_be_disabled()
        field.fill(json.dumps({**value, "memo": "수정"}))
        page.locator("[data-review]").click()
        with page.expect_navigation():
            page.locator("[data-save]").click()
        alpha.click()
        assert json.loads(field.input_value())["memo"] == "수정"
        with page.expect_navigation():
            page.locator("[data-delete]").click()
        deleted = table.locator("tr").filter(has_text="삭제됨 · sample-alpha")
        expect(deleted.get_by_role("link")).to_have_attribute("href", link_url)
        with page.expect_navigation():
            deleted.get_by_role("button", name="직전 값 복원").click()
        alpha.click()
        assert json.loads(field.input_value())["memo"] == "수정"
        page.locator('[data-a="closemodal"]:visible').last.click()
        table.get_by_role("button", name="가져오기", exact=True).click()
        page.locator('input[type="file"]:visible').set_input_files(path)
        page.locator('input[type="checkbox"]:visible:enabled').check()
        with page.expect_navigation():
            page.locator("[data-restore]").click()
        alpha.click()
        assert json.loads(field.input_value()) == value
        expect(alpha.locator("xpath=ancestor::tr").get_by_role("link")).to_have_attribute("href", link_url)
        field.fill(json.dumps({**value, "memo": "보존할 초안"}))
        page.locator("[data-review]").click()
        page.evaluate("""async()=>{
          const repo=MI_ENTITY.open('sample-alpha','sample-alpha',MI_STORE);
          const view=await repo.snapshot(await repo.settled());
          const other=JSON.parse(view.items.get('A'));other.memo='동시 수정';
          await repo.save(view.epoch,view.items,new Map([['A',JSON.stringify(other)]]),view.versions);
        }""")
        page.locator("[data-save]").click()
        expect(page.locator("[data-admin-error]")).to_contain_text("충돌")
        assert json.loads(field.input_value())["memo"] == "보존할 초안"
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="chrome")
        except Error:
            browser = playwright.chromium.launch()
        check(browser)
        browser.close()
    print("OK")
