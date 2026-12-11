from config import SPACE
from publish import put_page, read_storage
from rest import MissingMacroBody, Rest, compare

PROBE = ('<ac:structured-macro ac:name="html"><ac:plain-text-body><![CDATA['
         "<p>&apos; &quot; &amp; &lt; &#39; &#x27;</p>"
         ']]' '></ac:plain-text-body></ac:structured-macro>')


def main():
    api = Rest()
    page_id = put_page(api, "문자 참조 재현 점검", PROBE)
    print("점검 항목\t재현 여부\t관측값")
    try:
        _, changed, delta = compare(PROBE, read_storage(api, page_id))
    except MissingMacroBody as exc:
        print("문자 참조 변환", "판정 보류", exc, sep="\t")
    else:
        print("문자 참조 변환", "재현" if changed else "미재현", delta, sep="\t")
    content = "content/" + page_id
    expand = ["space", "version", "operations", "metadata.labels"]
    expand.extend(f"metadata.properties.mitest{i}.version" for i in range(1, 17))
    cases = [
        ("하위 페이지 HTML 500", content + "/descendant/page", {}, 500, "text/html"),
        ("빈 레이블 CQL 400", "content/search", {"cql": f'space="{SPACE}" AND label is not empty'}, 400, None),
        ("다중 속성 expand 500", content, {"expand": ",".join(expand)}, 500, None),
    ]
    for name, path, query, expected, mime in cases:
        result = api.request(path, query=query)
        matches = result.status == expected and (mime is None or result.mime == mime)
        verdict = "판정 보류"
        if matches:
            verdict = "재현"
        elif mime == "text/html" and result.status == 500 and result.mime == "application/json":
            verdict = "부분 재현(JSON 본문)"
        elif result.status == expected or (result.status == 200 and result.mime == "application/json"):
            verdict = "미재현"
        print(name, verdict, f"HTTP {result.status} {result.mime}", sep="\t")


if __name__ == "__main__":
    main()

