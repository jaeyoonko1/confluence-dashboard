"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");
const adapter = readFileSync(join(__dirname, "adapter.js"), "utf8");

async function fixture(t) {
  const state = { reader: "user-review", pages: new Map(), writes: [], denied: false, drop: false, readsBlocked: false };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const path = url.pathname;
    const method = req.method;
    const json = (status, body) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (path === "/wiki/rest/api/user/current") return json(200, {
      userKey: state.reader, username: state.reader, displayName: "합성 검토자", type: state.reader ? "known" : "anonymous"
    });
    if (path === "/wiki/rest/api/content/100" && method === "GET") {
      return json(200, { type: "page", id: "100", title: "합성 테스트 공간", space: { key: "DEMO" } });
    }
    if (state.readsBlocked && method === "GET") return json(403, {});
    if (path === "/wiki/rest/api/content/100/child/page") return json(200, {results: [...state.pages.values()]});
    const prefix = "/wiki/rest/api/content";
    if (path === prefix && method === "GET") {
      assert.equal(url.searchParams.get("spaceKey"), "DEMO");
      return json(200, { results: [...state.pages.values()].filter(page => page.title === url.searchParams.get("title")) });
    }
    if (!path.startsWith(prefix)) return json(404, {});
    const id = path.slice(prefix.length + 1);
    if (method === "GET") {
      return state.pages.has(id) ? json(200, state.pages.get(id)) : json(404, {});
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks).toString());
    state.writes.push({method, payload});
    if (state.denied) return json(403, {});
    const current = state.pages.get(id);
    if (state.forceConflict) {
      current.version.number++;
      return json(409, {});
    }
    if (method === "POST" && [...state.pages.values()].some(p => p.title === payload.title)) return json(400, {});
    if (method === "PUT" && payload.version.number !== current.version.number + 1) return json(409, {});
    const page = {
      ...current, ...payload, id: current?.id || String(101 + state.pages.size),
      version: { number: (current?.version.number || 0) + 1 }
    };
    state.pages.set(page.id, page);
    if (state.drop) {
      state.drop = false;
      return req.socket.destroy();
    }
    json(200, page);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  const origin = "http://127.0.0.1:" + server.address().port;
  const host = { fetch, location: new URL(origin),
    document: { documentElement: {}, querySelector: sel => ({content: sel.includes("context-path") ? "/wiki" : "100"}) } };
  const context = vm.createContext({ parent: host, URL, URLSearchParams, crypto: webcrypto, AbortSignal, TextEncoder });
  vm.runInContext(adapter, context);
  return { api: context.GPTPublish, state };
}

const fields = {
  noteId: "note-1", title: "합성 조사", text: "선택한 관찰 <표본>\n표본 둘",
  evidence: ["평가 v2 · 공개 표본"], jira: ["https://jira.example.test/browse/DEMO-123"],
  wholeDraft: "private-unselected", privateNotes: ["private-neighbor"], html: "<em>private-rich-body</em>"
};

test("real REST protocol sends selected public fields only and separates create from revision", async t => {
  const { api, state } = await fixture(t);
  const pub = await api.connect({embedded: true});
  assert.equal(pub.mode, "confluence");
  assert.equal(pub.destination, "합성 테스트 공간");
  assert.equal(pub.user, "합성 검토자");
  const preview = await pub.prepare(fields);
  assert.equal(state.writes.length, 0);
  assert.equal(preview.expectedVersion, 0);
  assert.equal(preview.jira[0], "https://jira.example.test/browse/DEMO-123");
  await assert.rejects(pub.publish({...preview, text: "other"}), {status: 400});
  const first = await pub.publish(preview);
  assert.equal(first.version, 1);
  assert.ok(first.url.includes("/wiki/pages/viewpage.action?pageId=101"));
  const sent = JSON.stringify(state.writes[0]);
  assert.ok(!/private-|filter=123|#detail|승인/.test(sent));
  assert.match(sent, /&lt;표본&gt;/);
  assert.deepEqual(state.writes[0].payload.ancestors, [{id: "100"}]);
  assert.equal((await pub.publish(preview)).version, 1);
  assert.equal(state.writes.length, 1);
  const second = await pub.prepare({...fields, title: "새 조사명", text: "조건 변경"});
  assert.equal(second.expectedVersion, 1);
  assert.match(second.previousText, /선택한 관찰/);
  assert.equal((await pub.publish(second)).version, 2);
  assert.equal(state.writes[1].method, "PUT");
  assert.equal(state.writes[1].payload.version.number, 2);
  const reopened = await api.connect({embedded: true});
  assert.equal((await reopened.read(fields.noteId)).title, "새 조사명");
  assert.equal((await reopened.list())[0].version, 2);
  assert.equal((await reopened.publish(await reopened.prepare({...fields, title:"새 조사명", text:"조건 변경"}))).version, 2);
  assert.equal(state.writes.length, 2);
});

test("successful write with a dropped HTTP response reconciles on its operation and server version", async t => {
  const {api, state} = await fixture(t);
  const pub = await api.connect({embedded: true});
  const preview = await pub.prepare(fields);
  state.drop = true;
  assert.equal((await pub.publish(preview)).version, 1);
  const revise = await pub.prepare({...fields, text: "변경"});
  state.drop = true;
  assert.equal((await pub.publish(revise)).version, 2);
  assert.equal((await pub.publish(revise)).version, 2);
  assert.equal(state.pages.size, 1);
  assert.equal(state.writes.length, 2);
});

test("concurrent previews and a version race never silently overwrite the newer document", async t => {
  const {api, state} = await fixture(t);
  const pub = await api.connect({embedded: true});
  const initial = await pub.prepare(fields);
  const competing = await pub.prepare({...fields, text:"다른 조사"});
  await pub.publish(initial);
  await assert.rejects(pub.publish(competing), {status: 409});
  const revise = await pub.prepare({...fields, text:"다시 검토한 결과"});
  state.forceConflict = true;
  await assert.rejects(pub.publish(revise), {status:409});
  assert.equal((await pub.read("note-1")).version, 2);
  assert.match((await pub.read("note-1")).text, /선택한 관찰/);
});

test("denied write leaves draft intact; revoked read and changed identity cannot use prior authorization", async t => {
  const {api, state} = await fixture(t);
  const pub = await api.connect({embedded:true});
  const preview = await pub.prepare(fields);
  state.denied = true;
  await assert.rejects(pub.publish(preview), {status:403});
  assert.equal(preview.text, fields.text);
  assert.equal(state.pages.size, 0);
  state.denied = false;
  await pub.publish(preview);
  state.readsBlocked = true;
  await assert.rejects(pub.read("note-1"), {status:403});
  await assert.rejects(pub.list(), {status:403});
  state.reader = "other-synthetic";
  await assert.rejects(pub.read("note-1"), {status:401});
  const other = await api.connect({embedded:true});
  assert.notEqual(other.scope, pub.scope);
  state.reader = "";
  await assert.rejects(api.connect({embedded:true}), {status:401});
});

test("same title outside the designated parent cannot be adopted", async t => {
  const {api, state} = await fixture(t);
  const pub = await api.connect({embedded:true});
  await pub.publish(await pub.prepare(fields));
  state.pages.get("101").ancestors = [{id:"999"}];
  await assert.rejects(pub.prepare(fields), {status:409});
  assert.equal(state.writes.length, 1);
});

test("unsafe URLs, invalid identifiers and blank public excerpts fail before sending changes", async t => {
  const {api, state} = await fixture(t);
  const pub = await api.connect({embedded:true});
  for (const input of [{jira:["data:text/plain,example"]}, {jira:["https://someone:password@jira.example.test/browse/DEMO-123"]},
    {jira:["https://jira.example.test/browse/DEMO-123?share=private"]}, {jira:["https://jira.example.test/browse/DEMO-123#fragment"]},
    {jira:["https://jira.example.test/issues/all"]}, {noteId:"invalid id"}, {text:"  "}]) {
    await assert.rejects(pub.prepare({...fields, ...input}), {status:400});
  }
  assert.equal(state.writes.length, 0);
});

test("offline synthetic publications survive reopening, retain versions and require no host request", async () => {
  const values = {};
  Object.defineProperties(values, {
    getItem: {value: key => values[key] ?? null},
    setItem: {value: (key, value) => { values[key] = value; }}
  });
  const context = vm.createContext({ localStorage: values, URL, crypto: webcrypto, navigator: {locks:{request: (_key, cb) => cb()}} });
  vm.runInContext(adapter, context);
  const pub = await context.GPTPublish.connect({embedded:false});
  const first = await pub.prepare(fields);
  const stale = await pub.prepare({...fields, text:"수정 시도"});
  assert.equal((await pub.publish(first)).url, "");
  await assert.rejects(pub.publish(stale), {status:409});
  const reopen = await context.GPTPublish.connect({embedded:false});
  assert.equal((await reopen.list())[0].title, fields.title);
  assert.equal((await reopen.read(fields.noteId)).version, 1);
  assert.ok(!JSON.stringify(values).includes("private-"));
});

test("public excerpt drafts survive tab reload, scope by author and note, and carry only selections", () => {
  const values = new Map();
  const sessionStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
  function reopen(scope, store = sessionStorage) {
    const context = vm.createContext({sessionStorage:store});
    vm.runInContext(readFileSync(join(__dirname, "drafts.js"), "utf8"), context);
    return context.GPTPublishDrafts.open(scope);
  }
  const selected = {title:"편집한 제목",text:"원본에 없는 공개 문장",jira:["https://jira.example.test/browse/DEMO-123"],evidence:["ev-1"]};
  const first = reopen("synthetic-account-a");
  first.put("note-1", {...selected, fullPrivateBody:"UNSELECTED_MARKER", remoteText:"REMOTE_MARKER"});
  assert.deepEqual(JSON.parse(JSON.stringify(reopen("synthetic-account-a").get("note-1"))), selected);
  assert.equal(reopen("synthetic-account-b").get("note-1"), null);
  assert.equal(first.get("note-2"), null);
  assert.ok(![...values.values()].join("").includes("MARKER"));
  first.remove("note-1");
  assert.equal(first.get("note-1"), null);
  assert.throws(() => first.put("note-1",{...selected, text:null}), /형식/);
  assert.throws(() => reopen("synthetic-account-a", {setItem(){throw new Error("quota");}}).put("note-1",selected), /저장할 공간/);
});

test("identical personal note IDs from two users publish to different pages under one parent", async t => {
  const {api, state} = await fixture(t);
  const first = await api.connect({embedded:true});
  const receiptA = await first.publish(await first.prepare(fields));
  state.reader = "second-demo-user";
  const second = await api.connect({embedded:true});
  assert.equal(await second.read(fields.noteId), null);
  const receiptB = await second.publish(await second.prepare({...fields,text:"두 번째 사용자의 공개 문단"}));
  assert.notEqual(receiptA.pageId, receiptB.pageId);
  assert.equal((await second.list()).length, 2);
  assert.ok(!state.writes[1].payload.title.includes("second-demo-user"));
  state.reader = "user-review";
  const reopened = await api.connect({embedded:true});
  assert.equal((await reopened.read(fields.noteId)).pageId, receiptA.pageId);
  assert.equal((await reopened.read(fields.noteId)).version, 1);
});

test("an explicit peer review is version-bound, ACL-aware, idempotent after response loss, and visible to teammates", async t => {
  const {api, state} = await fixture(t);
  const author = await api.connect({embedded:true});
  const initial = await author.publish(await author.prepare(fields));
  assert.equal(initial.approval, null);
  state.reader = "peer-reviewer";
  const peer = await api.connect({embedded:true});
  const {pageId, version, noteId} = await peer.readPage(initial.pageId);
  const selected = {pageId, version, noteId, reviewer:"합성 확인자", scope:"합성 표본 A <3", evidence:["비교 결과 r2"]};
  await assert.rejects(peer.review({...selected, evidence:[]}), {status:400});
  state.denied = true;
  await assert.rejects(peer.review(selected), {status:403});
  state.denied = false;
  state.drop = true;
  const reviewed = await peer.review(selected);
  assert.equal(reviewed.version, 2);
  assert.equal(reviewed.storageHtml, initial.storageHtml);
  assert.deepEqual(JSON.parse(JSON.stringify(reviewed.approval)), {
    sourceVersion: 1, reviewer:"합성 확인자", by:"합성 검토자 (peer-reviewer)", scope:"합성 표본 A <3", evidence:["비교 결과 r2"]});
  assert.equal((await peer.review(selected)).version, 2);
  assert.equal(state.pages.size, 1);
  assert.equal((await peer.list())[0].approval.sourceVersion, 1);
  state.reader = "user-review";
  assert.equal((await author.read(fields.noteId)).approval.reviewer, "합성 확인자");
  const edit = await author.publish(await author.prepare({...fields, text:"새 가설"}));
  assert.equal(edit.version, 3);
  assert.equal(edit.approval, null);
  await assert.rejects(author.review(selected), {status:409});
  const reviewedAgain = await author.review({...selected, version:3});
  assert.equal(reviewedAgain.approval.sourceVersion, 3);
  state.pages.get(pageId).version.number++;
  assert.equal((await author.readPage(pageId)).approval, null);
  state.readsBlocked = true;
  await assert.rejects(author.readPage(pageId), {status:403});
});
