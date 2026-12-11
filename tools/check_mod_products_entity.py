"""제품 경로의 실제 매크로에서 전환, 사본 재사용, 인라인 편집, 원본 복귀를 검사한다."""
import json
from copy import deepcopy
from statistics import median

from playwright.sync_api import Error, expect, sync_playwright

from check_mod_entity import fixture_for
from check_mod_perf import fixture, settled, STORAGE, PROBE, SWITCH
from check_mod_steppages import CopyPages
from check_products import open_macro


WRITE = [{"operation": "update", "targetType": "page"}]


def product_pages(server):
    return {p["id"]: p for p in server.pages.values() if p["title"].startswith("MI 제품 · ")}


def verify(browser):
    """옛 앱 페이지 조각(v2) → 제품 페이지(v3) 자동 전환, 편집 유지, 가져오기, 동시 편집, 복원, 원본 사용."""
    props = fixture(2, 3)
    props["mi.data.idx"]["value"]["prods"][1].update(id="P0", source="PKG")
    props["mi.data.idx"]["value"]["prods"][1]["details"][0].update(plan="계획 B", link="https://example.com/plan")
    step = props["mi.data.p.p0.sample.0"]["value"]["s"][0]
    step.update(ppid=["합성 A", "합성 B"], eqp="합성 장비", link="https://example.com/spec", custom={"추가": [3, 1]})
    original = deepcopy(props)
    server = fixture_for(browser, props)
    copies = CopyPages()
    copies.pages = server.pages
    # 두 번째 제품 페이지 생성이 실패한 상태에서 편집기를 연 채로 자동 재개한다.
    server.fault = lambda m, p, k, d: 503 if m == "POST" and isinstance(d, dict) and " · p1 · " in d.get("title", "") else None
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE, copy_pages=copies)
    page.locator('[data-a="go:product/P0"]').first.click()
    cell = page.locator('[data-grid="s0-0"][data-field="name"]')
    cell.click()
    editor = page.locator(".grid-input")
    editor.fill("전환 중 편집")
    page.wait_for_function("MI_STORE.s.productMigration?.includes('503')", timeout=15000)
    assert props["mi.data.idx"] == original["mi.data.idx"]
    expect(editor).to_be_focused()
    # 옮긴 조각을 다시 읽어 값이 다르면 공개하지 않는다.
    tampered = []
    def tamper(route):
        if route.request.method == "GET" and "/content/101/" not in route.request.url and not tampered:
            tampered.append(route.request.url)
            return route.fulfill(json={"key": "x", "version": {"number": 1}, "value": {"s": []}})
        route.fallback()
    page.route("**/property/mi.data.p.p0.*", tamper)
    server.fault = None
    page.wait_for_function("MI_STORE.s.productMigration?.includes('값 검증 실패')", timeout=15000)
    assert props["mi.data.idx"] == original["mi.data.idx"]
    page.wait_for_function("MI_STORE.s.productMigration==='제품 페이지 전환 완료'", timeout=30000)
    expect(editor).to_have_value("전환 중 편집")
    expect(editor).to_be_focused()
    idx = props["mi.data.idx"]["value"]
    assert idx["v"] == 3 and all(p.get("page") for p in idx["prods"]), idx
    pages = product_pages(server)
    assert len(pages) == 2, [p["title"] for p in server.pages.values()]
    assert {p["ancestors"][-1]["id"] for p in pages.values()} == {idx["list"]}
    # 페이지는 목록 1 + 제품 2. 스텝 페이지는 만들지 않는다.
    assert len(server.pages) == 3, [p["title"] for p in server.pages.values()]
    # 앱 페이지의 옛 조각은 지우고, 원본은 제품 페이지 속성에 있다.
    assert not [k for k in props if k.startswith("mi.data.p.")]
    p0 = idx["prods"][0]["page"]
    assert server.properties[p0]["mi.prod"]["value"]["chunks"] == idx["prods"][0]["chunks"]
    listing = server.pages[idx["list"]]["body"]["storage"]["value"]
    assert 'ac:name="detailssummary"' in listing and "mi-product" in listing
    html = server.pages[p0]["body"]["storage"]["value"]
    assert all(v in html for v in ["details", "STEP DESC", "EQP TYPE", "합성 A", "합성 B", 'href="https://example.com/spec"', "추가 필드", "읽기용 사본"]), html[:3000]
    assert all(v in html for v in ["details", "STEP DESC", "EQP TYPE", "합성 A", "합성 B", 'href="https://example.com/spec"', "추가 필드", "읽기용 사본"])
    assert any(l["name"] == "mi-product" for l in server.pages[p0]["metadata"]["labels"]["results"])
    editor.press("Enter")
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('mi4.productDraft.'))")
    page.evaluate("MI_PRODUCT_PAGES.flushAll()")
    head = server.properties[p0]["mi.prod"]["value"]
    assert len(head["gens"]) == 1 and head["chunks"] != head["gens"][0]["chunks"], head
    assert "전환 중 편집" in server.pages[p0]["body"]["storage"]["value"]
    page.reload()
    page.locator('[data-a="go:product/P0"]').first.click()
    expect(cell).to_have_text("전환 중 편집")
    data = page.evaluate("MI_IMPORT.load(MI_STORE)")
    assert data["prods"][0]["steps"][0]["custom"] == step["custom"]
    pkg = data["prods"][1]
    assert pkg["source"] == "PKG" and pkg["details"][0]["plan"] == "계획 B" and "page" not in pkg
    assert [s["key"] for s in pkg["steps"]] == ["s1-0", "s1-1", "s1-2"]
    # 실제 대량 입력기: 페이지를 새로 만들지 않는다.
    before_pages = len(server.pages)
    page.locator('[data-a="imp"]').last.click()
    page.locator("#mi-imp-ta").fill("제품\t상세\tSTEP\tSTEP DESC\tPPID\tPPID\nP0\t합성 상세\tX1\t검사 X\tA\tB\nP0\t합성 상세\tX2\t검사 Y\tC\tD")
    page.locator('[data-a="impnext"]').click()
    page.locator("#mi-imp-go").click()
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('mi4.productDraft.'))")
    added = page.evaluate("MI_IMPORT.load(MI_STORE).then(d=>d.prods[0].steps.slice(-2))")
    assert [(r["r"][0], r["ppid"]) for r in added] == [("X1", ["A", "B"]), ("X2", ["C", "D"])]
    assert len(server.pages) == before_pages
    peer, _, peer_errors, _ = open_macro(browser, STORAGE, props, account="peer", operations=WRITE)
    peer.locator('[data-a="go:product/P0"]').first.click()
    page.evaluate("""async()=>{
      window.ordered=await MI_IMPORT.load(MI_STORE);
      ordered.prods[0].steps.reverse();
    }""")
    peer.evaluate("""async()=>{
      const d=await MI_IMPORT.load(MI_STORE); d.prods[0].steps[1].eqp='동시 수정';
      await MI_IMPORT.save(MI_STORE,d);
    }""")
    merged = page.evaluate("MI_IMPORT.save(MI_STORE,ordered)")
    assert merged["prods"][0]["steps"][0]["r"][0] == "X2"
    assert next(s for s in merged["prods"][0]["steps"] if s["key"] == "s0-1")["eqp"] == "동시 수정"
    restored = page.evaluate("""async()=>{
      const d=await MI_IMPORT.load(MI_STORE);
      const ix=d.prods[0].steps.findIndex(s=>s.key==='s0-1');
      d.prods[0].steps.splice(ix,1);
      await MI_IMPORT.save(MI_STORE,d);
      await MI_IMPORT.migration(MI_STORE).restore('s:p0/s0-1');
      return (await MI_IMPORT.load(MI_STORE)).prods[0].steps;
    }""")
    assert restored == merged["prods"][0]["steps"] and not peer_errors
    peer.close()
    # Confluence 본문을 직접 고치면 다음 저장 때 앱 값으로 다시 그리고 알린다(이전 내용은 페이지 기록).
    page.evaluate("MI_PRODUCT_PAGES.flushAll()")
    server.pages[p0]["body"]["storage"]["value"] = "<p>손으로 고친 본문</p>"
    server.pages[p0]["version"]["number"] += 1
    page.evaluate("""async()=>{const d=await MI_IMPORT.load(MI_STORE);d.prods[0].steps[0].r[9]='본문 다시';await MI_IMPORT.save(MI_STORE,d);await MI_PRODUCT_PAGES.flushAll();}""")
    assert "손으로 고친 본문" not in server.pages[p0]["body"]["storage"]["value"]
    assert "직접 수정" in page.evaluate("MI_STORE.s.productMigration")
    # 전환 전 원본 사용: 지금 값을 앱 페이지(v2)에 다시 써서 고정한다. 전환 후 편집을 잃지 않는다.
    current = page.evaluate("MI_IMPORT.load(MI_STORE)")
    page.evaluate("MI_IMPORT.migration(MI_STORE).rollback()")
    idx = props["mi.data.idx"]["value"]
    assert idx["retained"] and idx["v"] == 2 and not any(p.get("page") for p in idx["prods"]), idx
    page.reload()
    page.locator('[data-a="go:product/P0"]').first.click()
    expect(cell).to_have_text(next(x for x in current["prods"][0]["steps"] if x["key"] == "s0-0")["r"][1])
    page.wait_for_timeout(1000)
    cell.click()
    editor.fill("원본 복귀 후 수정")
    editor.press("Enter")
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('mi4.productDraft.'))")
    page.reload()
    expect(cell).to_have_text("원본 복귀 후 수정")
    page.wait_for_timeout(1000)
    assert props["mi.data.idx"]["value"]["retained"] and props["mi.data.idx"]["value"]["v"] == 2
    assert not errors, errors
    page.close()


def verify_racing_edit(browser):
    props = fixture(1, 3)
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE)
    publication = []
    def hold(route):
        data = route.request.post_data_json or {}
        if not publication and data.get("value", {}).get("v") == 3:
            publication.append(route)
        else:
            route.fallback()
    page.route("**/property/mi.data.idx", hold)
    page.wait_for_event("request", predicate=lambda r: r.method == "PUT" and r.url.endswith("/mi.data.idx"))
    page.locator('[data-a="go:product/P0"]').first.click()
    page.locator('[data-grid="s0-0"][data-field="name"]').click()
    editor = page.locator(".grid-input")
    editor.fill("공개 직전 저장")
    with page.expect_response(lambda r: r.request.method == "PUT" and r.url.endswith("/mi.data.idx")):
        editor.press("Enter")
    assert props["mi.data.idx"]["version"]["number"] == 2
    changed = deepcopy(props["mi.data.idx"]["value"])
    publication[0].fulfill(status=409, json={})
    page.wait_for_function("MI_STORE.s.productMigration==='제품 페이지 전환 완료'", timeout=30000)
    assert props["mi.data.idx"]["value"]["v"] == 3 and changed.get("v") == 2
    assert page.evaluate("MI_IMPORT.load(MI_STORE).then(d=>d.prods[0].steps[0].r[1])") == "공개 직전 저장"
    # 실패한 시도에서 만든 제품 페이지를 다시 쓴다(중복 생성 없음).
    assert len(product_pages(fixture_for(browser, props))) == 1
    assert not errors, errors
    page.close()


def verify_full_manifest(browser):
    """목록이 32KB 한도에 가까우면 제품 페이지로 옮기지 않고, 페이지도 만들지 않는다."""
    props = fixture(1, 1)
    head = props["mi.data.idx"]["value"]
    head["extension"] = ""
    head["extension"] = "x" * (32768 - len(json.dumps(head, ensure_ascii=False, separators=(",", ":")).encode()))
    server = fixture_for(browser, props)
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE)
    page.wait_for_function("MI_STORE.s.productMigration?.includes('32KB')", timeout=20000)
    before = props["mi.data.idx"]["version"]["number"]
    page.wait_for_timeout(2500)
    assert props["mi.data.idx"]["value"] == head and props["mi.data.idx"]["version"]["number"] == before
    assert not server.pages and not errors, errors
    page.close()


def verify_large(browser):
    props = fixture(5, 300)
    server = fixture_for(browser, props)
    server.page_limit = 200
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE)
    page.wait_for_function("MI_STORE.s.productMigration==='제품 페이지 전환 완료'", timeout=240000)
    idx = props["mi.data.idx"]["value"]
    assert idx["v"] == 3 and len(idx["prods"]) == 5
    assert len(server.pages) == 6, len(server.pages)  # 목록 1 + 제품 5 (스텝 1,500개에 페이지 0)
    assert not errors, errors
    page.close()
    cold_runs, warm_runs, first_visits, revisits = [], [], [], []
    for run in range(3):
        page, _, errors, _ = open_macro(browser, STORAGE, props, init_script=PROBE)
        cold_runs.append(settled(page))
        page.reload()
        warm_runs.append(settled(page))
        start = page.evaluate("metrics.calls.length")
        switches = [page.evaluate(SWITCH, f"product/P{i}") for _ in range(2) for i in range(5)]
        assert page.evaluate("metrics.calls.length") == start
        assert max(s[2] for s in switches) < 55 and not errors, errors
        first_visits.extend(s[0] for s in switches[:5])
        revisits.extend(s[0] for s in switches[5:])
        if run < 2:
            page.close()
    cold, warm = median(t for t, _ in cold_runs), median(t for t, _ in warm_runs)
    cold_calls, warm_calls = max(n for _, n in cold_runs), max(n for _, n in warm_runs)
    first, repeat = median(first_visits), median(revisits)
    print(f"5x300 product pages cold {cold:.0f}ms/{cold_calls} REST, warm {warm:.0f}ms/{warm_calls} REST, "
          f"first/revisit {first:.1f}/{repeat:.1f}ms, navigation REST 0", flush=True)
    assert cold_calls <= 16 and warm_calls <= 6
    assert cold <= 850 and warm <= 250 and max(first, repeat) <= 50, (cold_runs, warm_runs, first, repeat)
    def heads():
        return {p["key"]: server.properties[p["page"]]["mi.prod"]["value"]["chunks"] for p in props["mi.data.idx"]["value"]["prods"]}
    before = heads()
    tsv = ["제품\t상세\tSTEP\tSTEP DESC"]
    for i in range(300):
        name = "일괄 수정" if i == 150 else f"합성 공정 {i}"
        tsv.append(f"P0\t합성 상세\tS{i:03}\t{name}")
    pages = len(server.pages)
    calls = len(server.calls)
    page.locator('[data-a="imp"]').last.click()
    page.locator("#mi-imp-ta").fill("\n".join(tsv))
    page.locator('[data-a="impnext"]').click()
    page.locator("#mi-imp-go").click()
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('mi4.productDraft.'))", timeout=30000)
    page.evaluate("MI_PRODUCT_PAGES.flushAll()")
    after = heads()
    # 바뀐 제품(P0)의 바뀐 조각만 다시 쓴다. 페이지는 새로 만들지 않는다.
    assert [k for k in after if before[k] != after[k]] == ["p0"] and len(server.pages) == pages and not errors, errors
    assert len(set(after["p0"]) - set(before["p0"])) == 1, (before["p0"], after["p0"])
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(channel="chrome")
        except Error:
            browser = pw.chromium.launch()
        verify(browser)
        verify_racing_edit(browser)
        verify_full_manifest(browser)
        verify_large(browser)
        browser.close()
