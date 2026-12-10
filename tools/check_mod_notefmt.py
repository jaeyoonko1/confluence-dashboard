"""합성 노트의 왕복, 클립보드, 볼트 및 MHT 가져오기를 실제 미리보기에서 검사한다."""
import base64
from email import policy, message_from_bytes
import re
from email.message import EmailMessage
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import Error, expect, sync_playwright

from check import PREVIEW, ROOT


def mht_fixture():
    bundle = EmailMessage()
    bundle.make_related()
    for index in range(2):
        page = EmailMessage()
        page.set_content(f'<title>합성 {index}</title><p>본문 {index}</p>'
                         f'<img src="cid:image{index}">', subtype="html",
                         cte="quoted-printable" if index == 0 else "base64")
        bundle.attach(page)
        image = EmailMessage()
        image.set_content(base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNwWPABAAL0AdGobs+7AAAAAElFTkSuQmCC"),
            maintype="image", subtype="png")
        image["Content-ID"] = f"<image{index}>"
        bundle.attach(image)
    return bundle.as_bytes()


ROUNDTRIP = r"""() => {
 const f=MI_NOTEFMT, row=(t,extra={})=>({d:0,b:0,m:'',t,...extra});
 const rows=[row('제목',{h:2}),row('강조 색',{rich:'<strong>강조</strong> <u>색</u>'}),
 row('[[합성]] R-2431 @사람 ~오늘 !',{b:1}),row('번호',{d:1,number:true}),
 row('검사 → T-0512',{m:'done'}),row('',{tb:[['열','값'],['A|B','9']]}),
 row('',{img:{n:'합성.png'}})];
 const normalized=rs=>rs.map(({attachment,...r})=>Object.fromEntries(Object.entries(r).sort()));
 const expected=JSON.stringify(normalized(rows));
 for(const recovered of [f.parseMarkdown(f.markdown(rows)).rows,f.fromHTML(f.toHTML(rows))]){
  if(JSON.stringify(normalized(recovered))!==expected)throw Error(JSON.stringify(recovered));
 }
 for(const lines of Object.values(MI_DATA.journal)){
  const original=lines.map(([d,b,m,t])=>({d,b,m,t}));
  if(JSON.stringify(normalized(f.parseMarkdown(f.markdown(original)).rows))!==JSON.stringify(normalized(original)))throw Error('합성 일지 왕복');
 }
 const lossy=[row('색',{d:1,rich:'<span style="background-color:red">색</span>'})];
 const imported=f.parseMarkdown(f.markdown(lossy));
 if(imported.loss.bullet!==1||imported.loss.highlight!==1||imported.rows[0].rich!=='<mark>색</mark>')throw Error('손실 미리보기');
 const marked=f.fromHTML('<p><img alt="To Do completed">태그</p>')[0];
 if(marked.m!=='done'||marked.t!=='태그')throw Error('OneNote 태그');
 const meta={mi_id:'note/n1',mi_ver:3,mi_order:1,tags:['mi','mi/일지']};
 if(JSON.stringify(f.splitHeader(f.header(meta)+'내용').meta)!==JSON.stringify(meta))throw Error('머리');
 const names=new Set();
 if(f.filename('A.png',names)!=='A.png'||f.filename('A.png',names)!=='A (2).png')throw Error('이름 중복');
 if(f.filename('A:/B*. ')!=='AB'||f.hash('a')===f.hash('b'))throw Error('파일 이름/해시');
}"""


def check(page, query, folder):
    page.goto((ROOT / PREVIEW).as_uri() + query + "#/notes")
    page.evaluate(ROUNDTRIP)
    page.evaluate("""() => {Object.defineProperty(navigator,'clipboard',{configurable:true,
      value:{write:async ([item])=>{window.copied=await (await item.getType('text/html')).text();
      window.plain=await (await item.getType('text/plain')).text();}}});}""")
    editor = page.locator(".nmain .jt").first
    editor.evaluate("""el=>{const dt=new DataTransfer();dt.setData('text/html',
      '<meta name="Generator" content="Microsoft OneNote"><ol><li>번호<ul><li>☑ 합성</li></ul></li></ol><table><tr><td>칸</td></tr></table>');
      el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));}""")
    expect(page.locator(".nmain .jl.m-done").filter(has_text="합성")).to_be_visible()
    page.get_by_text("OneNote로 복사", exact=True).click()
    page.wait_for_function("window.copied?.includes('<ol>') && window.plain?.includes('☑ 합성')")
    assert page.evaluate("window.copied.includes('<table>') && window.copied.includes('<ul>')")

    def choose(files, directory=False):
        page.locator('[data-nf="import"]').click()
        selector = '[webkitdirectory]' if directory else ':not([webkitdirectory])'
        page.locator('input[data-nf-files]' + selector).set_input_files(files)
        page.locator('[data-nf-page]').first.wait_for()

    def save():
        page.locator('[data-nf="save"]').click()
        expect(page.locator(".modal.on")).to_have_count(0)

    def md(name, body):
        return {"name": name, "mimeType": "text/markdown", "buffer": body.encode()}

    choose(md("새 합성.md", "처음"))
    save()
    expect(page.locator(".nmain .jr")).to_have_attribute("data-day", re.compile("^note-"))
    note = page.locator(".nmain .jr").get_attribute("data-day")
    assert note.startswith("note-")
    choose(md("새 이름.md", f"---\nmi_id: note/{note}\n---\n바뀐 본문"))
    save()
    expect(page.locator(".nmain .jt").first).to_have_text("바뀐 본문")
    assert page.locator(".nmain .jr").get_attribute("data-day") == note
    choose(md("합치기.md", "---\nmi_id: jr/2026-12-10\n---\n추가된 줄"))
    save()
    expect(page.locator(".nmain .jt").last).to_have_text("추가된 줄")
    choose(md("합치기.md", "---\nmi_id: jr/2026-12-10\n---\n다음 줄"))
    save()
    expect(page.locator(".nmain .jt").nth(-2)).to_have_text("추가된 줄")

    page.locator(".nmain").evaluate("""el=>{
      const dt=new DataTransfer();dt.items.add(new File(['취소한 본문'],'취소.md',{type:'text/markdown'}));
      el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
    }""")
    expect(page.locator(".modal.on [data-nf-page]")).to_contain_text("취소")

    page.keyboard.press("Escape")
    assert not page.evaluate("localStorage.getItem('mi4.noteTree').includes('취소')")

    choose(folder, directory=True)
    expect(page.locator('[data-nf-page]')).to_have_count(1)
    save()
    expect(page.locator(".nmain img.jimg")).to_have_count(1)
    if query:
        page.evaluate("""() => {
          window.uploads=[];
          MI_STORE.s.mode='online';
          MI_STORE.attach=async (blob,name)=>{window.uploads.push([blob.type,name,Array.from(new Uint8Array(await blob.arrayBuffer()))]);return name;};
          const sample=document.querySelector('.jimg').src;MI_STORE.attUrl=()=>sample;
          MI_STORE.queue=()=>{};
        }""")
    choose({"name": "합성.mht", "mimeType": "message/rfc822", "buffer": mht_fixture()})
    expect(page.locator('[data-nf-page]')).to_have_count(2)
    save()
    if query:
        assert page.evaluate("uploads.length===2 && uploads.every(([type])=>type==='image/png')")
        for raw in page.evaluate("uploads.map(x=>x[2])"):
            assert bytes(raw) == (folder / "첨부/도형.png").read_bytes()
        assert page.evaluate("new Set(uploads.map(([,name])=>name)).size===2")
    page.reload()
    for title in ("합성 0", "합성 1"):
        page.get_by_role("button", name=title, exact=True).first.click()
        if query:
            key = page.locator(".nmain .jr").get_attribute("data-day")
            assert page.evaluate("key=>JSON.parse(localStorage.getItem('mi4.jr'))[key].some(r=>r.img?.n)", key)
        else:
            expect(page.locator(".nmain img.jimg")).to_have_count(1)
            assert page.locator(".nmain img.jimg").evaluate("img=>img.src.startsWith('data:image/png')")


if __name__ == "__main__":
    with TemporaryDirectory() as directory, sync_playwright() as pw:
        vault = Path(directory) / "MI"
        (vault / "첨부").mkdir(parents=True)
        (vault / "노트").mkdir()
        (vault / "노트/첨부 검사.md").write_text("![[MI/첨부/도형.png]]", encoding="utf8")
        (vault / "할일.md").write_text("제외", encoding="utf8")
        image_part = next(p for p in message_from_bytes(mht_fixture(), policy=policy.default).walk()
                          if p.get_content_type() == "image/png")
        (vault / "첨부/도형.png").write_bytes(image_part.get_payload(decode=True))
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        for query in ("", "?plain=1"):
            page = browser.new_page()
            check(page, query, vault)
            page.close()
        browser.close()
    print("OK")
