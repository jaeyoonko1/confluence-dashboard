"""합성 미리보기와 브라우저 전용 파일시스템으로 볼트 왕복을 검사한다."""
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from datetime import datetime, timedelta, timezone
import os
import shutil
import subprocess
import sys
from zipfile import ZipFile, ZIP_STORED

from playwright.sync_api import Error, expect, sync_playwright

from check import ROOT, PREVIEW


def check(browser):
    page = browser.new_page()
    url = "https://vault.example.test/?plain=1#/notes"
    page.route("https://vault.example.test/**", lambda r: r.fulfill(
        content_type="text/html; charset=utf-8", body=(ROOT / PREVIEW).read_bytes()))
    page.add_init_script("""if (!localStorage.getItem('mi4.noteTree')) {
      localStorage.setItem('mi4.noteTree', JSON.stringify([
        {id:'note-p',title:'상위:',parent:''},{id:'note-c',title:'하위*',parent:'note-p'}]));
      localStorage.setItem('mi4.jr',JSON.stringify({'note-p':[{t:'플랫폼'}],'note-c':[{t:'하위 내용'},
        {t:'',img:{name:'합성.png',u:'data:image/png;base64,iVBORw0KGgo='}}]}));
    }""")
    page.goto(url)
    assert page.evaluate("""() => {
      const base={localHash:'기준',hash:'기준'},same={hash:'기준'},changed={hash:'변경'};
      return [[same,same],[changed,same],[same,changed],[changed,changed],[same,null],
        [null,same],[null,changed,null]].map(([l,r,b=base])=>MI_OBSIDIAN.action(l,r,b));
    }""") == ["none", "send", "pull", "conflict", "restore", "archive", "new"]
    page.evaluate("""async () => {
      window.mi=await (await navigator.storage.getDirectory()).getDirectoryHandle('MI',{create:true});
      window.showDirectoryPicker=async()=>mi;
      window.file=async path=>{const parts=path.split('/');let dir=mi;
       for(const p of parts.slice(0,-1))dir=await dir.getDirectoryHandle(p);
       return dir.getFileHandle(parts.at(-1),{create:true});};
      window.put=async(path,value)=>{const stream=await (await file(path)).createWritable();
       await stream.write(value);await stream.close();};
      window.read=async path=>(await (await file(path)).getFile()).text();
    }""")
    click = lambda key: page.locator(f'[data-obs="{key}"]').click()
    click("open")
    page.locator("[data-ob-scope]").select_option("note-p")
    with page.expect_download() as event:
        click("zip")
    with ZipFile(BytesIO(Path(event.value.path()).read_bytes())) as archive:
        assert archive.testzip() is None
        assert all(i.compress_type == ZIP_STORED for i in archive.infolist())
        assert set(archive.namelist()) == {"MI/노트/상위.md", "MI/노트/상위/하위.md", "MI/할일.md", "MI/첨부/합성.png"}
        note = archive.read("MI/노트/상위/하위.md").decode()
        assert 'mi_id: "note/note-c"' in note and "![[MI/첨부/합성.png]]" in note
        assert archive.read("MI/첨부/합성.png").startswith(b"\x89PNG")
    click("folder")
    expect(page.locator(".toast")).to_contain_text("MI 폴더를 연결")
    click("sync")
    click("apply")
    expect(page.locator("[data-ob-scope]")).to_be_visible()
    path = "노트/상위.md"
    first = page.evaluate("p=>read(p)", path)
    assert first.endswith("플랫폼")
    assert "mi_src: conf" in first
    page.locator('.modal [data-a="closemodal"]').first.click()
    page.locator('[data-key="note-p"]').click(button="right")
    page.get_by_role("menuitem", name="원본: Confluence / 로컬").click()
    click("setLocal")
    page.wait_for_function("async p=>(await read(p)).includes('mi_src: local')", arg=path)
    page.locator('[data-a="go:notes/note-c"]').first.click()
    expect(page.locator(".nmain")).to_contain_text("로컬 원본 · Obsidian에서 고치세요")
    expect(page.locator(".nmain [contenteditable=true],.nmain [data-jcmd],.nmain .jt")).to_have_count(0)
    readonly = page.locator(".nmain .note-readonly")
    before = page.evaluate("localStorage.getItem('mi4.jr')")
    readonly.locator("div").last.click()
    page.keyboard.press("Control+1")
    page.keyboard.type("blocked")
    readonly.evaluate("""node=>{
      const data=new DataTransfer();data.setData('text/plain','붙여넣기 검사');
      node.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:data}));
      node.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:data}));
    }""")
    readonly.click(button="right")
    expect(page.get_by_role("menuitem", name="표시 바꾸기")).to_have_count(0)
    page.keyboard.press("Escape")
    assert page.evaluate("localStorage.getItem('mi4.jr')") == before
    page.evaluate("p=>put(p,'볼트 변경')", path)
    click("open")
    click("sync")
    click("apply")
    page.wait_for_function("""JSON.parse(localStorage.getItem('mi4.jr'))['note-p'][0].t==='볼트 변경'""")
    expect(page.locator("[data-ob-scope]")).to_be_visible()
    page.evaluate("""() => {const jr=JSON.parse(localStorage.getItem('mi4.jr'));
      jr['note-p']=[{t:'플랫폼 재편집'}];MI_STORE.applyNotes({jr:JSON.stringify(jr)});}""")
    page.evaluate("p=>put(p,'볼트 재편집')", path)
    page.locator('.modal [data-a="closemodal"]').first.click()
    page.locator('[data-node="note-p"] [data-obs="source"]').click()
    click("conf")
    expect(page.locator(".ob-diff")).to_contain_text("볼트 재편집")
    page.locator("[data-ob-choice]").select_option("both")
    click("apply")
    page.wait_for_function("async p=>(await read(p)).includes('mi_src: conf')", arg=path)
    click("open")
    assert page.evaluate("p=>read(p)", path).endswith("플랫폼 재편집")
    assert page.evaluate("""async()=>{const ledger=JSON.parse(await read('.mi-sync.json'));
      return await read(ledger.copies[0]);}""") == "볼트 재편집"
    page.evaluate("""async()=>{await (await mi.getDirectoryHandle('노트')).removeEntry('상위.md');
      await put('새 노트.md','볼트에서 만든 노트');}""")
    click("sync")
    expect(page.locator("select:has(option[value=restore])")).to_be_visible()
    expect(page.locator("select:has(option[value=new])")).to_be_visible()
    page.locator("select:has(option[value=restore])").select_option("skip")
    click("apply")
    expect(page.locator("[data-ob-scope]")).to_be_visible()
    assert page.evaluate("""async()=>{try{await (await mi.getDirectoryHandle('노트')).getFileHandle('상위.md');
      return false;}catch(e){return e.name==='NotFoundError';}}""")
    page.evaluate("""() => {const tree=JSON.parse(localStorage.getItem('mi4.noteTree'));
      MI_STORE.applyNotes({noteTree:JSON.stringify(tree.filter(n=>n.id!=='note-c'))});}""")
    click("sync")
    expect(page.locator("select:has(option[value=archive])")).to_be_visible()
    click("apply")
    expect(page.locator("[data-ob-scope]")).to_be_visible()
    assert "하위 내용" in page.evaluate("""()=>read('보관/'+new Date().toLocaleDateString('sv-SE')+'/노트/상위/하위.md')""")
    click("sync")
    expect(page.locator("[data-ob-choice]")).to_have_count(0)

    page.locator('.modal [data-a="closemodal"]').first.click()
    page.evaluate("""() => {HTMLAnchorElement.prototype.click=function(){window.sent=new URL(this.href)};}""")
    page.locator('[data-a="go:notes"]').first.click()
    click("send")
    page.wait_for_function("()=>window.sent")
    assert page.evaluate("""window.sent.protocol==='obsidian:' && sent.hostname==='new' &&
      sent.searchParams.get('file').startsWith('MI/일지/') && sent.searchParams.get('content').includes('mi_id:')""")
    page.evaluate("""() => {
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}});
      const jr=JSON.parse(localStorage.getItem('mi4.jr')),key=document.querySelector('.nmain .jr').dataset.day;
      jr[key]=[{t:'합성'.repeat(3500)}];MI_STORE.applyNotes({jr:JSON.stringify(jr)});
    }""")
    click("send")
    page.wait_for_function("window.copied?.includes('합성'.repeat(3500))")

    # 허락을 잃은 뒤 여러 번 저장하고 새로고침해도 마지막 플랫폼 사본을 보낸다.
    page.locator('[data-node="note-p"] .tn').click()
    page.evaluate("""async()=>{await put('노트/상위.md','보관할 볼트 수정');
      FileSystemDirectoryHandle.prototype.queryPermission=async()=>'prompt';}""")
    editor = page.locator(".nmain .jt").first
    editor.fill("대기 중 초안")
    expect(page.locator('[data-obs="reconnect"]')).to_be_visible()
    editor.fill("다시 연결할 본문")
    page.wait_for_function("Object.keys(localStorage).some(k=>k.endsWith('.pending') && k.startsWith('mi-obsidian.'))")
    page.add_init_script("""{
      window.showDirectoryPicker=async()=>{throw Error('기존 폴더 허락만 필요해요')};
      FileSystemDirectoryHandle.prototype.queryPermission=async()=>window.grant?'granted':'prompt';
      FileSystemDirectoryHandle.prototype.requestPermission=async()=>{window.grant=true;return 'granted'};
      window.vread=async(path)=>{let h=await (await navigator.storage.getDirectory()).getDirectoryHandle('MI');
        const parts=path.split('/');for(const p of parts.slice(0,-1))h=await h.getDirectoryHandle(p);
        return (await (await h.getFileHandle(parts.at(-1))).getFile()).text();};
    }""")
    page.reload()
    click("reconnect")
    page.wait_for_function("async()=> (await vread('노트/상위.md')).endsWith('다시 연결할 본문')")
    expect(page.locator('[data-obs="archives"]')).to_contain_text("가져오기")
    assert page.evaluate("""async()=>{
      const key=Object.keys(localStorage).find(k=>k.startsWith('mi-obsidian.')&&k.endsWith('.archives'));
      const files=JSON.parse(localStorage.getItem(key));
      return files.some(p=>p.startsWith('보관/'+new Date().toLocaleDateString('sv-SE')+'/'))&&
        (await Promise.all(files.map(vread))).includes('보관할 볼트 수정');
    }""")
    click("archives")
    page.wait_for_function("""Object.values(JSON.parse(localStorage.getItem('mi4.jr'))).some(rows=>rows[0]?.t==='보관할 볼트 수정')""")
    page.locator('[data-ob-journal] [data-obs="source"]').click()
    click("setLocal")
    page.locator('[data-a="go:notes"]').first.click()
    expect(page.locator(".nmain")).to_contain_text("로컬 원본")
    page.wait_for_function("""async()=>{const l=JSON.parse(await vread('.mi-sync.json'));
      const e=Object.entries(l.entries).find(([id])=>id.startsWith('jr/'));
      return e&&(await vread(e[1].path)).includes('mi_src: local');}""")
    page.evaluate("""async()=>{
      let h=await (await navigator.storage.getDirectory()).getDirectoryHandle('MI');
      const ledger=JSON.parse(await vread('.mi-sync.json'));
      const path=Object.entries(ledger.entries).find(([id])=>id.startsWith('jr/'))[1].path;
      const parts=path.split('/');for(const p of parts.slice(0,-1))h=await h.getDirectoryHandle(p);
      const w=await (await h.getFileHandle(parts.at(-1))).createWritable();
      await w.write('볼트 일지 교체본');await w.close();
    }""")
    page.add_init_script("window.grant=true")
    page.reload()
    expect(page.locator('[data-obs="local"]')).to_contain_text("1개")
    expect(page.locator(".nmain")).not_to_contain_text("볼트 일지 교체본")
    click("local")
    expect(page.locator(".nmain")).to_contain_text("볼트 일지 교체본")
    expect(page.locator('[data-obs="local"]')).to_have_count(0)
    page.evaluate("""() => {
      Object.assign(MI_STORE.s,{mode:'online',user:'fixture',pid:'123',name:'합 성 / 검사'});
      MI_STORE.propGet=async key=>{if(key!=='mi.versionAudience')throw Error(key);
        return {n:0,v:null};};
      MI_STORE.propCommit=async(key,v,n)=>{if(key!=='mi.versionAudience')throw Error(key);
        window.allowed=v;return {version:{number:n+1}};};
    }""")
    page.locator('[data-a="conn"]').click()
    field = page.get_by_label("버전 표시 대상(이름, 쉼표 구분)")
    expect(field).to_be_enabled()
    version = page.locator("#mi").get_attribute("data-version")
    expect(page.locator(".mode")).not_to_contain_text(version)
    for names, visible in [("합성", True), ("합성인", False), ("", False)]:
        field.fill(names)
        page.locator('[data-a="audiencesave"]').click()
        assert page.evaluate("window.allowed") == ([names] if names else [])
        assert (version in page.locator(".mode").inner_text()) == visible

    page.add_init_script("window.showDirectoryPicker=undefined;")
    page.reload()
    expect(page.locator('[data-obs="send"]')).to_have_count(0)
    click("open")
    expect(page.locator('[data-obs="sync"]')).to_have_count(0)
    expect(page.locator('[data-obs="zip"]')).to_be_visible()
    page.close()

def check_stamp():
    with TemporaryDirectory() as directory:
        copy = Path(directory)
        shutil.copytree(ROOT / "src/mi-platform-v4", copy / "src/mi-platform-v4")
        (copy / "tools").mkdir()
        (copy / "preview").mkdir()
        for name in ("build-v4.py", "stamp.py"):
            shutil.copy2(ROOT / "tools" / name, copy / "tools")
        stamp = copy / "src/mi-platform-v4/version.txt"
        stamp.unlink(missing_ok=True)
        subprocess.run([sys.executable, copy / "tools/build-v4.py"], check=True)
        assert 'data-version="dev"' in (copy / PREVIEW).read_text("utf8")
        kst = timezone(timedelta(hours=9))
        before = datetime.now(kst).strftime("%Y-%m-%d %H:%M")
        subprocess.run([sys.executable, copy / "tools/stamp.py"], check=True)
        version = stamp.read_text("utf8").strip()
        assert before <= version <= datetime.now(kst).strftime("%Y-%m-%d %H:%M")
        for path in (PREVIEW, Path("src/mi-platform-v4/mi-platform-v4-storage.xml")):
            assert f'data-version="{version}"' in (copy / path).read_text("utf8")


if __name__ == "__main__":
    if not os.environ.get("MI_SKIP_STAMP_CHECK"):
        check_stamp()
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        check(browser)
        browser.close()
    print("OK")

