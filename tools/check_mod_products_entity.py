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


def verify(browser):
    props = fixture(2, 3)
    props["mi.data.idx"]["value"]["prods"][1].update(id="P0", source="PKG")
    props["mi.data.idx"]["value"]["prods"][1]["details"][0].update(plan="계획 B", link="https://example.com/plan")
    step = props["mi.data.p.p0.sample.0"]["value"]["s"][0]
    step.update(ppid=["합성 A", "합성 B"], eqp="합성 장비", link="https://example.com/spec", custom={"추가": [3, 1]})
    original = deepcopy(props)
    server = fixture_for(browser, props)
    copies = CopyPages()
    copies.pages = server.pages
    for pid, parent, title in [("601", "101", "스텝·MI 포인트 · 101"), ("602", "601", "P0 · [MI 101 p0]"),
                               ("603", "602", "이전 이름 · [MI 101 p0 s0-0]")]:
        server.pages[pid] = {"id": pid, "title": title, "ancestors": [{"id": parent}], "version": {"number": 1},
                             "body": {"storage": {"value": "<p>앱에서 자동으로 만드는 읽기용 사본입니다. 수정은 앱에서 해 주세요.</p>"}},
                             "metadata": {"labels": {"results": []}}}
        server.properties[pid] = {}
    # 첫 스텝은 저장됐지만 나머지를 저장하지 못한 상황에서 편집기를 연 채로 자동 재개한다.
    server.fault = lambda m, p, k, d: 503 if m == "POST" and isinstance(d, dict) and "s p0 s0-1" in d.get("title", "") else None
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE, copy_pages=copies)
    page.locator('[data-a="go:product/P0"]').first.click()
    cell = page.locator('[data-grid="s0-0"][data-field="name"]')
    cell.click()
    editor = page.locator(".grid-input")
    editor.fill("전환 중 편집")
    page.wait_for_function("MI_STORE.s.productMigration?.includes('503')", timeout=15000)
    assert props["mi.data.idx"] == original["mi.data.idx"]
    expect(editor).to_be_focused()
    server.fault = None
    saved = server.properties["603"]["mi-entity-2"]["value"]["current"]
    verified = saved["json"]
    saved["json"] = verified.replace("합성 장비", "손상된 값")
    page.wait_for_function("MI_STORE.s.productMigration?.includes('이전 값 검증 실패')", timeout=15000)
    assert props["mi.data.idx"] == original["mi.data.idx"]
    saved["json"] = verified
    page.wait_for_function("MI_STORE.s.productMigration==='제품 전환 완료'", timeout=30000)
    expect(editor).to_have_value("전환 중 편집")
    expect(editor).to_be_focused()
    epoch = props["mi.data.idx"]["value"]["entity"]["epoch"]
    key = "mi-entity-" + epoch
    assert props["mi.entity.legacy.products." + epoch]["value"] == original["mi.data.idx"]["value"]
    for k in original.keys() - {"mi.data.idx"}:
        assert props[k] == original[k]
    assert len(server.pages) == 13, server.pages.keys()  # 11개 항목, 목록, 보존한 예전 루트
    assert server.properties["602"][key]["value"]["id"] == "p:p0"
    assert server.properties["603"][key]["value"]["id"] == "s:p0/s0-0"
    listing = server.pages[props["mi.data.idx"]["value"]["entity"]["list"]]
    assert 'ac:name="detailssummary"' in listing["body"]["storage"]["value"]
    html = server.pages["603"]["body"]["storage"]["value"]
    assert all(v in html for v in ["details", "STEP DESC", "EQP TYPE", "합성 A", "합성 B", 'href="https://example.com/spec"', "추가 필드"])
    def revisions():
        return {pid: values[key]["value"]["rev"] for pid, values in server.properties.items() if key in values}
    before = revisions()
    editor.press("Enter")
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('mi4.productDraft.'))")
    assert [k for k, v in revisions().items() if before[k] != v] == ["603"]
    page.reload()
    page.locator('[data-a="go:product/P0"]').first.click()
    expect(cell).to_have_text("전환 중 편집")
    data = page.evaluate("MI_IMPORT.load(MI_STORE)")
    assert data["prods"][0]["steps"][0]["custom"] == step["custom"]
    pkg = data["prods"][1]
    assert pkg["source"] == "PKG" and pkg["details"][0]["plan"] == "계획 B"
    assert [s["key"] for s in pkg["steps"]] == ["s1-0", "s1-1", "s1-2"]
    # 실제 대량 입력기를 기존 전환 경로에 연결한다.
    page.locator('[data-a="imp"]').last.click()
    page.locator("#mi-imp-ta").fill("제품\t상세\tSTEP\tSTEP DESC\tPPID\tPPID\nP0\t합성 상세\tX1\t검사 X\tA\tB\nP0\t합성 상세\tX2\t검사 Y\tC\tD")
    page.locator('[data-a="impnext"]').click()
    page.locator("#mi-imp-go").click()
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('mi4.productDraft.'))")
    added = page.evaluate("MI_IMPORT.load(MI_STORE).then(d=>d.prods[0].steps.slice(-2))")
    assert [(r["r"][0], r["ppid"]) for r in added] == [("X1", ["A", "B"]), ("X2", ["C", "D"])]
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
    page.evaluate("MI_IMPORT.migration(MI_STORE).rollback()")
    page.reload()
    page.locator('[data-a="go:product/P0"]').first.click()
    expect(cell).to_have_text(step["r"][1])
    page.wait_for_timeout(1000)
    assert props["mi.data.idx"]["value"] == {**original["mi.data.idx"]["value"], "retained": True}
    cell.click()
    editor.fill("원본 복귀 후 수정")
    editor.press("Enter")
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('mi4.productDraft.'))")
    page.reload()
    expect(cell).to_have_text("원본 복귀 후 수정")
    page.wait_for_timeout(1000)
    assert props["mi.data.idx"]["value"]["retained"] and "entity" not in props["mi.data.idx"]["value"]
    assert all(props[k] == original[k] for k in original.keys() - {"mi.data.idx"})
    assert not errors, errors
    page.close()


def verify_racing_edit(browser):
    props = fixture(1, 3)
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE)
    publication = []
    def hold(route):
        data = route.request.post_data_json or {}
        if not publication and data.get("value", {}).get("entity"):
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
    page.wait_for_function("MI_STORE.s.productMigration==='제품 전환 완료'", timeout=30000)
    assert props["mi.entity.legacy.products.3"]["value"] == changed
    assert page.evaluate("MI_IMPORT.load(MI_STORE).then(d=>d.prods[0].steps[0].r[1])") == "공개 직전 저장"
    products = [p for p in fixture_for(browser, props).pages.values() if p["title"].startswith("MI 제품·스텝")]
    assert len(products) == 7, [p["title"] for p in products]
    assert not errors, errors
    page.close()


def verify_full_manifest(browser):
    props = fixture(1, 1)
    head = props["mi.data.idx"]["value"]
    head["extension"] = ""
    head["extension"] = "x" * (32768 - len(json.dumps(head, ensure_ascii=False, separators=(",", ":")).encode()))
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE)
    page.wait_for_function("MI_STORE.s.productMigration==='제품 전환 완료'", timeout=20000)
    page.evaluate("MI_IMPORT.migration(MI_STORE).rollback()")
    assert props["mi.data.idx"]["value"] == head and props["mi.entity.original.products"]["value"] is True
    before = props["mi.data.idx"]["version"]["number"]
    page.reload()
    page.locator('[data-a="go:product/P0"]').first.wait_for()
    page.wait_for_timeout(1200)
    assert props["mi.data.idx"]["version"]["number"] == before and not errors, errors
    page.close()


def verify_large(browser):
    props = fixture(5, 300)
    server = fixture_for(browser, props)
    server.page_limit = 200
    page, _, errors, _ = open_macro(browser, STORAGE, props, operations=WRITE)
    page.wait_for_function("MI_STORE.s.productMigration==='제품 전환 완료'", timeout=240000)
    assert props["mi.data.idx"]["value"]["entity"]["count"] == 1511
    assert len(server.pages) == 1512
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
    print(f"5x300 entity cold {cold:.0f}ms/{cold_calls} REST, warm {warm:.0f}ms/{warm_calls} REST, "
          f"first/revisit {first:.1f}/{repeat:.1f}ms, navigation REST 0", flush=True)
    assert cold_calls <= 16 and warm_calls <= 6
    assert cold <= 850 and warm <= 250 and max(first, repeat) <= 50, (cold_runs, warm_runs, first, repeat)
    head_key = "mi-entity-" + props["mi.data.idx"]["value"]["entity"]["epoch"]
    def step_versions():
        return {h["value"]["id"]: h["value"]["rev"] for v in server.properties.values()
                if (h := v.get(head_key)) and h["value"]["id"].startswith("s:")}
    before = step_versions()
    tsv = ["제품\t상세\tSTEP\tSTEP DESC"]
    for i in range(300):
        name = "일괄 수정" if i == 150 else f"합성 공정 {i}"
        tsv.append(f"P0\t합성 상세\tS{i:03}\t{name}")
    page.locator('[data-a="imp"]').last.click()
    page.locator("#mi-imp-ta").fill("\n".join(tsv))
    page.locator('[data-a="impnext"]').click()
    page.locator("#mi-imp-go").click()
    page.wait_for_function("!Object.keys(localStorage).some(k=>k.startsWith('mi4.productDraft.'))", timeout=30000)
    after = step_versions()
    assert before.keys() == after.keys() and len(after) == 1500
    assert [k for k in after if before[k] != after[k]] == ["s:p0/s0-150"] and not errors, errors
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
