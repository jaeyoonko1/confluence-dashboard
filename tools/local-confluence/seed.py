import json
from urllib.parse import quote

from config import SPACE
from rest import Rest, ensure_accounts
from runtime import locked


def expect(result, action, statuses):
    if result.status not in statuses:
        raise SystemExit(f"{action} 실패: HTTP {result.status} ({result.mime})")


def enable_html(api):
    for module in ("html-key", "html-xhtml-key"):
        path = "/rest/plugins/1.0/confluence.macros.html-key/modules/" + module
        result = api.request(path)
        expect(result, module, (200,))
        state = json.loads(result.body)
        if not state["enabled"]:
            state["enabled"] = True
            result = api.request(path, method="PUT", payload=state, content_type=result.content_type)
            expect(result, module + " 활성화", (200, 204))


def grant_viewer(api, password):
    username = "mitest-viewer"
    query = {"username": username}
    user = api.request("user", query=query)
    if user.status == 404:
        created = api.request("admin/user", method="POST", payload={
            "userName": username, "fullName": "MI 테스트 열람자", "email": "viewer@example.com",
            "password": password, "notifyViaEmail": False})
        expect(created, "보기 계정 생성", (201,))
        user = api.request("user", query=query)
    key = quote(user.data()["userKey"], safe="")
    result = api.request(f"space/{SPACE}/permissions/user/{key}/grant", method="PUT",
                         payload=[{"targetType": "space", "operationKey": "read"}])
    expect(result, "공간 보기 권한 부여", (204,))


def make_group_read_only(api):
    # 새 공간은 confluence-users 에 편집 권한을 줘서, 그대로면 보기 계정도 편집할 수 있다.
    result = api.request(f"space/{SPACE}/permissions/group/confluence-users/revoke", method="PUT", payload=[
        {"targetType": t, "operationKey": o} for t, o in (
            ("page", "create"), ("blogpost", "create"), ("comment", "create"), ("attachment", "create"),
            ("space", "delete_own"), ("space", "export"))])
    expect(result, "그룹 편집 권한 회수", (204,))


def main():
    with locked():
        accounts = ensure_accounts()
    api = Rest()
    enable_html(api)
    response = api.request("space/" + SPACE)
    if response.status == 404:
        api.request("space", method="POST", payload={"key": SPACE, "name": "MI 로컬 테스트"}).data()
        print(f"{SPACE} 공간 생성")
    else:
        response.data()
        print(f"{SPACE} 공간 확인")
    grant_viewer(api, accounts["viewer"])
    make_group_read_only(api)
    print("HTML 매크로 활성화 및 mitest-viewer 공간 보기 권한 설정 완료")


if __name__ == "__main__":
    main()

