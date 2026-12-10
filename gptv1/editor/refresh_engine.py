"""Rebuild the distributable editor from the pinned, public MI_Planner git objects."""
from __future__ import annotations

import argparse
import io
import os
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile

UPSTREAM = "85ee466851ba0e6355b2dce8e0b5d54f2efc500e"
OUT = Path(__file__).resolve().parent
STYLE_MODULES = (
    "contextmenu", "note", "note-excel-chart", "excel-richtext-edit",
    "excel-number-panel", "excel-query", "excel-table-operations",
    "excel-cell-styles", "excel-conditional",
)


def replace_one(text: str, original: str, replacement: str) -> str:
    if text.count(original) != 1:
        raise ValueError(f"Expected one match for {original}")
    return text.replace(original, replacement)


def assemble(checkout: Path, root: Path) -> None:
    archive = subprocess.check_output(
        ["git", "-C", str(checkout), "archive", "--format=zip", UPSTREAM, "web/js", "web/css", "LICENSE"]
    )
    with zipfile.ZipFile(io.BytesIO(archive)) as source:
        source.extractall(root)
    js = root / "web/js"
    note = (js / "note.js").read_text(encoding="utf-8")
    # The upstream route, vault HTTP API, settings loader, wiki suggestions and CSS
    # fetches belong to MI_Planner's host. Keep the independent surface itself.
    note = note.split("export function renderNote(", 1)[0]
    note = re.sub(r"^import .* from \"\./(?:api|wikilinks|hub|ppt|foldstore|note-columns)\.js\";\n", "", note, flags=re.M)
    note = note[:note.index("let current =")] + "let photoDrag = null;\n" + note[note.index("function el("):]
    note = note[:note.index("function loadCss()")] + note[note.index("export function mountEditor("):]
    note = replace_one(note, "  loadCss();", "")
    note = replace_one(note, "  cleanups.push(bindWikiEditor(ed, root));", "")
    note = replace_one(note, 'window.open(link.href, "_blank", "noopener,noreferrer")',
                       'window.GPTEditor.openExternalLink(link.href)')
    note = 'const getFolds = async () => new Set();\nconst setFolds = () => {};\n' + note
    note = replace_one(note, "const schedule = () => {", "const schedule = () => {\n    cfg.draftChanged?.();")
    (js / "note.js").write_text(note, encoding="utf-8")
    menu_path = js / "note-menu.js"
    menu = replace_one(menu_path.read_text(encoding="utf-8"), 'window.open(live.href, "_blank", "noopener,noreferrer")',
                       'window.GPTEditor.openExternalLink(live.href)')
    menu_path.write_text(menu, encoding="utf-8")

    columns = (js / "note-columns.js").read_text(encoding="utf-8")
    columns = replace_one(columns, "function persistLayout() {", "function persistLayout() {\n    cfg.draftChanged?.();")
    columns = replace_one(columns, "    getMd,\n    syncFrom", "    getMd,\n    getLayout: () => layoutMeta(layout),\n    syncFrom")
    columns = columns.replace("편집 도구 · 첨부", "편집 도구").replace("표 리본 · 첨부", "표 편집 도구")
    (js / "note-columns.js").write_text(columns, encoding="utf-8")
    # Note surfaces use only this preference from the journal editor.
    line = (js / "lineeditor.js").read_text(encoding="utf-8")
    keys = line[line.index("const store ="):line.index("let folded =")]
    (js / "lineeditor.js").write_text(keys.replace("mi.editorKeys", "gptv01.editorKeys"), encoding="utf-8")
    paste = (js / "note-paste.js").read_text(encoding="utf-8")
    paste = replace_one(paste, 'kind === "blob" || kind === "app"', 'kind === "blob"')
    (js / "note-paste.js").write_text(paste, encoding="utf-8")
    for module, loader in (
        ("excel-conditional-view", "mountExcelConditionalStylesheet"),
        ("excel-cell-styles-panel", "mountExcelCellStyles"),
    ):
        path = js / f"{module}.js"
        code = path.read_text(encoding="utf-8")
        start = code.index("export function " + loader + "(")
        end = code.index("\n}", start) + 2
        path.write_text(code[:start] + f"export function {loader}() {{}}" + code[end:], encoding="utf-8")
    (js / "entry.js").write_text(
        "export {mountEditor} from './note.js';\nexport {mountNoteColumns} from './note-columns.js';\n"
        "export {mdToHtml} from './mdconv.js';\n", encoding="utf-8"
    )
    runner = "npx.cmd" if os.name == "nt" else "npx"
    subprocess.run(
        [runner, "--yes", "esbuild@0.25.12", "web/js/entry.js", "--bundle", "--format=iife",
         "--global-name=GPTNoteEngine", "--charset=utf8", "--legal-comments=none",
         "--outfile=" + str(OUT / "mi-engine.js")], cwd=root, check=True
    )
    license_text = (root / "LICENSE").read_text(encoding="utf-8")
    (OUT / "LICENSE-MI_Planner.txt").write_text(license_text, encoding="utf-8", newline="\n")
    style = "\n".join((root / f"web/css/{name}.css").read_text(encoding="utf-8") for name in STYLE_MODULES)
    notice = f"/* MI_Planner @ {UPSTREAM}\n{license_text}*/\n"
    (OUT / "mi-engine.css").write_text(notice + style, encoding="utf-8", newline="\n")
    bundle = OUT / "mi-engine.js"
    bundle.write_text(notice + bundle.read_text(encoding="utf-8"), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path, help="Local public MI_Planner git checkout containing the pinned commit")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        assemble(args.checkout.resolve(), Path(tmp))
