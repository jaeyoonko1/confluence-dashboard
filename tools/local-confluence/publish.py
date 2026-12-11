from config import REPO, SPACE, URL
from rest import APP, MissingMacroBody, Rest, compare


def put_page(api, title, storage):
    page = api.page(title)
    payload = {"type": "page", "title": title, "space": {"key": SPACE},
               "body": {"storage": {"value": storage, "representation": "storage"}}}
    if page:
        payload["version"] = {"number": page["version"]["number"] + 1}
        result = api.request("content/" + page["id"], method="PUT", payload=payload)
    else:
        space = api.request("space/" + SPACE, query={"expand": "homepage"}).data()
        payload["ancestors"] = [{"id": space["homepage"]["id"]}]
        result = api.request("content", method="POST", payload=payload)
    return result.data()["id"]


def read_storage(api, page_id):
    result = api.request("content/" + page_id, query={"expand": "body.storage"}).data()
    return result["body"]["storage"]["value"]


def main():
    api = Rest()
    for path in [APP, *sorted((REPO / "src/tools").glob("space-*-check.xml"))]:
        source = path.read_text(encoding="utf-8")
        page_id = put_page(api, path.stem, source)
        print(f"{path.name}  {URL}/pages/viewpage.action?pageId={page_id}")
        try:
            body, refs, delta = compare(source, read_storage(api, page_id))
        except MissingMacroBody as exc:
            raise SystemExit(str(exc)) from None
        print(f"  본문 {'변경' if body else '동일'}, 문자 참조 {'변경' if refs else '동일'} ({delta})")


if __name__ == "__main__":
    main()

