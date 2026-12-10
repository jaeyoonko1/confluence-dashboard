"""MI 플랫폼 v4 목업을 조립합니다 (합성 데이터 · Confluence 안에서는 저장소 연동, 밖에서는 로컬 모드).

src/mi-platform-v4/ 의 style.css + data.js + app.js 를 묶어 두 파일을 만듭니다.
  1) preview/mi-platform-v4-mockup.html        브라우저로 바로 여는 단독 목업
  2) src/mi-platform-v4/mi-platform-v4-storage.xml
     Confluence 페이지 '저장 형식(Storage format)' 편집기에 그대로 붙여 넣는 HTML 매크로 본문

사용: python tools/build-v4.py   (저장소 루트에서)
"""
import pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
src = root / "src/mi-platform-v4"
css = (src / "style.css").read_text(encoding="utf-8")
data = (src / "data.js").read_text(encoding="utf-8")
rich = (src / "note-rich.js").read_text(encoding="utf-8")
store = (src / "store.js").read_text(encoding="utf-8")
imp = (src / "import.js").read_text(encoding="utf-8")
app = (src / "app.js").read_text(encoding="utf-8")

for name, text in (("note-rich.js", rich), ("style.css", css), ("data.js", data), ("store.js", store), ("import.js", imp), ("app.js", app)):
    if "]]>" in text:
        sys.exit(f"{name} 에 ']]>' 가 있어 CDATA 로 감쌀 수 없습니다")
    if "</script" in text.lower():
        sys.exit(f"{name} 에 '</script' 가 있어 인라인으로 넣을 수 없습니다")

NOTE = "<!-- MI 플랫폼 v4 목업 · Confluence 빌드는 빈 채로 시작(data-plain) · 미리보기는 합성 데이터 · Confluence 페이지 안에서 열면 저장소 연동 · 밖에서는 이 브라우저에만 저장 · tools/build-v4.py 로 생성 (직접 고치지 말고 src/mi-platform-v4/ 를 고치세요) -->"


def body(host):
    attr = ' data-host="confluence" data-plain="1"' if host == "confluence" else ""
    return (f'{NOTE}\n<div id="mi"{attr} aria-label="MI 플랫폼">\n'
            f"<style>\n{css}\n</style>\n<script>\n{data}\n</script>\n<script>\n{rich}\n</script>\n<script>\n{store}\n</script>\n<script>\n{imp}\n</script>\n<script>\n{app}\n</script>\n</div>")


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
