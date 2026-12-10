/* A prepared public excerpt can contain words that do not exist in the private note. */
(() => {
  "use strict";

  function open(scope) {
    if (typeof scope !== "string" || !scope) throw new Error("작업공간을 먼저 확인하세요.");
    const prefix = "gptv01.publishDraft.v1." + encodeURIComponent(scope) + ".";
    const storage = globalThis.sessionStorage;

    function key(noteId) {
      if (typeof noteId !== "string" || !/^[a-z0-9][a-z0-9_.:-]{0,127}$/i.test(noteId)) {
        throw new Error("게시 초안의 노트 식별자를 확인하세요.");
      }
      return prefix + noteId;
    }

    function fields(value) {
      if (typeof value?.title !== "string" || typeof value?.text !== "string" ||
          !Array.isArray(value.evidence) || !value.evidence.every(id => typeof id === "string") ||
          !Array.isArray(value.jira) || !value.jira.every(url => typeof url === "string")) {
        throw new Error("게시 초안의 형식을 읽을 수 없습니다.");
      }
      return {title: value.title, text: value.text, evidence: [...value.evidence], jira: [...value.jira]};
    }

    return Object.freeze({
      get(id) {
        const raw = storage.getItem(key(id));
        if (raw === null) return null;
        try {
          return fields(JSON.parse(raw));
        } catch (cause) {
          throw new Error("이 탭의 게시 초안을 읽을 수 없습니다.", {cause});
        }
      },
      put(id, value) {
        const draftKey = key(id);
        const selected = fields(value);
        try {
          storage.setItem(draftKey, JSON.stringify(selected));
        } catch (cause) {
          throw new Error("이 탭에 게시 초안을 저장할 공간이 없습니다. 입력한 문단을 보관한 뒤 다시 시도하세요.", {cause});
        }
      },
      remove(id) {
        storage.removeItem(key(id));
      }
    });
  }

  globalThis.GPTPublishDrafts = Object.freeze({open});
})();
