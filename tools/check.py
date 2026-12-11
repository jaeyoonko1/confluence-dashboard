"""MI v4 커밋 전 검사. python tools/check.py 로 실행한다."""
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import Error, sync_playwright
from check_journal import check_editor, check_journal
from check_products import check_products
from check_inhouse import check_inhouse
from check_boot import check_boot

ROOT = Path(__file__).resolve().parents[1]
SRC = Path("src/mi-platform-v4")
PREVIEW = Path("preview/mi-platform-v4-mockup.html")
BUILD = Path("tools/build-v4.py")
OUTPUTS = (SRC / "mi-platform-v4-storage.xml", PREVIEW)


def run(command, cwd):
    result = subprocess.run(command, cwd=cwd, capture_output=True)
    if result.returncode:
        detail = (result.stdout + result.stderr).decode("utf-8", errors="replace")
        raise RuntimeError(f"{' '.join(map(str, command))} 실패\n{detail.strip()}")
    return result.stdout


def check_build():
    with TemporaryDirectory() as directory:
        temp = Path(directory)
        shutil.copytree(ROOT / SRC, temp / SRC)
        (temp / BUILD.parent).mkdir()
        shutil.copy2(ROOT / BUILD, temp / BUILD)
        (temp / PREVIEW.parent).mkdir()
        (temp / OUTPUTS[0]).unlink(missing_ok=True)
        run([sys.executable, BUILD], temp)
        for path in OUTPUTS:
            if (ROOT / path).read_text("utf-8") != (temp / path).read_text("utf-8"):
                raise RuntimeError(f"생성물이 소스와 일치하지 않습니다: {path}")
        modules = temp / SRC / "modules"
        modules.mkdir(exist_ok=True)
        for name in ("z_probe", "a_probe"):
            (modules / (name + ".js")).write_text("// " + name, encoding="utf-8")
        run([sys.executable, BUILD], temp)
        for path in OUTPUTS:
            body = (temp / path).read_text("utf-8")
            markers = ["var MI_STORE=", "var MI_IMPORT=", "// a_probe", "// z_probe", "var D=MI_DATA;"]
            positions = [body.index(marker) for marker in markers]
            if positions != sorted(positions):
                raise RuntimeError(f"모듈 빌드 순서 오류: {path}")
        for forbidden in ("]]>", "</ScRiPt", "x='&apos;'", "x='&#39;'"):
            (modules / "z_probe.js").write_text(forbidden, encoding="utf-8")
            result = subprocess.run([sys.executable, BUILD], cwd=temp, capture_output=True)
            if not result.returncode or b"z_probe.js" not in result.stderr:
                raise RuntimeError("모듈 인라인 금지 문자열 검사 실패")


def check_preview():
    with sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="chrome")
        except Error as error:
            if "not found" not in str(error).lower() and "doesn't exist" not in str(error).lower():
                raise
            browser = playwright.chromium.launch()
        for query in ("", "?plain=1"):
            url = (ROOT / PREVIEW).as_uri() + query
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            errors = []
            page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))

            def on_console(message):
                if message.type == "error":
                    errors.append(f"console error: {message.text}")

            page.on("console", on_console)
            try:
                page.goto(url)
                page.locator("#mi").wait_for(state="visible", timeout=5000)
            except Error as error:
                errors.append(str(error))
            page.close()
            if errors:
                raise RuntimeError(f"{url}\n" + "\n".join(errors))
        check_journal(browser, ROOT / OUTPUTS[0], ROOT / PREVIEW)
        check_editor(browser, ROOT / OUTPUTS[0])
        check_products(browser, ROOT / OUTPUTS[0])
        check_inhouse(browser, ROOT / OUTPUTS[0])
        check_boot(browser, ROOT / OUTPUTS[0])
        browser.close()


if __name__ == "__main__":
    try:
        for script in sorted((ROOT / SRC).rglob("*.js")):
            run(["node", "--check", script.relative_to(ROOT)], ROOT)
        check_build()
        check_preview()
        for script in sorted((ROOT / "tools").glob("check_mod_*.py")):
            output = run([sys.executable, "-X", "utf8", script.relative_to(ROOT)], ROOT)
            if script.name in {"check_mod_cache.py", "check_mod_perf.py", "check_mod_products_entity.py", "check_mod_storage42.py"}:
                print(output.decode("utf-8").strip().replace("\r\n", "\n"))
    except (OSError, RuntimeError, Error, UnicodeError) as error:
        sys.exit(str(error))
    print("OK")
