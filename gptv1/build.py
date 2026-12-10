"""Build the offline page and the Confluence Server/DC HTML macro from the same UI."""
from pathlib import Path
import html
import json
import re
import sys

ROOT = Path(__file__).resolve().parent


def assets():
    scripts, styles = [], []
    for module in ("domain", "editor", "publish", "ui"):
        folder = ROOT / module
        manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
        for key, target in (("scripts", scripts), ("styles", styles)):
            for name in manifest.get(key, []):
                target.append((folder / name).read_text(encoding="utf-8"))
    return scripts, styles


def build():
    scripts, styles = assets()
    # A raw HTML end tag in an upstream JS string must not terminate its script.
    script = "\n".join("<script>\n" + re.sub(r"</script", r"<\\/script", s, flags=re.I) +
                       "\n</script>" for s in scripts)
    page = (ROOT / "ui" / "index.html").read_text(encoding="utf-8")
    page = page.replace("<!-- STYLE -->", "<style>\n" + "\n".join(styles) + "\n</style>")
    page = page.replace("<!-- SCRIPT -->", script)
    embedded = page.replace('<html lang="ko">', '<html lang="ko" data-host="confluence">', 1)
    frame = ('<iframe title="Meridian GPTv1 업무 공간" style="display:block;width:100%;'
             'height:88vh;min-height:580px;border:0" srcdoc="' +
             html.escape(embedded, quote=True) + '"></iframe>')
    macro = ('<ac:structured-macro xmlns:ac="http://atlassian.com/content" ac:name="html">'
             '<ac:plain-text-body><![CDATA[' + frame.replace("]]>", "]]]]><![CDATA[>") +
             ']]></ac:plain-text-body></ac:structured-macro>\n')
    return {"index.html": page, "confluence-storage.xml": macro}


if __name__ == "__main__":
    for filename, content in build().items():
        path = ROOT / "preview" / filename
        if "--check" in sys.argv:
            if path.read_text(encoding="utf-8") != content:
                sys.exit(f"Outdated {filename}")
        else:
            path.parent.mkdir(exist_ok=True)
            path.write_text(content, encoding="utf-8", newline="\n")
        print(filename, len(content.encode("utf-8")), "bytes")
