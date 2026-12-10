"""Measure the shipped HTMLs in temporary browser profiles. Requires Playwright and Edge."""
import argparse
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path
import platform
from statistics import median
from threading import Thread
from time import perf_counter

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
VIEW = {"width": 1440, "height": 900}
EDIT = '#editor [contenteditable="true"]'
STARTUP = """
(() => {
  function detect() {
    const editor = document.querySelector('#editor [contenteditable="true"]');
    if (editor?.isContentEditable && editor.getBoundingClientRect().width > 0) {
      requestAnimationFrame(() => {window.__benchReady = performance.now();});
    } else requestAnimationFrame(detect);
  }
  requestAnimationFrame(detect);
})();
"""
# Measure inside Chromium, starting at capture of the actual input or click. Check correct
# content and geometry, then wait a frame so DOM insertion does not stand in for rendering.
ARM = """
({event,source,result,contains}) => {
  window.__latency = new Promise(resolve => {
    function start(e) {
      if (!e.isTrusted || !e.target.closest(source)) return;
      document.removeEventListener(event,start,true);
      const began = performance.now();
      function detect() {
        const el=document.querySelector(result);
        if(el && el.getBoundingClientRect().width>0 && el.textContent.includes(contains)) {
          requestAnimationFrame(()=>resolve(performance.now()-began));
        } else if(performance.now()-began > 5000) resolve(-1);
        else requestAnimationFrame(detect);
      }
      requestAnimationFrame(detect);
    }
    document.addEventListener(event,start,true);
  });
}
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def stats(samples):
    values = sorted(samples)
    return {"n": len(values), "median_ms": round(median(values), 1),
            "p95_ms": round(values[math.ceil(len(values) * .95) - 1], 1),
            "max_ms": round(values[-1], 1)}


def cpu_model():
    if platform.system() == "Windows":
        import winreg
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,
                            r"HARDWARE\DESCRIPTION\System\CentralProcessor\0") as key:
            return winreg.QueryValueEx(key, "ProcessorNameString")[0].strip()
    return platform.processor() or platform.machine()


def open_note(page, number):
    page.keyboard.press("Control+k")
    page.locator("#query").fill(f"bench-{number}")
    page.locator(f'#results [data-id="bench-{number}"]').click()
    page.locator(EDIT).first.wait_for()
    assert number in page.locator(EDIT).first.inner_text()


def seed(playwright, channel, url):
    browser = playwright.chromium.launch(channel=channel)
    try:
        context = browser.new_context(viewport=VIEW)
        page = context.new_page()
        page.goto(url)
        page.locator("[data-a=notes]").first.wait_for()
        count = page.evaluate("""() => {
          const s=GPTDomain.open({scope:'standalone-demo-v1'});
          s.installBenchmark(4998);
          const n=s.list('Note').length;s.close();return n;
        }""")
        assert count == 5000
        page.reload()
        open_note(page, "4997")
        open_note(page, "4998")
        return context.storage_state()
    finally:
        browser.close()


def ready_time(page):
    page.wait_for_function("Number.isFinite(window.__benchReady)")
    return page.evaluate("window.__benchReady")


def measure_ui(playwright, channel, url, persisted):
    cold, warm, switches, queries = [], [], [], []
    for run in range(3):
        browser = playwright.chromium.launch(channel=channel)
        try:
            context = browser.new_context(storage_state=persisted, viewport=VIEW)
            context.add_init_script(STARTUP)
            page = context.new_page()
            page.goto(url)
            cold.append(ready_time(page))
            for _ in range(3):
                page.reload()
                warm.append(ready_time(page))
            if run:
                continue
            for i in range(32):
                number = "4997" if i % 2 == 0 else "4998"
                tab = f'.doc-tab[data-id="bench-{number}"]'
                page.evaluate(ARM, dict(event="click", source=tab, result=EDIT, contains=number))
                page.locator(tab).click()
                switches.append(page.evaluate("window.__latency"))

                target = str(4700 + i)
                page.keyboard.press("Control+k")
                page.locator("#query").wait_for()
                page.evaluate(ARM, dict(event="input", source="#query",
                                        result=f'#results [data-id="bench-{target}"]', contains=target))
                page.locator("#query").fill("표본 " + target)
                queries.append(page.evaluate("window.__latency"))
                page.locator('#dialog [data-a="close"]').click()
            assert min(switches + queries) >= 0, "Target failed to render"
        finally:
            browser.close()
    return {"cold_start": stats(cold), "warm_start": stats(warm),
            "warm_switch": stats(switches), "search": stats(queries)}


def compare(playwright, channel, base):
    results = {}
    browser = playwright.chromium.launch(channel=channel)
    try:
        for track, file, query, notes, operations, editor in [
            ("gptv01", "/gptv1/preview/index.html", "#query", '[data-a="notes"]',
             '[data-a="ops"]', EDIT),
            ("opus_v4_1", "/preview/mi-platform-v4-mockup.html", "#mi-pq",
             '[data-a="go:notes"]', '[data-a="go:today"]', ".jt"),
        ]:
            context = browser.new_context(viewport=VIEW)
            page = context.new_page()
            page.goto(base + file)
            page.locator(notes).first.click()
            page.locator(editor).first.wait_for()
            began = perf_counter()
            page.keyboard.press("Control+k")
            page.locator(query).fill("I-0409")
            page.locator(query).press("Enter")
            page.wait_for_function("() => !document.querySelector('dialog[open],#mi-pal.on')")
            visible = page.locator("body").inner_text()
            results[track] = {"incident_from_notes": {
                "complete": all(text in visible for text in ("C-0052", "PRP v4")),
                "elapsed_automation_ms": round(1000 * (perf_counter() - began)),
                "clicks": 0, "shortcuts": ["Ctrl+K", "Enter"], "query_inputs": 1}}
            context.close()

            for wait in (0, 400):
                context = browser.new_context(viewport=VIEW)
                page = context.new_page()
                page.goto(base + file)
                page.locator(notes).first.click()
                editable = page.locator(editor).first
                began = perf_counter()
                editable.click()
                marker = "SYNTHETIC-REOPEN-042"
                page.keyboard.insert_text(marker)
                page.locator(operations).first.click()
                if wait:
                    page.wait_for_timeout(wait)  # Deliberate delayed-reload control.
                page.reload()
                page.locator(notes).first.click()
                text = page.locator(editor).first.inner_text()
                key = "edit_switch_reload_reopen" if not wait else "delayed_400ms_control"
                results[track][key] = {
                    "complete": marker in text, "elapsed_automation_ms": round(1000 * (perf_counter() - began)),
                    "clicks": 3, "bulk_text_inputs": 1, "reloads": 1, "delay_ms": wait}
                context.close()
    finally:
        browser.close()
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel", default="msedge")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    http = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    Thread(target=http.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{http.server_port}"
    try:
        with sync_playwright() as p:
            version_probe = p.chromium.launch(channel=args.channel)
            version = version_probe.version
            version_probe.close()
            url = base + "/gptv1/preview/index.html"
            state = seed(p, args.channel, url)
            result = {"environment": {"cpu": cpu_model(), "os": platform.system(),
                        "browser": f"{args.channel} {version}", "viewport": VIEW, "headless": True},
                      "pages": 5000, "metrics": measure_ui(p, args.channel, url, state),
                      "baseline_comparison": compare(p, args.channel, base)}
            result["artifacts_sha256"] = {file: sha256((ROOT / file).read_bytes()).hexdigest()
                                          for file in ["gptv1/preview/index.html", "preview/mi-platform-v4-mockup.html"]}
            result["targets_met"] = {metric: result["metrics"][metric]["p95_ms"] <= target
                                     for metric, target in [("warm_start", 2000), ("warm_switch", 100), ("search", 150)]}
    finally:
        http.shutdown()
        http.server_close()
    output = json.dumps(result, ensure_ascii=False, indent=2)
    print(output)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
