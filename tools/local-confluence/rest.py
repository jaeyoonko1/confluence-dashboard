"""루프백 REST 및 storage 본문 비교."""
import base64
import getpass
import json
import os
import re
import secrets
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from dataclasses import dataclass

from config import REPO, ROOT, SPACE, URL, check_root

APP = REPO / "src/mi-platform-v4/mi-platform-v4-storage.xml"
ACCOUNTS = ROOT / "private/accounts.json"


def ensure_accounts():
    # Called under the lifecycle lock after start.py secures the private directory.
    check_root()
    if not ACCOUNTS.exists():
        keys = {name: secrets.token_urlsafe(32) for name in ("admin", "viewer")}
        tmp = ACCOUNTS.with_suffix(".tmp")
        tmp.write_text(json.dumps(keys), encoding="utf-8")
        tmp.replace(ACCOUNTS)
    return json.loads(ACCOUNTS.read_text(encoding="utf-8"))


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


@dataclass
class Result:
    status: int
    mime: str
    body: bytes
    content_type: str

    def data(self):
        if not 200 <= self.status < 300 or self.mime != "application/json":
            raise SystemExit(f"REST 실패: HTTP {self.status} ({self.mime})")
        return json.loads(self.body)


class Rest:
    def __init__(self):
        user = os.getenv("CONFLUENCE_ADMIN")
        password = os.getenv("CONFLUENCE_ADMIN_PASSWORD")
        if not user and not password and ACCOUNTS.is_file():
            user = "mitest-admin"
            password = json.loads(ACCOUNTS.read_text(encoding="utf-8"))["admin"]
        user = user or getpass.getpass("관리자 계정: ")
        password = password or getpass.getpass("관리자 암호: ")
        self.auth = "Basic " + base64.b64encode(f"{user}:{password}".encode()).decode()
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

    def request(self, path, *, query=None, method="GET", payload=None, content_type="application/json"):
        url = URL + (path if path.startswith("/rest/") else "/rest/api/" + path)
        if query:
            url += "?" + urllib.parse.urlencode(query)
        body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode()
        req = urllib.request.Request(url, data=body, method=method, headers={
            "Authorization": self.auth, "X-Atlassian-Token": "no-check", "Content-Type": content_type,
            "Accept": "*/*" if path.startswith("/rest/plugins/") else "application/json"})
        try:
            response = self.opener.open(req, timeout=60)
        except urllib.error.HTTPError as exc:
            response = exc
        with response:
            return Result(response.status, response.headers.get_content_type(), response.read(),
                          response.headers.get("Content-Type", ""))

    def page(self, title):
        result = self.request("content", query={"type": "page", "spaceKey": SPACE, "title": title,
                                                "expand": "version"}).data()["results"]
        return result[0] if result else None


def bodies(storage):
    # Confluence storage fragments use implicit ac/ri namespace declarations.
    wrapped = '<root xmlns:ac="urn:ac" xmlns:ri="urn:ri">' + storage + "</root>"
    root = ET.fromstring(wrapped)
    return [body.text or "" for macro in root.iter()
            if macro.get("{urn:ac}name") == "html"
            for body in macro.findall("{urn:ac}plain-text-body")]


class MissingMacroBody(ValueError):
    pass


REFERENCE = re.compile(r"&(?:[a-zA-Z][\w.-]*|#\d+|#[xX][0-9a-fA-F]+);")


def compare(source, saved):
    before, after = bodies(source), bodies(saved)
    if not before:
        raise ValueError("원본에 매크로 본문이 없습니다.")
    if len(after) < len(before) or not all(after):
        raise MissingMacroBody("HTML 매크로가 꺼져 있음(seed.py 실행)")
    refs = lambda group: [REFERENCE.findall(body) for body in group]
    left, right = refs(before), refs(after)
    counts = lambda group: Counter(ref for body in group for ref in body)
    removed, added = counts(left) - counts(right), counts(right) - counts(left)
    return before != after, left != right, f"감소 {dict(removed)}, 증가 {dict(added)}"

