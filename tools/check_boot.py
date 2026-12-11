"""시작 감시: 정상 시작이면 대기 문구·오류 상자가 없고, 시작 중 오류가 나면 빈 화면 대신 오류 상자가 보인다."""
from playwright.sync_api import expect

from check_products import open_macro


def check_boot(browser, storage):
    page, _, _, _ = open_macro(browser, storage, {})
    expect(page.locator("#mi .host .app .side")).to_be_visible()
    expect(page.locator("#mi .mi-boot")).to_have_count(0)
    expect(page.locator("#mi .mi-bootfail")).to_have_count(0)
    page.close()
    # app.js 첫 줄에서 쓰는 전역을 깨뜨려 시작 실패를 흉내 낸다
    page, _, errors, _ = open_macro(browser, storage, {},
                                    init_script="Object.defineProperty(window,'MI_DATA',{get(){throw Error('합성 시작 오류')},set(){}})")
    box = page.locator("#mi .mi-bootfail")
    expect(box).to_be_visible()
    expect(box).to_contain_text("MI 플랫폼을 시작하지 못했어요")
    expect(box).to_contain_text("합성 시작 오류")
    expect(page.locator("#mi .mi-boot")).to_have_count(0)
    expect(box.locator('[data-boot="cache"]')).to_be_visible()
    assert errors, "시작 오류가 기록되지 않았습니다"
    page.close()
