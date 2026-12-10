"""합성 노트 표 편집, 계산, 병합, 저장 및 사본 표시 회귀 검사."""
from pathlib import Path

from playwright.sync_api import Error, expect, sync_playwright


def check(browser):
    page = browser.new_page()
    preview = (Path(__file__).resolve().parents[1] / "preview/mi-platform-v4-mockup.html").as_uri()
    page.goto(preview + "?plain=1")
    page.evaluate("""() => {
      localStorage.setItem('mi4.jr', JSON.stringify({'2/3':[{t:'',tb:[
        ['2','3','=SUM(A1:B1)'],['표','값','=AVERAGE(A1:B1)'],
        ['=MIN(A1:B1)','=MAX(A1:B1)','=COUNT(A1:B2)'],
        ['=A1+B1*2-(6/3)','=B4','=1/0']
      ]},{t:'끝'}]})); MI_STORE.s.reloading=true;
    }""")
    page.goto(preview + "?plain=1#/notes/2-3")
    page.reload()
    table = page.locator('.jtab')
    menu = page.get_by_label('표 편집')

    def cell(r, c):
        return table.locator(f'[data-r="{r}"][data-c="{c}"]')

    def command(r, c, cmd):
        cell(r, c).click()
        menu.select_option(cmd)

    expect(table.locator('tr').nth(0).locator('th')).to_have_text(['2', '3', '5'])
    expect(cell(1, 2)).to_have_text('2.5')
    expect(table.locator('tr').nth(2).locator('td')).to_have_text(['2', '3', '2'])
    expect(table.locator('tr').nth(3).locator('td')).to_have_text(['6', '#CYCLE!', '#DIV/0!'])
    cell(0, 2).click()
    expect(cell(0, 2)).to_have_text('=SUM(A1:B1)')
    cell(0, 0).fill('4')
    menu.focus()
    expect(cell(0, 2)).to_have_text('7')
    cell(1, 0).click()
    cell(1, 1).click(modifiers=['Shift'])
    menu.select_option('merge')
    expect(cell(1, 1)).to_have_text('값')
    cell(1, 1).fill('')
    cell(1, 0).click()
    cell(1, 1).click(modifiers=['Shift'])
    menu.select_option('merge')
    expect(cell(1, 0)).to_have_attribute('colspan', '2')
    page.reload()
    expect(cell(1, 0)).to_have_attribute('colspan', '2')
    expect(cell(0, 2)).to_have_text('7')
    command(1, 0, 'split')
    expect(cell(1, 1)).to_have_text('')
    cell(1, 1).click()
    page.keyboard.press('Control+z')
    expect(cell(1, 0)).to_have_attribute('colspan', '2')
    page.keyboard.press('Control+y')
    expect(cell(1, 1)).to_have_text('')
    command(0, 0, 'ra')
    expect(table.locator('tr')).to_have_count(5)
    command(1, 0, 'rd')
    command(0, 0, 'ca')
    expect(cell(0, 3)).to_have_text('7')
    command(0, 1, 'cd')
    command(0, 0, 'rn')
    expect(cell(1, 2)).to_have_text('7')
    command(1, 0, 'ru')
    command(0, 0, 'cn')
    expect(cell(0, 0)).to_have_text('3')
    expect(cell(0, 2)).to_have_text('7')
    command(0, 1, 'cu')
    command(0, 0, 'cd')
    expect(cell(0, 1)).to_have_text('3')
    expect(cell(3, 0)).to_have_text('#CYCLE!')
    cell(1, 0).click()
    cdp = page.context.new_cdp_session(page)
    for part in ('ㅎ', '한'):
        cdp.send("Input.imeSetComposition", {"text": part, "selectionStart": 1, "selectionEnd": 1})
    cdp.send("Input.insertText", {"text": "한"})
    menu.focus()
    page.reload()
    expect(cell(1, 0)).to_have_text('한')
    result = page.evaluate("""() => {
      const note=tb=>({jr:JSON.stringify({sample:[{tb}]})});
      const merge=(b,l,r)=>JSON.parse(MI_NOTE.merge(note(b),note(l),note(r),()=>['충돌']).jr).sample[0];
      return [merge([['1','2']],[['3','2']],[['1','4']]).tb,
        merge([['1']],[['2']],[['3']]),
        MI_TABLE.render({tb:[['=2*3',''],['','']],spans:[[0,0,2,2]]},String,false),
        MI_TABLE.render({tb:[['표','=A1','=A1+1']]},String,false)];
    }""")
    assert result == [[['3', '4']], '충돌',
                      '<table><tbody><tr><th rowspan="2" colspan="2">6</th></tr><tr></tr></tbody></table>',
                      '<table><tbody><tr><th>표</th><th>표</th><th>#VALUE!</th></tr></tbody></table>']
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = pw.chromium.launch()
        check(browser)
        browser.close()
    print("note tables OK")
