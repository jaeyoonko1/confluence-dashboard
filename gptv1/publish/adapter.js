/* Explicit public excerpts for Confluence Server/Data Center and the standalone demo. */
(() => {
  "use strict";

  const root = globalThis;
  const uid = /^[a-z0-9][a-z0-9_.:-]{0,127}$/i;
  const pageId = /^\d+$/;
  const conflict = "팀 문서가 변경됐습니다. 최신 내용을 다시 확인하고 게시하세요.";
  const esc = value => value.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function error(status, message) {
    return Object.assign(new Error(message), { status });
  }

  function checkedUid(value) {
    if (typeof value !== "string" || !uid.test(value)) throw error(400, "노트 식별자를 확인하세요.");
    return value;
  }

  function required(value, label) {
    if (typeof value !== "string" || !value.trim()) throw error(400, label + "을 입력하세요.");
    return value.trim();
  }

  function jiraUrl(value) {
    let url;
    try { url = new URL(value); } catch { throw error(400, "올바른 Jira 이슈 주소를 입력하세요."); }
    if (typeof value !== "string" || url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
        !/\/browse\/[A-Z][A-Z0-9_]*-[1-9]\d*\/?$/.test(url.pathname)) {
      throw error(400, "쿼리와 프래그먼트가 없는 HTTPS Jira /browse/ 주소를 입력하세요.");
    }
    return url.origin + url.pathname.replace(/\/$/, "");
  }

  function selection(input) {
    return {
      noteId: checkedUid(input.noteId),
      title: required(input.title, "게시 제목"),
      text: required(input.text, "공개할 본문"),
      jira: Object.freeze([...new Set((input.jira || []).map(jiraUrl))]),
      evidence: Object.freeze((input.evidence || []).map(x => required(x, "공개할 근거")))
    };
  }

  function storageBody(doc) {
    const blocks = ["<h1>" + esc(doc.title) + "</h1>"];
    for (const line of doc.text.split(/\r\n|\n|\r/)) blocks.push("<p>" + esc(line) + "</p>");
    if (doc.evidence.length) {
      blocks.push("<h2>판단 근거</h2><ul>" + doc.evidence.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>");
    }
    if (doc.jira.length) {
      blocks.push("<h2>관련 Jira</h2><ul>" + doc.jira.map(link =>
        '<li><a href="' + esc(link) + '">' + esc(link.split("/").pop()) + "</a></li>"
      ).join("") + "</ul>");
    }
    return blocks.join("");
  }

  function newOperation() {
    return Array.from(root.crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  }

  function decodeText(html) {
    return html.replace(/<br\s*\/?>|<\/(p|h[1-6]|li|tr|div)>/gi, "\n")
      .replace(/<[^>]+>/g, "").replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, e) => ({
        amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " "
      })[e]).trim();
  }

  function currentDoc(page, noteId, url) {
    if (!pageId.test(page.id) || !Number.isSafeInteger(page.version?.number) || page.version.number < 1 ||
        typeof page.body?.storage?.value !== "string") {
      throw error(502, "Confluence가 문서 버전 또는 본문을 반환하지 않았습니다.");
    }
    const html = page.body.storage.value;
    const audit = /<p>\s*<code>GPTv1\/1 (review )?([0-9a-f]{32}) v(\d+)<\/code>\s*<\/p>\s*$/.exec(html);
    const operation = audit && Number(audit[3]) === page.version.number ? audit[2] : null;
    let content = audit ? html.slice(0, audit.index) : html;
    let approval = null;
    if (audit?.[1]) {
      const start = content.lastIndexOf("<h2>검토 승인</h2>");
      if (start >= 0) {
        const lines = decodeText(content.slice(start)).split("\n").map(line => line.trim()).filter(Boolean);
        const [heading, source, reviewer, by, scope, ...evidence] = lines;
        const sourceVersion = Number(source?.match(/^대상 버전 · (\d+)$/)?.[1]);
        if (heading && sourceVersion === Number(audit[3]) - 1 && reviewer?.startsWith("검토자 · ") &&
            by?.startsWith("기록 계정 · ") && scope?.startsWith("적용 범위 · ") && evidence.length) {
          if (operation) approval = {
            sourceVersion, reviewer: reviewer.slice("검토자 · ".length), by: by.slice("기록 계정 · ".length),
            scope: scope.slice("적용 범위 · ".length), evidence
          };
          content = content.slice(0, start);
        }
      }
    }
    return {
      noteId, pageId: String(page.id), version: page.version.number, url, serverTitle: page.title, approval,
      title: decodeText((content.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [null, page.title])[1]),
      text: decodeText(content), storageHtml: content,
      operation
    };
  }

  function makePublisher(info, store) {
    const previews = new WeakMap();
    const { read, readPage, list } = store;
    async function prepare(input) {
      const fields = selection(input);
      const previous = await read(fields.noteId);
      const preview = Object.freeze({
        ...fields, expectedVersion: previous?.version || 0,
        previousText: previous?.text || "", destination: info.destination
      });
      previews.set(preview, { operation: newOperation(), pageId: previous?.pageId || null });
      return preview;
    }
    async function publish(preview) {
      const intent = previews.get(preview);
      if (!intent) throw error(400, "이 작업공간에서 새 게시 미리보기를 여세요.");
      const current = await read(preview.noteId);
      const content = storageBody(preview);
      if (current?.operation === intent.operation) return current;
      if ((current?.version || 0) !== preview.expectedVersion || (current?.pageId || null) !== intent.pageId) {
        throw error(409, conflict);
      }
      if (current?.operation && !current.approval && current.storageHtml === content) return current;
      const next = preview.expectedVersion + 1;
      const body = content + "<p><code>GPTv1/1 " + intent.operation + " v" + next + "</code></p>";
      try {
        return await store.write(preview.noteId, current, body);
      } catch (ex) {
        if ([401, 403, 404].includes(ex.status)) throw ex;
        // A successful POST/PUT may have lost its response. Only a matching
        // operation in the expected server version is accepted as our write.
        const found = await read(preview.noteId);
        if (found?.operation === intent.operation) return found;
        if ((found?.version || 0) !== preview.expectedVersion || (found?.pageId || null) !== intent.pageId) {
          throw error(409, conflict);
        }
        throw ex;
      }
    }
    async function review(input) {
      const single = (value, field) => required(value, field).replace(/\s+/g, " ");
      const current = await readPage(input.pageId);
      if (!current || current.noteId !== checkedUid(input.noteId)) throw error(404, "검토할 팀 문서를 찾을 수 없습니다.");
      const sourceVersion = input.version;
      const reviewer = single(input.reviewer, "검토자");
      const scope = single(input.scope, "적용 범위");
      const by = single(info.reviewActor || info.user, "기록 계정");
      if (!Array.isArray(input.evidence) || !input.evidence.length) throw error(400, "검토한 공개 근거를 선택하세요.");
      const evidence = input.evidence.map(x => single(x, "공개 근거"));
      const matches = doc => doc?.approval &&
        doc.approval.sourceVersion === sourceVersion && doc.approval.by === by && doc.approval.reviewer === reviewer &&
        doc.approval.scope === scope && JSON.stringify(doc.approval.evidence) === JSON.stringify(evidence);
      if (matches(current)) return current;
      if (current.version !== sourceVersion || current.approval) throw error(409, conflict);
      const operation = newOperation();
      const footer = ["<h2>검토 승인</h2>", "<p>대상 버전 · " + sourceVersion + "</p>",
        "<p>검토자 · " + esc(reviewer) + "</p>", "<p>기록 계정 · " + esc(by) + "</p>",
        "<p>적용 범위 · " + esc(scope) + "</p>", "<ul>", ...evidence.map(x => "<li>" + esc(x) + "</li>"), "</ul>",
        "<p><code>GPTv1/1 review " + operation + " v" + (sourceVersion + 1) + "</code></p>"].join("");
      try {
        const recorded = await store.write(current.noteId, current, current.storageHtml + footer);
        if (!matches(recorded)) throw error(502, "기록한 승인 정보의 형식을 확인하세요.");
        return recorded;
      } catch (ex) {
        if ([401, 403, 404].includes(ex.status)) throw ex;
        const found = await readPage(input.pageId);
        if (matches(found)) return found;
        if (found?.version !== sourceVersion) throw error(409, conflict);
        throw ex;
      }
    }
    return Object.freeze({ ...info, prepare, publish, review, read, readPage, list });
  }

  function offline() {
    const prefix = "gptv01.publish.demo.v1.";
    const storage = root.localStorage;
    function get(noteId) {
      const raw = storage.getItem(prefix + checkedUid(noteId));
      if (raw === null) return null;
      let page;
      try { page = JSON.parse(raw); } catch { throw error(500, "모의 게시물 저장 형식을 읽을 수 없습니다."); }
      return currentDoc(page, noteId, "");
    }
    return makePublisher({ mode: "offline", user: "합성 사용자", scope: "standalone-demo-v1", destination: "이 브라우저의 모의 팀 공간" }, {
      read: async id => get(id),
      async readPage(id) {
        if (!pageId.test(id)) throw error(400, "게시 페이지 번호를 확인하세요.");
        for (const key of Object.keys(storage)) {
          if (key.startsWith(prefix)) {
            const doc = get(key.slice(prefix.length));
            if (doc.pageId === String(id)) return doc;
          }
        }
        throw error(404, "팀 게시물을 찾을 수 없습니다.");
      },
      async list() {
        return Object.keys(storage).filter(key => key.startsWith(prefix)).map(key => {
          const { noteId, pageId, version, url, title, approval } = get(key.slice(prefix.length));
          return { noteId, pageId, version, url, title, approval };
        });
      },
      async write(noteId, prior, body) {
        function commit() {
          const current = get(noteId);
          if ((current?.version || 0) !== (prior?.version || 0)) throw error(409, conflict);
          const page = { id: current?.pageId || String(root.crypto.getRandomValues(new Uint32Array(1))[0]),
            title: noteId, version: { number: (current?.version || 0) + 1 }, body: { storage: { value: body } } };
          storage.setItem(prefix + noteId, JSON.stringify(page));
          return currentDoc(page, noteId, "");
        }
        if (!root.navigator?.locks) throw error(503, "모의 팀 게시에는 Web Locks를 지원하는 브라우저가 필요합니다.");
        return root.navigator.locks.request(prefix + noteId, commit);
      }
    });
  }

  async function confluence(host) {
    const page = host.document;
    const meta = name => page.querySelector('meta[name="' + name + '"]')?.content;
    const parentId = String(host.AJS?.params?.pageId || meta("ajs-page-id") || "");
    const context = host.AJS?.contextPath?.() || meta("ajs-context-path") || "";
    const origin = host.location.origin;
    if (!pageId.test(parentId) || !/^https?:$/.test(host.location.protocol)) {
      throw error(400, "Confluence 테스트 페이지의 저장된 보기에서 실행하세요.");
    }
    if (context && (!context.startsWith("/") || /[\\?#]/.test(context) || context.startsWith("//"))) {
      throw error(400, "Confluence 컨텍스트 경로를 확인하세요.");
    }
    const base = origin + context.replace(/\/$/, "");
    const rest = base + "/rest/api";
    async function request(path, method = "GET", body) {
      let res;
      try {
        res = await host.fetch(rest + path, {
          method, credentials: "same-origin", cache: "no-store", redirect: "error",
          headers: body ? { Accept: "application/json", "Content-Type": "application/json" } : { Accept: "application/json" },
          ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000)
        });
      } catch { throw error(503, "Confluence 응답을 확인할 수 없습니다. 연결 후 같은 게시를 다시 시도하세요."); }
      if (!res.ok) {
        const messages = { 401: "Confluence 로그인이 필요합니다.", 403: "이 문서에 접근하거나 게시할 권한이 없습니다.",
          404: "대상 문서를 찾을 수 없거나 읽기 권한이 변경됐습니다.", 409: conflict };
        throw error(res.status, messages[res.status] || "Confluence 요청 실패 (HTTP " + res.status + ")");
      }
      try { return await res.json(); } catch { throw error(502, "Confluence가 JSON 응답을 반환하지 않았습니다."); }
    }
    async function who() {
      const user = await request("/user/current");
      const id = user.userKey || user.accountId || user.username;
      if (!id || user.type === "anonymous") throw error(401, "로그인 사용자를 확인한 뒤 다시 여세요.");
      return { id, name: user.displayName || id, login: user.username };
    }
    const user = await who();
    const parent = await request("/content/" + parentId + "?expand=space");
    if (String(parent.id) !== parentId || !parent.space?.key || parent.type !== "page") {
      throw error(400, "게시할 Confluence 부모 페이지를 확인할 수 없습니다.");
    }
    const scope = JSON.stringify(["gptv01", base, parentId, user.id]);
    // A personal vault can contain the same seeded UID as another user's vault.
    // Keep separate publications for those source documents under this parent.
    if (!root.crypto?.subtle) throw error(400, "Confluence에서 HTTPS로 작업공간을 열어 주세요.");
    const ownerDigest = new Uint8Array(await root.crypto.subtle.digest("SHA-256", new TextEncoder().encode(user.id)));
    const ownerKey = Array.from(ownerDigest.slice(0, 16), b => b.toString(16).padStart(2, "0")).join("");
    const collection = "GPTv1 · " + parentId + " · ";
    const titlePrefix = collection + ownerKey + " · ";
    const expand = "ancestors,version,body.storage";
    async function checkSession() {
      if ((await who()).id !== user.id) throw error(401, "Confluence 사용자가 변경됐습니다. 작업공간을 다시 여세요.");
    }
    function documentFor(record, noteId, expectedTitle = titlePrefix + noteId) {
      if (record.type !== "page" || record.title !== expectedTitle ||
          String(record.ancestors?.at(-1)?.id) !== parentId) {
        throw error(409, "다른 위치에 동일한 게시 식별자가 있습니다. 게시 대상의 부모를 확인하세요.");
      }
      return currentDoc(record, noteId, base + "/pages/viewpage.action?pageId=" + record.id);
    }
    async function read(noteId) {
      checkedUid(noteId);
      await checkSession();
      const args = new URLSearchParams({ type: "page", spaceKey: parent.space.key, title: titlePrefix + noteId, expand });
      const result = await request("/content?" + args);
      if (!Array.isArray(result.results)) throw error(502, "Confluence 검색 응답을 확인하세요.");
      if (!result.results.length) return null;
      if (result.results.length !== 1) throw error(409, "팀 게시물 식별자가 중복됐습니다.");
      return documentFor(result.results[0], noteId);
    }
    function publishedId(title) {
      if (!title?.startsWith(collection)) return null;
      const parts = title.slice(collection.length).split(" · ");
      return parts.length === 2 && /^[0-9a-f]{32}$/.test(parts[0]) && uid.test(parts[1]) ? parts[1] : null;
    }
    async function readPage(id) {
      if (!pageId.test(id)) throw error(400, "게시 페이지 번호를 확인하세요.");
      await checkSession();
      const record = await request("/content/" + id + "?expand=" + expand);
      const noteId = publishedId(record.title);
      if (!noteId || String(record.id) !== String(id)) throw error(404, "이 작업공간의 팀 게시물이 아닙니다.");
      return documentFor(record, noteId, record.title);
    }
    async function list() {
      await checkSession();
      const records = [];
      let start = 0;
      for (;;) {
        const result = await request("/content/" + parentId + "/child/page?limit=50&start=" + start);
        if (!Array.isArray(result.results)) throw error(502, "하위 페이지 목록을 읽을 수 없습니다.");
        for (const child of result.results) {
          const noteId = publishedId(child.title);
          if (!noteId || !pageId.test(child.id)) continue;
          try {
            const full = await request("/content/" + child.id + "?expand=" + expand);
            const {pageId: id, version, url, title, approval} = documentFor(full, noteId, child.title);
            records.push({noteId, pageId: id, version, url, title, approval});
          } catch (ex) {
            if (ex.status !== 403 && ex.status !== 404) throw ex;
          }
        }
        if (!result._links?.next) return records;
        if (!result.results.length) throw error(502, "하위 페이지 목록의 다음 위치를 확인할 수 없습니다.");
        start += result.results.length;
      }
    }
    async function write(noteId, prior, html) {
      // A page title is a server-enforced unique key inside its space. Keep it
      // stable across private note renames; the selected human title is the h1.
      const payload = { type: "page", title: prior?.serverTitle || titlePrefix + noteId, body: { storage: { value: html, representation: "storage" } } };
      const path = prior ? "/content/" + prior.pageId : "/content";
      if (prior) payload.version = { number: prior.version + 1 };
      else {
        payload.space = { key: parent.space.key };
        payload.ancestors = [{ id: parentId }];
      }
      await request(path, prior ? "PUT" : "POST", payload);
      const updated = prior ? await readPage(prior.pageId) : await read(noteId);
      if (!updated || updated.version !== (prior?.version || 0) + 1 ||
          !updated.operation || !html.endsWith(updated.operation + " v" + updated.version + "</code></p>")) {
        throw error(409, conflict);
      }
      return updated;
    }
    const reviewActor = user.name + " (" + (user.login || ownerKey.slice(0, 16)) + ")";
    return makePublisher({ mode: "confluence", scope, user: user.name, reviewActor, destination: parent.title }, { read, readPage, list, write });
  }

  async function connect({ embedded = root.parent !== root } = {}) {
    if (!embedded) return offline();
    let host;
    try {
      host = root.parent;
      void host.document.documentElement;
    } catch { throw error(403, "같은 출처의 Confluence 페이지에서 실행하세요."); }
    return confluence(host);
  }
  root.GPTPublish = Object.freeze({ connect });
})();
