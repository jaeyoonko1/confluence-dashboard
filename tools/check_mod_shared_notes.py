"""공유 표시, 두 사용자의 읽기·복사·공유 해제와 분할 속성 충돌을 검사한다."""
import json

from playwright.sync_api import Error, expect, sync_playwright

from check_mod_notes2 import PREVIEW


def check(browser):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    url = "https://notes.example.test/?plain=1#/notes/sample"
    context.route("https://notes.example.test/**", lambda route: route.fulfill(
        content_type="text/html; charset=utf-8", body=PREVIEW.read_bytes()))
    author = context.new_page()
    reader = context.new_page()
    reader.clock.install()
    for page in (author, reader):
        page.goto(url)
    author.evaluate("""() => {
      MI_STORE.s.user='합성 작성자';
      MI_STORE.applyNotes({noteTree:JSON.stringify([
        {id:'sample',title:'합성 공개',parent:''},{id:'private',title:'합성 비공개',parent:''}]),
        jr:JSON.stringify({sample:[{t:'공개 본문',rich:'<b>공개 본문</b><iframe></iframe>'}],private:[{t:'비공개 본문'}]})});
    }""")
    reader.evaluate("""async () => {
      MI_STORE.s.user='합성 독자';
      const mi=await (await navigator.storage.getDirectory()).getDirectoryHandle('MI',{create:true});
      window.showDirectoryPicker=async()=>mi;
      window.sharedFile=async()=>await (await (await mi.getDirectoryHandle('공유'))
        .getDirectoryHandle('합성 작성자')).getFileHandle('합성 공개.md');
    }""")
    author.locator('[data-node="sample"] [data-obs="source"]').click()
    author.locator('[data-sh="toggle"]').click()
    expect(author.locator('[data-node="sample"] small')).to_have_text("공유")

    def listing():
        reader.locator('[data-sh="list"]').click()
        return reader.locator('[data-sh-list]')

    expect(listing().locator(".rw")).to_have_count(1)
    reader.get_by_label("사람·제목 검색").fill("비공개")
    expect(reader.locator("[data-sh-list] .rw")).to_have_count(0)
    reader.get_by_label("사람·제목 검색").fill("작성자")
    reader.locator('[data-sh="read"]').click()
    expect(reader.locator(".modal.on strong")).to_have_text("공개 본문")
    expect(reader.locator(".modal.on iframe,.modal.on [contenteditable]")).to_have_count(0)
    reader.locator('.modal.on [data-a="closemodal"]').click()
    listing()
    reader.locator('[data-sh="vault"]').click()
    expect(reader.locator(".toast")).to_contain_text("내 볼트에 저장했어요")
    assert "공개 본문" in reader.evaluate("async()=>(await (await sharedFile()).getFile()).text()")
    reader.locator('[data-sh="copy"]').click()
    expect(reader.locator(".nmain")).to_contain_text("from: 합성 작성자/sample")
    reader.locator(".jr .jt").first.fill("독자 수정")
    expect(author.locator(".jr .jt").first).to_have_text("공개 본문")
    author.locator(".jr .jt").first.fill("작성자 수정")
    expect(author.locator(".jr .jt").first).to_have_text("작성자 수정")
    author.wait_for_function("""() => JSON.parse(localStorage.getItem(
      'mi-shared:'+location.pathname+':true')).items[0].rows[0].t==='작성자 수정'""")
    reader.evaluate("""async()=>{const w=await (await sharedFile()).createWritable();
      await w.write('볼트 편집');await w.close();}""")
    reader.clock.fast_forward(61000)
    reader.wait_for_function("async()=>(await (await (await sharedFile()).getFile()).text()).includes('작성자 수정')")
    assert reader.evaluate("""async()=>{
      let dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('MI');
      for(const name of ['보관',new Date().toLocaleDateString('sv-SE'),'공유','합성 작성자'])dir=await dir.getDirectoryHandle(name);
      return (await (await dir.getFileHandle('합성 공개.md')).getFile()).text();
    }""") == "볼트 편집"
    listing()
    reader.locator('.modal.on [data-a="closemodal"]').click()
    reader.locator('[data-sh="again"]').click()
    expect(reader.locator(".jr .jt").first).to_have_text("작성자 수정")
    author.locator('[data-node="sample"] [data-obs="source"]').click()
    author.locator('[data-sh="toggle"]').click()
    expect(author.locator('[data-node="sample"] small')).to_have_count(0)
    expect(listing()).to_have_text("공유된 노트가 없어요")
    expect(reader.locator("[data-sh-status]")).to_have_text("원본 공유가 꺼졌어요")
    expect(reader.locator(".jr .jt").first).to_have_text("작성자 수정")
    reader.evaluate("""() => {
      const key='mi-shared:'+location.pathname+':true',v=JSON.parse(localStorage.getItem(key));
      v.items.push({author:'../../합성',title:'../A/B',id:'traversal',section:'합성',updated:'2030-02-03',
        rows:[{t:'경로 검사'}]});localStorage.setItem(key,JSON.stringify(v));
    }""")
    reader.locator('.modal.on [data-a="closemodal"]').click()
    listing()
    reader.locator('[data-sh="vault"]').click()
    reader.wait_for_function("""async() => {
      const root=await navigator.storage.getDirectory(),mi=await root.getDirectoryHandle('MI');
      const shared=await mi.getDirectoryHandle('공유');
      try{const dir=await shared.getDirectoryHandle('합성'),file=await dir.getFileHandle('AB.md');
        return (await (await file.getFile()).text()).includes('경로 검사');
      }catch(e){if(e.name==='NotFoundError')return false;throw e;}
    }""")
    context.close()


def check_packed(browser):
    page = browser.new_page()
    props = {}
    race = []
    key = "mi.notes.shared"
    other = {"author": "다른 작성자", "id": "other", "section": "합성", "title": "합성",
             "updated": "2030-01-01T00:00:00Z", "rows": []}

    def route(request):
        req = request.request
        if "/rest/" not in req.url:
            return request.fulfill(content_type="text/html; charset=utf-8", body=PREVIEW.read_bytes())
        prop = req.url.rsplit("/", 1)[-1]
        if req.method == "GET":
            item = props.get(prop)
            return request.fulfill(status=200 if item else 404, json=item or {})
        if req.method == "DELETE":
            props.pop(prop)
            return request.fulfill(status=204)
        data = req.post_data_json
        prop = data["key"]
        assert prop == key or prop.startswith(key + ".")
        assert len(json.dumps(data["value"], ensure_ascii=False).encode()) <= 32768
        if prop == key and not race:
            props[key] = {"version": {"number": 1}, "value": [other]}
            race.append(True)
            return request.fulfill(status=409, json={})
        n = props.get(prop, {}).get("version", {}).get("number", 0) + 1
        assert data.get("version", {"number": 1})["number"] == n
        props[prop] = {"version": {"number": n}, "value": data["value"]}
        request.fulfill(json=props[prop])

    page.route("**/*", route)
    page.goto("https://notes.example.test/?plain=1")
    page.evaluate("""() => {
      Object.assign(MI_STORE.s,{mode:'online',user:'합성 계정',pid:'101'});
      const host=document.createElement('div'),tree=[
        {id:'section',parent:'',title:'공유 섹션'}, {id:'child',parent:'section',title:'하위'},
        {id:'private',parent:'',title:'비공개'}];
      const body={child:[{t:'합성'.repeat(12000)}]};
      const api=MI_SHARED.bind({host,store:MI_STORE,hosted:true,ready:()=>true,
        tree:()=>tree,ordered:()=>tree,journal:()=>body,save:()=>api.changed(),
        error:e=>window.failure=e.message,render:()=>window.finished=true,close:()=>{}});
      host.innerHTML=api.menu('section');
      host.querySelector('[data-sh="section"]').click();
    }""")
    page.wait_for_function("window.finished||window.failure")
    assert page.evaluate("window.finished")
    manifest = props[key]["value"]
    assert manifest["parts"] > 1 and race
    items = json.loads("".join(props[f"{key}.{manifest['generation']}.{i}"]["value"]
                               for i in range(manifest["parts"])))
    assert {x["id"] for x in items} == {"section", "child", "other"}
    assert other in items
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
        check_packed(browser)
        browser.close()
    print("shared notes OK")
