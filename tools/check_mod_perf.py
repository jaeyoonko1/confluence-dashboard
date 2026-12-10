"""실제 매크로를 합성 REST 속성으로 열고 첫 데이터 화면과 탐색 지연을 측정한다."""
import argparse
from pathlib import Path
from statistics import median

from playwright.sync_api import Error, expect, sync_playwright

from check_products import open_macro


STORAGE = Path(__file__).resolve().parents[1] / "src/mi-platform-v4/mi-platform-v4-storage.xml"
PROBE = """(() => {
 const m = window.metrics = {calls: [], pending: 0, last: 0, html: 0, reads: 0, parses: 0};
 const fetchReal = window.fetch;
 window.fetch = async (...args) => {
   m.calls.push(String(args[0])); m.pending++;
   try {
     await new Promise(done => setTimeout(done, 100));
     return await fetchReal(...args);
   } finally { m.last = performance.now(); m.pending--; }
 };
 const get = Storage.prototype.getItem;
 Storage.prototype.getItem = function(key) {
   if (key === 'mi4.data' || String(key).startsWith('mi-product:')) m.reads++;
   return get.call(this, key);
 };
 const parse = JSON.parse;
 JSON.parse = function(raw, reviver) {
   if (typeof raw === 'string' && raw.includes('"prods"')) m.parses++;
   return parse(raw, reviver);
 };
 const html = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
 Object.defineProperty(Element.prototype, 'innerHTML', {...html, set(value) {
   const start = performance.now();
   html.set.call(this, value); m.html += performance.now() - start;
 }});
 function first() {
   const widget = document.querySelector('.wpr[data-a="go:product/P0"]');
   if (!widget || !widget.getBoundingClientRect().height) return requestAnimationFrame(first);
   setTimeout(() => {m.first = performance.now()}, 0);
 }
 requestAnimationFrame(first);
})()"""

SWITCH = """async path => {
 const nav = document.querySelector('.nav [data-a="go:'+path+'"]');
 const m = window.metrics, html = m.html;
 const start = performance.now();
 nav.click();
 await new Promise((done, fail) => {
   function frame() {
     if (performance.now()-start > 5000) return fail(Error('route timed out: '+path));
     const active = document.querySelector('.nav [aria-current="page"]');
     if (active?.dataset.a !== 'go:'+path) return requestAnimationFrame(frame);
     document.querySelector('.content h1').getBoundingClientRect();
     setTimeout(done, 0);
   }
   requestAnimationFrame(frame);
 });
 return [performance.now()-start, m.html-html, document.querySelectorAll('.content tr').length];
}"""


def fixture(products, steps):
    props, manifest = {}, []
    def prop(key, value):
        props[key] = {"value": value, "version": {"number": 1}}
    for p in range(products):
        detail = f"d{p}"
        rows = [{"key": f"s{p}-{i}", "detail": detail,
                 "r": [f"S{i:03}", f"합성 공정 {i}", "검사", "기타", i % 6, "담당", None,
                       "v1", "orange" if i % 11 == 0 else "", ""], "ppid": ["합성-A"]}
                for i in range(steps)]
        chunks = []
        for i in range(0, steps, 150):
            key = f"p{p}.sample.{i}"
            chunks.append(key)
            prop("mi.data.p." + key, {"s": rows[i:i + 150]})
        manifest.append({"id": f"P{p}", "key": f"p{p}", "source": "FAB", "chunks": chunks,
                         "details": [{"key": detail, "name": "합성 상세", "plan": "", "link": ""}]})
    prop("mi.data.idx", {"v": 2, "seq": products*steps, "mods": ["기타"], "prods": manifest})
    return props


def settled(page):
    page.wait_for_function("metrics.first && !metrics.pending && performance.now()-metrics.last > 250")
    return page.evaluate("[metrics.first, metrics.calls.length]")


def layout_time(session):
    metrics = session.send("Performance.getMetrics")["metrics"]
    return 1000 * sum(m["value"] for m in metrics if m["name"] in ("LayoutDuration", "RecalcStyleDuration"))


def measure(browser, products, steps, profile):
    cold, warm, product, screen = [], [], [], []
    writes, rows, first_visits, revisits, traffic, layout = [], [], [], [], [], []
    for _ in range(3):
        page, _, errors, _ = open_macro(browser, STORAGE, fixture(products, steps), init_script=PROBE)
        cold.append(settled(page))
        page.reload()
        warm.append(settled(page))
        start = page.evaluate("[metrics.calls.length, metrics.reads, metrics.parses]")
        session = page.context.new_cdp_session(page)
        session.send("Performance.enable")
        before = layout_time(session)
        for p in range(products * 2):
            duration, html, count = page.evaluate(SWITCH, f"product/P{p % products}")
            product.append(duration)
            (first_visits if p < products else revisits).append(duration)
            writes.append(html)
            rows.append(count)
        layout.append((layout_time(session) - before) / (products * 2))
        session.detach()
        for path in ["overview", "today"] * 3:
            screen.append(page.evaluate(SWITCH, path)[0])
        extra = page.evaluate("start => [metrics.calls.slice(start[0]), metrics.reads-start[1], metrics.parses-start[2]]", start)
        traffic.append(extra)
        if not profile:
            assert extra == [[], 0, 0], extra
            # 연결 응답에 포함한 경로 메타데이터는 별도 모듈 REST 호출을 발생시키지 않는다.
            assert not page.evaluate("metrics.calls.some(url => url.includes('mi.data.p.') || url.includes('/property/mi.module.'))")
        assert not errors, errors
        page.close()
    first, calls = map(median, zip(*cold))
    cached, warm_calls = map(median, zip(*warm))
    print(f"{products}x{steps}: product={median(product):.1f}ms screen={median(screen):.1f}ms "
          f"innerHTML={median(writes):.1f}ms style+layout={median(layout):.1f}ms "
          f"rows={max(rows)} cold={first:.0f}ms/{calls} REST "
          f"cached={cached:.0f}ms/{warm_calls} REST, first product={median(first_visits):.1f}ms "
          f"revisit={median(revisits):.1f}ms navigation REST/reads/parses="
          f"{max(len(x[0]) for x in traffic)}/{max(x[1] for x in traffic)}/{max(x[2] for x in traffic)}", flush=True)
    if not profile:
        assert max(median(product), median(screen)) <= 50
        if (products, steps) == (5, 300):
            assert max(median(first_visits), median(revisits)) <= 50
        assert cached <= 250 and first <= 850
        assert max(n for _, n in warm) <= 6
        assert max(n for _, n in cold) <= 6 + products * ((steps + 149) // 150)
        assert max(rows) < 55


def check_large_grid(browser):
    props = fixture(5, 300)
    page, _, errors, _ = open_macro(browser, STORAGE, props, init_script=PROBE)
    settled(page)
    page.evaluate(SWITCH, "mod-structure")
    add = page.locator('mi-structure [data-cmd="add"]')
    expect(add).to_be_enabled()
    calls = page.evaluate("metrics.calls.length")
    page.evaluate(SWITCH, "requests")
    page.evaluate(SWITCH, "mod-structure")
    expect(add).to_be_enabled()
    assert page.evaluate("metrics.calls.length") == calls
    page.locator('mi-structure [data-cmd="refresh"]').click()
    page.wait_for_function("n => metrics.calls.length > n", arg=calls)
    settled(page)
    expect(add).to_be_enabled()
    page.evaluate(SWITCH, "product/P4")
    page.evaluate("window.savedGrid = document.querySelector('.detail-grid')")
    page.evaluate(SWITCH, "today")
    page.evaluate(SWITCH, "product/P4")
    assert page.evaluate("savedGrid === document.querySelector('.detail-grid')")
    page.locator('.grid-cell').first.focus()
    page.keyboard.press("Control+k")
    page.locator("#mi-pq").fill("S299")
    page.locator(".po").filter(has_text="P4").filter(has_text="S299").click()
    editor = page.locator(".grid-input")
    expect(editor).to_have_value("S299")
    editor.press("Tab")
    editor.fill("조합 중")
    editor.dispatch_event("compositionstart")
    editor.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
    page.locator("[data-window]").evaluate("box => box.scrollTop = 0")
    page.locator('[data-grid="s4-0"][data-field="name"]').wait_for()
    expect(editor).to_be_focused()
    expect(editor).to_have_value("조합 중")
    editor.dispatch_event("compositionend")
    with page.expect_response(lambda r: r.request.method == "PUT" and r.url.endswith("/mi.data.idx")):
        editor.press("Enter")
    page.evaluate(SWITCH, "product/P0")
    page.evaluate(SWITCH, "product/P4")
    page.locator("[data-window]").evaluate("box => box.scrollTop = box.scrollHeight")
    expect(page.locator('[data-grid="s4-299"][data-field="name"]')).to_have_text("조합 중")
    page.locator('[data-a="prodf:risk"]').click()
    expect(page.locator('[data-grid="s4-1"][data-field="code"]')).to_have_count(0)
    expect(page.locator('[data-grid="s4-11"][data-field="code"]')).to_be_visible()
    assert not errors, errors
    page.close()


def check_startup_cache(browser):
    props = fixture(2, 100)
    product = props["mi.data.idx"]["value"]["prods"][0]
    product["details"] = [{"key": f"group{i}", "name": f"합성 상세 {i}"} for i in range(10)]
    steps = props["mi.data.p.p0.sample.0"]["value"]["s"]
    for i, step in enumerate(steps):
        step["detail"] = product["details"][i // 10]["key"]
    script = PROBE + ";localStorage.setItem('mi4.sideClosed','true');"
    page, _, errors, _ = open_macro(browser, STORAGE, props, init_script=script)
    settled(page)
    assert not page.evaluate("metrics.calls.some(url => url.includes('/child/page'))")
    page.evaluate(SWITCH, "requests")
    page.wait_for_function("metrics.calls.some(url => url.includes('/child/page'))")
    props["mi.data.idx"]["version"]["number"] += 1
    props["mi.data.p.p0.sample.0"]["value"]["s"][0]["r"][1] = "서버 수정"
    page.goto("https://example.com/pages/101/#/today")
    page.reload()
    settled(page)
    page.evaluate(SWITCH, "product/P0")
    expect(page.locator('[data-grid="s0-0"][data-field="name"]')).to_have_text("서버 수정")
    assert page.locator("tr[data-step]").count() < len(steps)
    page.locator('[data-grid="group9"][data-field="link"]').click()
    page.locator(".grid-input").press("Tab")
    expect(page.locator(".grid-input")).to_have_value("S090")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", action="store_true", help="상한 적용 전 기준값 측정")
    args = parser.parse_args()
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = pw.chromium.launch()
        for dimensions in [(2, 100), (5, 300)]:
            measure(browser, *dimensions, args.profile)
        if not args.profile:
            check_large_grid(browser)
            check_startup_cache(browser)
        browser.close()
