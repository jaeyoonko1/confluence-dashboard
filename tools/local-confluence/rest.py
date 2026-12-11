"""루프백 REST 및 storage 본문 비교."""
import base64
import getpass
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from dataclasses import dataclass

from config import REPO, SPACE, URL

APP = REPO / "src/mi-platform-v4/mi-platform-v4-storage.xml"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


@dataclass
class Result:
    status: int
    mime: str
    body: bytes

    def data(self):
        if not 200 <= self.status < 300 or self.mime != "application/json":
            raise SystemExit(f"REST 실패: HTTP {self.status} ({self.mime})")
        return json.loads(self.body)


class Rest:
    def __init__(self):
        user = os.getenv("CONFLUENCE_ADMIN") or getpass.getpass("관리자 계정: ")
        password = os.getenv("CONFLUENCE_ADMIN_PASSWORD") or getpass.getpass("관리자 암호: ")
        self.auth = "Basic " + base64.b64encode(f"{user}:{password}".encode()).decode()
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

    def request(self, path, *, query=None, method="GET", payload=None):
        url = URL + "/rest/api/" + path
        if query:
            url += "?" + urllib.parse.urlencode(query)
        body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode()
        req = urllib.request.Request(url, data=body, method=method, headers={
            "Authorization": self.auth, "Content-Type": "application/json", "Accept": "application/json"})
        try:
            response = self.opener.open(req, timeout=60)
        except urllib.error.HTTPError as exc:
            response = exc
        with response:
            return Result(response.status, response.headers.get_content_type(), response.read())

    def page(self, title):
        result = self.request("content", query={"type": "page", "spaceKey": SPACE, "title": title,
                                                "expand": "version"}).data()["results"]
        return result[0] if result else None


def bodies(storage):
    # Confluence storage fragments use implicit ac/ri namespace declarations.
    wrapped = '<root xmlns:ac="urn:ac" xmlns:ri="urn:ri">' + storage + "</root>"
    root = ET.fromstring(wrapped)
    return [el.text or "" for el in root.iter("{urn:ac}plain-text-body")]


REFERENCE = re.compile(r"&(?:[a-zA-Z][\w.-]*|#\d+|#[xX][0-9a-fA-F]+);")


def compare(source, saved):
    before, after = bodies(source), bodies(saved)
    refs = lambda group: [REFERENCE.findall(body) for body in group]
    left, right = refs(before), refs(after)
    counts = lambda group: Counter(ref for body in group for ref in body)
    removed, added = counts(left) - counts(right), counts(right) - counts(left)
    if not before:
        raise ValueError("원본에 매크로 본문이 없습니다.")
    return before != after, left != right, f"감소 {dict(removed)}, 증가 {dict(added)}"

