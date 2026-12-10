/* The host owns the private draft store. Each editor owns just its document and layout. */
(() => {
  "use strict";

  const marker = "\u001egptv01-note/1\n";
  const raster = /^data:image\/(?:png|jpeg|gif|webp|bmp);base64,[a-z\d+/=]+$/i;
  const pixel = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

  function decode(body) {
    if (!body.startsWith(marker)) return { markdown: body, layout: null, files: {} };
    const document = JSON.parse(body.slice(marker.length));
    if (typeof document.markdown !== "string" || !document.files || Array.isArray(document.files)) {
      throw new Error("노트 원본 형식을 읽을 수 없습니다.");
    }
    return document;
  }

  function parseJira(value) {
    try {
      const candidate = new URL(value);
      if (candidate.search || candidate.hash || candidate.username || candidate.password) return null;
      return GPTDomain.jiraLink(value);
    } catch {
      return null;
    }
  }

  function openExternalLink(value) {
    let url;
    try { url = new URL(value); } catch { return; }
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
    if (url.pathname.includes("/browse/") && !parseJira(url.href)) return;
    window.open(url.href, "_blank", "noopener,noreferrer");
  }

  function projection(body) {
    const template = document.createElement("template");
    template.innerHTML = GPTNoteEngine.mdToHtml(decode(body).markdown, () => pixel);
    return template.content;
  }

  function textOf(tree) {
    tree.querySelectorAll('[data-raw]:not([data-k="table"]):not([data-k="quote"]), img').forEach(el => el.remove());
    tree.querySelectorAll("tr, li, br").forEach(el => el.after("\n"));
    tree.querySelectorAll("td, th").forEach(el => el.after("\t"));
    return Array.from(tree.children, el => el.textContent.trim()).filter(Boolean).join("\n");
  }

  function plainText(body) {
    return textOf(projection(body));
  }

  function publishText(body) {
    const tree = projection(body);
    tree.querySelectorAll("a").forEach(el => el.remove());
    return textOf(tree)
      .replace(/!?\[[^\]\n]*\]\([^)\n]*\)/g, "")
      .replace(/\[\[[^\]\n]*\]\]/g, "")
      .replace(/\b(?:[a-z][a-z0-9+.-]*:\/\/|mailto:|onenote:|files\/)\S+/gi, "")
      .trim();
  }

  function jiraLinks(body) {
    const links = new Map();
    for (const el of projection(body).querySelectorAll("a[href]")) {
      const ref = parseJira(el.getAttribute("href"));
      if (ref) links.set(ref.url, ref);
    }
    return Array.from(links.values());
  }

  function mount(container, { body = "", onChange, onError }) {
    const source = decode(body);
    const files = { ...source.files };
    let surface;
    let active = true;
    let previous = body;
    let initialLayout;
    const events = new AbortController();

    function snapshot() {
      const markdown = surface.getMd();
      const layout = surface.getLayout();
      const sameLayout = JSON.stringify(layout) === initialLayout;
      const fileCount = Object.keys(files).length;
      if (markdown === source.markdown && sameLayout && fileCount === Object.keys(source.files).length) return body;
      if (!body.startsWith(marker) && sameLayout && !fileCount) {
        return markdown;
      }
      return marker + JSON.stringify({ markdown, layout, files });
    }

    function save() {
      if (!active || !surface) return previous;
      const next = snapshot();
      if (previous !== next) {
        onChange(next);
        previous = next;
      }
      return next;
    }

    function capture() {
      try {
        save();
      } catch (error) {
        onError?.(error);
        // A failed write keeps the live DOM and previous revision, so flush can retry.
      }
    }

    async function upload(file) {
      const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/bmp": "bmp" }[file.type];
      if (!ext || file.size > 512 * 1024) throw new Error("512 KB 이하의 PNG·JPEG·WebP·GIF·BMP 이미지를 선택하세요.");
      const reader = new FileReader();
      const data = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      if (!active) throw new Error("편집 중이던 노트가 닫혔습니다. 노트에서 이미지를 다시 추가하세요.");
      if (!raster.test(data)) throw new Error("지원하지 않는 이미지 형식입니다.");
      const path = "files/" + crypto.randomUUID() + "." + ext;
      files[path] = data;
      return path;
    }

    surface = GPTNoteEngine.mountNoteColumns(GPTNoteEngine.mountEditor, {
      content: source.markdown,
      layout: source.layout,
      label: "노트 본문",
      placeholder: "조사 내용이나 관찰을 기록하세요",
      dateTimeShortcuts: true,
      paragraphFolds: true,
      autoLink: true,
      fileUrl: path => Object.hasOwn(files, path) && raster.test(files[path]) ? files[path] : pixel,
      upload,
      draftChanged: capture,
      save,
      saveLayout: save,
      onError,
    });
    initialLayout = JSON.stringify(surface.getLayout());
    const root = surface.el;
    root.classList.add("gpt-note-engine");
    container.replaceChildren(root);
    const options = { signal: events.signal, capture: true };

    root.addEventListener("paste", event => {
      if (!event.target.closest(".note-editor") || !event.clipboardData || event.clipboardData.files.length) return;
      const text = event.clipboardData.getData("text/plain").trim();
      if (!text.includes("/browse/") || /\s/.test(text)) return;
      const jira = parseJira(text);
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!jira) {
        const status = root.querySelector(".note-layout-status");
        status.textContent = "Jira 원본 링크를 사용하세요. HTTPS 주소에서 계정 정보·쿼리·조각을 제외하세요.";
        status.classList.add("error");
        return;
      }
      const target = document.createElement("a");
      target.href = jira.url;
      target.dataset.md = "1";
      target.textContent = jira.key;
      target.title = jira.key + " 열기";
      document.execCommand("insertHTML", false, target.outerHTML);
      capture();
    }, options);

    function linkClick(event) {
      const link = event.target.closest("a[data-md]");
      if (!link) return;
      const value = link.getAttribute("href");
      if (!value.includes("/browse/") && !event.ctrlKey && !event.metaKey && event.type !== "auxclick") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openExternalLink(value);
    }
    root.addEventListener("click", linkClick, options);
    root.addEventListener("auxclick", linkClick, options);

    window.addEventListener("pagehide", capture, { signal: events.signal });
    return {
      flush: save,
      focus: surface.focus,
      destroy() {
        if (!active) return;
        active = false;
        events.abort();
        surface.destroy();
        root.remove();
      },
    };
  }

  window.GPTEditor = Object.freeze({ mount, plainText, publishText, jiraLinks, openExternalLink });
})();
