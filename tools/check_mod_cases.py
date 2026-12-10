"""모의 Confluence에서 결함 사례 편집·첨부·병합·되돌리기를 검증한다."""
import base64
from email import policy
from email.parser import BytesParser
from urllib.parse import unquote

from playwright.sync_api import Error, expect, sync_playwright

from check import OUTPUTS, ROOT
from check_products import open_macro


def check(browser):
    props, images = {}, {}
    png = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNg"
        "YGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC")

    def upload(route):
        header = route.request.headers["content-type"]
        msg = BytesParser(policy=policy.default).parsebytes(
            f"Content-Type: {header}\r\n\r\n".encode() + route.request.post_data_buffer)
        part = next(p for p in msg.iter_parts() if p.get_filename())
        images[part.get_filename()] = part.get_payload(decode=True)
        route.fulfill(json={"results": [{"title": part.get_filename()}]})

    def user(account):
        page, _, errors, _ = open_macro(browser, ROOT / OUTPUTS[0], props, account)
        page.route("**/child/attachment", upload)
        page.route("**/download/attachments/**", lambda r: r.fulfill(
            content_type="image/png", body=images[unquote(r.request.url.split("/")[-1])]))
        page.locator('[data-a="go:mod-cases"]').first.click()
        expect(page.get_by_text("아직 등록된 사례가 없습니다.")).to_be_visible()
        return page, errors

    def btn(page, key):
        return page.locator(f'[data-a="mod:cases:{key}"]')

    def create(page, title, product, image=False):
        btn(page, "new").click()
        form = page.locator("[data-case-form]")
        for k, v in dict(title=title, product=product, step="합성 스텝", doi="D01",
                         method="TEM", analysis="합성 단면", cause="합성 원인", action="재검").items():
            form.locator(f'[name="{k}"]').fill(v)
        if image:
            form.locator('[type="file"]').set_input_files(
                {"name": "sample.png", "mimeType": "image/png", "buffer": png})
        page.locator("[data-case-save]").click()
        expect(page.locator(".on > [data-case-form]")).to_have_count(0)
        expect(page.get_by_role("button").filter(has_text=title)).to_be_visible()

    a, ae = user("alpha")
    b, be = user("beta")
    create(a, "합성 사례 A", "합성 제품 A", True)
    create(b, "합성 사례 B", "합성 제품 B")
    a.reload()
    btn(a, "view:table").click()
    cell = a.get_by_role("button", name="합성 사례 A", exact=True)
    cell.click()
    title = a.get_by_role("textbox", name="제목", exact=True)
    title.fill("합성 수정")
    title.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    expect(title).to_be_focused()
    title.press("Enter")
    expect(a.get_by_role("button", name="합성 수정", exact=True)).to_be_visible()
    a.reload()
    btn(a, "view:matrix").click()
    a.get_by_role("row").filter(has_text="합성 제품 A").get_by_role("button", name="1").click()
    card = a.locator('[data-a^="mod:cases:open:"]')
    expect(card).to_have_count(1)
    expect(card).to_contain_text("합성 수정")
    expect(card.locator("img")).to_have_js_property("naturalWidth", 1)
    card.click()
    expect(a.locator('[name="analysis"]')).to_have_value("합성 단면")
    a.get_by_role("button", name="sample.png 크게 보기").click()
    expect(a.locator("dialog img")).to_have_js_property("naturalWidth", 1)
    a.locator("dialog[open]").get_by_role("button", name="닫기").click()
    assert len(images) == 2 and png in images.values()
    btn(a, "delete").click()
    expect(card).to_have_count(0)
    btn(a, "undo").click()
    expect(card).to_have_count(1)
    b.reload()
    expect(b.locator('[data-a^="mod:cases:open:"]')).to_have_count(2)
    assert not (ae or be), (ae, be)


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        check(browser)
        browser.close()
    print("OK")

