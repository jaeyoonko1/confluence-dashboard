"""UI 설정 v3 등록 표, 개인 설정, Confluence 틀과 팀 공유의 끝 조건."""
import json
from playwright.sync_api import Error, expect, sync_playwright
from check import ROOT, SRC, PREVIEW
from check_products import open_macro


def action(page, name):
    return page.locator(f'[data-a="{name}"]:visible').first


def control(page, name):
    return page.locator(f'[data-ui="{name}"]:visible').first


def paste(page, obj):
    page.locator("#ui-json").fill(obj if isinstance(obj, str) else json.dumps(obj, ensure_ascii=False))


def check_local(browser):
    page = browser.new_page()
    page.goto((ROOT / PREVIEW).as_uri() + "?plain=1")
    before = page.locator('#mi').get_attribute('data-theme')
    page.keyboard.press('Control+k')
    page.locator('#mi-pq').fill('내 화면 만들기')
    page.locator('#mi-pq').press('Enter')
    expect(page.locator('#ui-version')).to_have_text('기본 틀')
    for obj, message in [
        ('{', 'JSON 형식'), ({"color": "red"}, '알 수 없는 항목'),
        ({"today": [["lot", "side"]]}, 'lots'), ({"today": [["lots", "왼쪽"]]}, '칸은'),
        ({"today": [["queue", "main"]] * 2}, '두 번'), ({"today": [["queue", "main"]] * 11}, '10개'),
        ({"start": "req", "sidebar": ["today"]}, 'sidebar 안'), ({"today": [["lots", "main", {"rows": 99}]]}, '3~20'),
        ({"accent": "url"}, 'accent'), ('가' * 1400, '4KB'),
    ]:
        paste(page, obj)
        expect(page.locator('#ui-result')).to_contain_text(message)
        expect(control(page, 'apply')).to_be_disabled()
        expect(control(page, 'errors')).to_be_visible()
    paste(page, {"tabs": ["home", "setup"], "home": {"main": ["todo"]}, "kpi": ["new"]})
    expect(page.locator('#ui-result')).to_contain_text('옛 형식')
    expect(control(page, 'apply')).to_be_enabled()
    config = {'v': 3, 'base': 'setup', 'theme': 'light' if before == 'dark' else 'dark',
              'today': [['lots', 'main', {'rows': 8}], ['schedule', 'side']], 'sidebar': ['today', 'req'], 'start': 'today'}
    wrapped = '설명\n```json\n' + json.dumps(config) + '\n```'
    paste(page, wrapped)
    expect(page.locator('#ui-result')).to_contain_text('앞뒤 설명')
    expect(page.locator('#ui-result')).to_contain_text('건너뛰고')
    control(page, 'preview').click()
    expect(page.locator('#mi')).to_have_attribute('data-theme', config['theme'])
    page.keyboard.press('Escape')
    expect(page.locator('#mi')).to_have_attribute('data-theme', before)
    assert page.evaluate("localStorage.getItem('mi4.ui.hist')") is None
    action(page, 'ui:open').click()
    paste(page, wrapped)
    control(page, 'apply').click()
    page.reload()
    expect(page.locator('#mi')).to_have_attribute('data-theme', config['theme'])
    expect(page.locator('.nav .ni')).to_have_count(2)
    expect(page.locator('.wg')).to_have_count(1)
    action(page, 'ui:open').click()
    control(page, 'undo').click()
    expect(page.locator('#mi')).to_have_attribute('data-theme', before)
    expect(page.locator('.wg')).to_have_count(4)
    action(page, 'ui:open').click()
    paste(page, wrapped)
    control(page, 'apply').click()
    for i in range(5):
        action(page, 'ui:open').click()
        paste(page, {'name': '합성 화면 ' + str(i)})
        control(page, 'apply').click()
    assert page.evaluate("JSON.parse(localStorage['mi4.ui.hist']).length") == 5
    action(page, 'ui:open').click()
    control(page, 'undo').click()
    assert page.evaluate("JSON.parse(localStorage['mi4.ui.name.setup'])") == '합성 화면 3'
    page.close()


def check_registry(browser):
    module = """MI_MODULES.register({id:'synthetic',label:'합성 메뉴',lenses:['work'],
      render(){return '';},widget:{label:'합성 위젯',col:'side',render(){return '합성 결과';}}});"""
    page = browser.new_page()
    url = 'https://example.test/ui'
    body = (ROOT / PREVIEW).read_text('utf-8').replace('var D=MI_DATA;', module + '\nvar D=MI_DATA;', 1)
    page.route(url + '**', lambda r: r.fulfill(content_type='text/html; charset=utf-8', body=body))
    for query in ('', '?plain=1'):
        page.goto(url + query)
        action(page, 'ui:open').click()
        page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}})")
        control(page, 'prompt').click()
        text = page.evaluate('window.copied')
        assert 'mod-synthetic |' in text and '합성 위젯' in text and '합성 메뉴' in text
        assert ('schedule |' in text) == (query == '')
        panel = page.locator('#ui-template')
        panel.get_by_text('내 틀로 고치기').click()
        panel.locator('textarea').fill('합성 개인 틀 {{규칙}}')
        panel.get_by_text('내 틀 저장').click()
        expect(page.locator('#ui-version')).to_have_text('내 틀 (팀 v0 기반, 1판)')
        page.reload()
        action(page, 'ui:open').click()
        expect(page.locator('#ui-version')).to_have_text('내 틀 (팀 v0 기반, 1판)')
        paste(page, {'sidebar': ['today', 'mod-synthetic'], 'today': [['mod-synthetic', 'side']]})
        control(page, 'apply').click()
        expect(page.locator('[data-wid="mod-synthetic"]')).to_have_text('합성 결과')
        if query == '':
            action(page, 'ui:open').click()
            control(page, 'publish').click()
            expect(page.locator('#ui-team [data-team-index]')).to_contain_text('합성 사용자')
            page.reload()
            action(page, 'lensmenu').click()
            expect(page.locator('[data-team-lenses] [data-team-op=remove]')).to_be_visible()
        page.evaluate('localStorage.clear()')
    page.close()


def check_shared(browser):
    storage = ROOT / SRC / 'mi-platform-v4-storage.xml'
    legacy = {'id': 'old', 'config': {'name': '이전 제안', 'tabs': ['home']}}
    props = {'mi.lenses.prop': {'value': [legacy], 'version': {'number': 1}}}
    template = (ROOT / 'docs/preset-prompt.md').read_text('utf-8-sig').strip()
    team_version = 2
    def setup(user, editor):
        ops = [{'targetType': 'page', 'operation': 'update'}] if editor else []
        page, _, errors, _ = open_macro(browser, storage, props, account=user, operations=ops)
        assert not page.evaluate(r"performance.getEntriesByType('resource').some(e=>/mi\.lenses|mi\.prompt|type=page.*title=/.test(e.name))")
        page.route('**/api/content?type=page**', lambda r: r.fulfill(json={'results': [{
            'id': '207', 'ancestors': [{'id': '101'}, {'title': '90 시스템'}, {'title': '프롬프트'}],
            'version': {'number': team_version}, 'body': {'storage': {'value':
                '<ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[합성 틀\n'
                + template + ']]></ac:plain-text-body></ac:structured-macro>'}}}]}))
        page.wait_for_function("MI_STORE.s.mode==='online'")
        return page, errors

    page, errors = setup('synthetic-a', False)
    action(page, 'ui:open').click()
    expect(page.locator('#ui-version')).to_contain_text('v2')
    page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}})")
    page.locator('#ui-note').fill('촘촘하게')
    page.locator('#ui-request').fill('일지를 먼저')
    control(page, 'prompt').click()
    prompt = page.evaluate("window.copied")
    assert all(word in prompt for word in ['합성 틀', '촘촘하게', '일지를 먼저', '"base":"work"', 'queue |', 'journal |', 'myprod |', 'lots |'])
    widget_table = prompt.split('현재 환경의 위젯\n', 1)[1].split('\n현재 환경의 메뉴', 1)[0]
    widget_ids = {row.split(' | ', 1)[0] for row in widget_table.splitlines() if ' | ' in row}
    assert {'queue', 'journal', 'myprod', 'lots'} <= widget_ids
    assert widget_ids.isdisjoint({'schedule', 'overnight', 'digest', 'daily', 'cases', 'vendorwait'})
    panel = page.locator('#ui-template')
    def click_tpl(name):
        panel.locator(f'[data-tpl="{name}"]').click()

    click_tpl('edit')
    field = panel.locator('textarea')
    expect(field).to_have_value('합성 틀\n' + template)
    original = '<합성> {{요청}} {{위젯표}}'
    field.fill(original)
    click_tpl('save')
    expect(page.locator('#ui-version')).to_have_text('내 틀 (팀 v2 기반, 1판)')
    head = props['mi.prompt.synthetic-a']['value']
    assert (head['text'], head['base'], len(head['hist'])) == (original, 2, 1)
    field.fill('합성' * 6000)
    click_tpl('save')
    expect(page.locator('#ui-version')).to_contain_text('2판')
    assert props['mi.prompt.synthetic-a']['value']['parts'] > 1
    team_version = 3
    page.reload()
    action(page, 'ui:open').click()
    expect(panel).to_contain_text('팀 틀이 v2 → v3로 바뀌었어요')
    assert 'selectedPageVersions=2&selectedPageVersions=3' in panel.get_by_text('바뀐 곳 보기').get_attribute('href')
    click_tpl('edit')
    expect(field).to_have_value('합성' * 6000)
    click_tpl('compare')
    expect(panel.locator('pre')).to_contain_text('− ' + original)
    panel.locator('select').select_option('0')
    click_tpl('restore')
    expect(page.locator('#ui-version')).to_have_text('내 틀 (팀 v2 기반, 3판)')
    expect(field).to_have_value(original)
    page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}})")
    page.locator('#ui-request').fill('요청 확인')
    control(page, 'prompt').click()
    copied = page.evaluate('window.copied')
    assert copied.startswith('<합성>') and '요청 확인' in copied and 'lots |' in copied
    comments = []
    def comment(route):
        comments.append(route.request.post_data_json)
        route.fulfill(json={'id': '301'})
    page.route('**/rest/api/content', comment)
    click_tpl('propose')
    expect(page.get_by_text('팀 틀 페이지에 댓글로 제안했어요')).to_be_visible()
    assert comments[0]['container']['id'] == '207' and '&lt;합성&gt;' in comments[0]['body']['storage']['value']

    member, member_errors = setup('synthetic-b', False)
    action(member, 'ui:open').click()
    expect(member.locator('#ui-version')).to_have_text('팀 틀 v3')
    member.keyboard.press('Escape')
    for n in range(4, 14):
        field.fill(f'합성 개인 틀 {n}')
        click_tpl('save')
        expect(page.locator('#ui-version')).to_contain_text(f', {n}판)')
    expect(panel.locator('option')).to_have_count(10)
    assert [r['n'] for r in props['mi.prompt.synthetic-a']['value']['hist']] == list(range(4, 14))
    click_tpl('reset')
    expect(page.locator('#ui-version')).to_have_text('팀 틀 v3')
    # 팀 틀로 돌아가도 판 기록은 남아 다시 되돌릴 수 있다.
    assert len(props['mi.prompt.synthetic-a']['value']['hist']) == 10
    click_tpl('edit')
    expect(panel.locator('option')).to_have_count(10)
    page.route('**/api/content?type=page**', lambda r: r.fulfill(json={'results': []}))
    page.reload()
    action(page, 'ui:open').click()
    expect(page.locator('#ui-version')).to_have_text('기본 틀')
    paste(page, {'name': '합성 팀 렌즈', 'theme': 'dark'})
    def row(p, name='합성 팀 렌즈'):
        return p.locator('.on [data-team-index]').filter(has=p.get_by_text(name, exact=True))

    def op(item, name):
        return item.locator(f'[data-team-op="{name}"]')

    page.locator('#ui-description').fill('합성 설명')
    control(page, 'publish').click()
    expect(row(page)).to_contain_text('합성 설명')
    item = props['mi.lenses']['value'][0]
    assert item['author'] == 'synthetic-a' and item['date'] and item['users'] == []
    action(member, 'lensmenu').click()
    search = member.locator('[data-team-lenses] input')
    search.fill('합성 설명')
    expect(row(member, '이전 제안')).to_have_count(0)
    expect(op(row(member), 'remove')).to_have_count(0)
    # 조작된 버튼도 저장 계층의 작성자 검사에서 거부한다.
    op(row(member), 'use').evaluate("b => b.dataset.teamOp='remove'")
    op(row(member), 'remove').click()
    expect(member.get_by_text('팀 화면 처리 실패 · 내가 올린 화면만 내릴 수 있어요')).to_be_visible()
    search.fill('')
    op(row(member), 'preview').click()
    expect(control(member, 'finish')).to_be_visible()
    assert props['mi.lenses']['value'][0]['users'] == []
    control(member, 'finish').click()
    expect(member.locator('.on [data-ui=finish]')).to_have_count(0)
    expect(member.locator('.lens')).to_contain_text('합성 팀 렌즈')
    assert props['mi.lenses']['value'][0]['users'] == ['synthetic-b']
    action(member, 'ui:open').click()
    expect(member.locator('#ui-team [data-team-index]').first).to_contain_text('1명')
    op(row(member), 'use').click()
    expect(member.locator('.on #ui-team')).to_have_count(0)
    expect(member.locator('#mi')).to_have_attribute('data-theme', 'dark')

    # 다른 사용자가 먼저 쓴 버전을 돌려주고 실제 409 재시도를 확인한다.
    rival = dict(item, id='race', author='synthetic-b')
    def conflict(route):
        if route.request.method != 'PUT':
            return route.fallback()
        head = props['mi.lenses']
        head['value'].append(rival)
        head['version']['number'] += 1
        page.unroute('**/property/mi.lenses', conflict)
        route.fulfill(status=409, json={})
    page.route('**/property/mi.lenses', conflict)
    page.locator('#ui-description').fill('새 설명')
    control(page, 'publish').click()
    expect(page.locator('#ui-team')).to_contain_text('새 설명')
    items = props['mi.lenses']['value']
    assert {x['id'] for x in items} == {item['id'], 'race'}
    assert next(x for x in items if x['id'] == item['id'])['users'] == ['synthetic-b']
    champion, champion_errors = setup('synthetic-editor', True)
    action(champion, 'ui:open').click()
    old = row(champion, '이전 제안')
    op(old, 'hide').click()
    expect(op(old, 'show')).to_be_visible()
    action(member, 'ui:open').click()
    expect(member.locator('#ui-team input')).to_be_visible()
    expect(row(member, '이전 제안')).to_have_count(0)
    op(old, 'show').click()
    expect(op(old, 'hide')).to_be_visible()
    member.keyboard.press('Escape')
    action(member, 'lensmenu').click()
    expect(row(member, '이전 제안')).to_be_visible()
    op(row(page).filter(has_text='새 설명'), 'remove').click()
    expect(page.locator('#ui-team')).not_to_contain_text('새 설명')
    assert props['mi.lenses.prop']['value'] == [legacy]
    assert {x['id'] for x in props['mi.lenses']['value']} == {'race', 'old'}
    assert not errors + champion_errors + member_errors
    for p in (page, champion, member):
        p.close()


def main():
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel='chrome')
        except Error:
            browser = pw.chromium.launch()
        check_registry(browser)
        check_local(browser)
        check_shared(browser)
        browser.close()


if __name__ == '__main__':
    main()

