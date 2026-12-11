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
    # 저장 과정에서 한 블록이 깨진 경우: 어느 블록 몇째 줄인지 상자에 나온다
    import tempfile
    from pathlib import Path
    text = Path(storage).read_text("utf-8")
    marker = "const xml=s=>String(s).replace("
    assert marker in text
    with tempfile.TemporaryDirectory() as directory:
        broken = Path(directory) / "broken.xml"
        broken.write_text(text.replace(marker, marker + "(", 1), "utf-8")
        page, _, _, _ = open_macro(browser, broken, {})
        box = page.locator("#mi .mi-bootfail")
        expect(box).to_be_visible()
        expect(box).to_contain_text("MI_ENTITY")
        expect(box).to_contain_text("째 줄")
        expect(box).to_contain_text(marker + "(")
        page.close()

    # 사내 서버가 속성 펼치기(expand)에 500 을 돌려줘도 기본 정보로 다시 읽어 연결된다
    page, _, errors, _ = open_macro(browser, storage, {}, fail_expand=True)
    expect(page.locator("#mi .host .app .side")).to_be_visible()
    page.wait_for_function("()=>!/연결 확인 중/.test(document.querySelector('#mi').innerText)")
    assert "팀 공간에 연결할 수 없어요" not in page.locator("#mi").inner_text()
    expect(page.locator("#mi .mi-bootfail")).to_have_count(0)
    page.close()
