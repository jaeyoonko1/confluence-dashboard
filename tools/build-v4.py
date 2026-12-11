"""MI 플랫폼 v4 목업을 조립합니다 (합성 데이터 · Confluence 안에서는 저장소 연동, 밖에서는 로컬 모드).

src/mi-platform-v4/ 의 style.css + data.js + app.js 를 묶어 두 파일을 만듭니다.
  1) preview/mi-platform-v4-mockup.html        브라우저로 바로 여는 단독 목업
  2) src/mi-platform-v4/mi-platform-v4-storage.xml
     Confluence 페이지 '저장 형식(Storage format)' 편집기에 그대로 붙여 넣는 HTML 매크로 본문

사용: python tools/build-v4.py   (저장소 루트에서)
"""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
src = root / "src/mi-platform-v4"
css = (src / "style.css").read_text(encoding="utf-8")
stamp = src / "version.txt"
version = stamp.read_text(encoding="utf-8").strip() if stamp.exists() else "dev"
if not re.fullmatch(r"dev|\d{4}-\d\d-\d\d \d\d:\d\d", version):
    sys.exit("version.txt 형식 오류")
scripts = [src / name for name in ("boot-start.js", "data.js", "note-rich.js", "notefmt.js", "store.js", "import.js", "entity-store.js", "module-store.js", "module-api.js")]
scripts.extend(sorted((src / "modules").glob("*.js"), key=lambda path: path.name))
scripts.append(src / "app.js")
scripts.append(src / "boot-end.js")
sources = [(path.relative_to(src), path.read_text(encoding="utf-8")) for path in scripts]

for name, text in [("style.css", css), *sources]:
    if "]]>" in text:
        sys.exit(f"{name} 에 ']]>' 가 있어 CDATA 로 감쌀 수 없습니다")
    if "</script" in text.lower():
        sys.exit(f"{name} 에 '</script' 가 있어 인라인으로 넣을 수 없습니다")
    # 사내 Confluence 는 매크로 본문의 문자 참조(&apos; 등)를 글자로 바꿔 저장해 JS 문자열을 깨뜨린다. '\x26amp;' 처럼 쓴다.
    entity = re.search(r"&(#[0-9]+|#x[0-9a-fA-F]+|amp|lt|gt|quot|apos|nbsp);", text)
    if entity:
        sys.exit(f"{name} 에 문자 참조 '{entity.group(0)}' 가 있습니다. '\\x26{entity.group(0)[1:]}' 처럼 쓰세요")

NOTE = "<!-- MI 플랫폼 v4 목업 · Confluence 빌드는 빈 채로 시작(data-plain) · 미리보기는 합성 데이터 · Confluence 페이지 안에서 열면 저장소 연동 · 밖에서는 이 브라우저에만 저장 · tools/build-v4.py 로 생성 (직접 고치지 말고 src/mi-platform-v4/ 를 고치세요) -->"

# 스크립트가 아예 실행되지 않으면(매크로·정책 차단) 이 문구가 남아 빈 화면 대신 원인을 알려 준다. 시작 감시가 지운다.
BOOT_WAIT = ('<div class="mi-boot" style="padding:16px;font:13px/1.5 system-ui,sans-serif;color:#4a4a4f">'
             'MI 플랫폼을 여는 중… 이 문구만 계속 보이면 이 페이지에서 스크립트가 실행되지 않은 것입니다. '
             'HTML 매크로가 켜져 있는지, 저장 형식(XML)으로 붙여 넣었는지 확인해 주세요.</div>')


def body(host):
    attr = ' data-host="confluence" data-plain="1"' if host == "confluence" else ""
    blocks = "\n".join(f"<script>\n{text}\n</script>" for _, text in sources)
    return (f'{NOTE}\n<div id="mi"{attr} data-version="{version}" aria-label="MI 플랫폼">\n'
            f"{BOOT_WAIT}\n<style>\n{css}\n</style>\n{blocks}\n</div>")


html = ('<!DOCTYPE html>\n<html lang="ko"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>MI 플랫폼 v4 목업 (합성 데이터)</title>'
        '<style>html,body{margin:0;height:100%;background:#1c1c1e}</style></head><body>\n'
        + body("standalone") + '\n</body></html>\n')
xml = ('<ac:structured-macro ac:name="html"><ac:plain-text-body><![CDATA['
       + body("confluence") + ']]></ac:plain-text-body></ac:structured-macro>\n')

out1 = root / "preview/mi-platform-v4-mockup.html"
out2 = src / "mi-platform-v4-storage.xml"
out1.write_text(html, encoding="utf-8")
out2.write_text(xml, encoding="utf-8")
print("wrote", out1.relative_to(root), f"{len(html.encode('utf-8'))/1024:.0f} KB")
print("wrote", out2.relative_to(root), f"{len(xml.encode('utf-8'))/1024:.0f} KB")
