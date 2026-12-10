"""모의 Confluence에서 이슈 편집, 스텝 연결, 영업일과 병합을 검증한다."""
from playwright.sync_api import Error, expect, sync_playwright
from check import ROOT, OUTPUTS
from check_products import open_macro


def main():
    props = {}
    products = []
    for i in (1, 2):
        key = f'p{i}'
        products.append({'id': f'합성-{i}', 'key': key})
        step = {'key': f's{i}', 'lot': '2028-01-03',
                'r': ['S10', '합성 공정', '합성 방식', '기타', 2, '', None, '', '', '']}
        props['mi.data.p.' + key] = {'value': {'s': [step]}, 'version': {'number': 1}}
    props['mi.data.idx'] = {'value': {'v': 1, 'mods': ['기타'], 'seq': 5, 'prods': products},
                            'version': {'number': 1}}
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel='chrome')
        except Error:
            browser = pw.chromium.launch()
        a, _, errors_a, _ = open_macro(browser, ROOT / OUTPUTS[0], props)
        b, _, errors_b, _ = open_macro(browser, ROOT / OUTPUTS[0], props, account='second')

        def action(page, value):
            return page.locator(f'[data-a="{value}"]').first

        for page in (a, b):
            expect(page.locator('[data-wid="lots"]')).to_contain_text('준비 2027-12-30 · Lot 2028-01-03')
            action(page, 'go:mod-issues').click()
            expect(page.get_by_text('표시할 이슈가 없습니다.')).to_be_visible()
            action(page, 'mod:issues:new').click()

        def save(page):
            page.locator('[data-issue-save]').click()
            expect(page.locator('.on [data-issue-save]')).to_have_count(0)

        a.get_by_label('증상', exact=True).fill('합성 증상')
        a.get_by_label('임시 조치').fill('합성 봉쇄')
        a.locator('[name="links"][value="s1"]').check()
        a.locator('[name="links"][value="s2"]').check()
        save(a)
        b.get_by_label('증상', exact=True).fill('다른 사용자 이슈')
        save(b)
        a.reload()
        title = a.get_by_role('button', name='합성 증상', exact=True)
        expect(title).to_have_count(2)
        expect(a.get_by_text('다른 사용자 이슈', exact=True)).to_be_visible()
        title.first.click()
        edit = a.get_by_label('증상 바로 편집')
        edit.fill('수정한 증상')
        edit.dispatch_event('keydown', {'key': 'Enter', 'isComposing': True})
        expect(edit).to_be_visible()
        edit.press('Enter')
        expect(a.get_by_text('수정한 증상', exact=True)).to_have_count(2)
        a.reload()
        action(a, 'go:product/합성-2').click()
        action(a, 'go:mod-issues/s2').click()
        expect(a.get_by_text('수정한 증상', exact=True)).to_have_count(1)
        expect(a.get_by_text('다른 사용자 이슈', exact=True)).to_have_count(0)
        a.get_by_role('button', name='봉쇄', exact=True).click()
        expect(a.get_by_label('임시 조치')).to_have_value('합성 봉쇄')
        a.get_by_label('상태', exact=True).last.select_option('종결')
        a.locator('[data-issue-save]').click()
        expect(a.get_by_role('alert')).to_contain_text('효과 확인')
        a.get_by_label('상태', exact=True).last.select_option('조치 중')
        a.get_by_label('근본 원인').fill('합성 원인')
        a.get_by_label('조치 단계').select_option('원인 확인')
        a.get_by_label('단계 완료 근거').fill('합성 기록 v2')
        save(a)
        a.reload()
        a.get_by_role('button', name='원인 확인').click()
        expect(a.get_by_label('근본 원인')).to_have_value('합성 원인')
        expect(a.get_by_text('봉쇄 · 합성 기록 v2')).to_be_visible()
        a.locator('[data-issue-delete]').click()
        expect(a.get_by_text('수정한 증상', exact=True)).to_have_count(0)
        action(a, 'mod:issues:undo').click()
        a.get_by_role('button', name='원인 확인').wait_for()
        a.reload()
        expect(a.get_by_text('수정한 증상', exact=True)).to_be_visible()
        assert not errors_a + errors_b, errors_a + errors_b
        browser.close()


if __name__ == '__main__':
    main()
