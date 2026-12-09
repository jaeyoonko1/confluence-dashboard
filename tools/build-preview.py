"""src/mi-hub/mi-hub-storage.xml 에서 HTML 부분만 꺼내 preview/mi-hub-preview.html 을 다시 만듭니다.

사용: python tools/build-preview.py   (저장소 루트에서)
"""
import re, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / "src/mi-hub/mi-hub-storage.xml").read_text(encoding="utf-8")
m = re.search(r"<!\[CDATA\[(.*)\]\]>\s*</ac:plain-text-body>", src, re.S)
if not m:
    sys.exit("CDATA 블록을 찾지 못했습니다")
html = ('<!DOCTYPE html>\n<html lang="ko"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>MI Hub 미리보기 (합성 데이터)</title>'
        '<style>html,body{margin:0;height:100%}</style></head><body>\n'
        + m.group(1) + '\n</body></html>\n')
out = root / "preview/mi-hub-preview.html"
out.write_text(html, encoding="utf-8")
print("wrote", out, len(html))
