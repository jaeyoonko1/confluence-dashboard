/* UI strings and documents are escaped at each HTML boundary. Rich editing is isolated in editor/. */
(async function () {
  'use strict';
  const Q = (selector, parent = document) => parent.querySelector(selector);
  const I = window.GPTIcon;
  const esc = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const types = {
    Incident: ['장애', 'incident'],
    Equipment: ['설비', 'equipment'],
    Product: ['제품', 'product'],
    Program: ['개발 프로그램', 'program'],
    Step: ['공정', 'layers'],
    Requirement: ['요구사항', 'note'],
    Recipe: ['레시피', 'layers'],
    Evaluation: ['평가', 'eval'],
    Decision: ['결정', 'decision'],
    Evidence: ['근거', 'evidence'],
    Note: ['노트', 'note'],
  };
  const tname = (o) => (types[o?.type] || ['객체'])[0];
  const glyph = (o) => (types[o?.type] || ['', 'layers'])[1];
  const btn = (action, label, icon, css = 'quiet', attrs = '') =>
    '<button type="button" class="' +
    css +
    '" data-a="' +
    action +
    '" ' +
    attrs +
    '>' +
    (icon ? I(icon, 16) : '') +
    esc(label) +
    '</button>';
  const byId = (id) => 'data-id="' + esc(id) + '"';
  const label = (s) => '<span class="tag">' + esc(s) + '</span>';
  const panel = (title, icon, content, right = '') =>
    '<section class="panel"><div class="panelhead"><h2>' +
    I(icon, 17) +
    esc(title) +
    '</h2>' +
    right +
    '</div>' +
    content +
    '</section>';
  const rows = (pairs) =>
    '<dl class="data">' +
    pairs.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') +
    '</dl>';
  const empty = (text) => '<p class="empty">' + esc(text) + '</p>';
  const dlg = Q('#dialog'),
    dc = Q('#dialog-content'),
    work = Q('#work');
  let store,
    views,
    pub,
    publicDrafts,
    sessionKey,
    editor,
    editorId,
    editRev,
    editorToken = 0,
    toastTimer,
    ready = false;
  let staged,
    readSerial = 0,
    modalType = '',
    remotePageId = null,
    dialogOrigin,
    restoreFocus = false,
    conflictBody = null;
  let session = {
    space: 'ops',
    obj: 'inc-1',
    note: 'note-1',
    view: 'impact',
    theme: 'dark',
    tabs: ['note-1'],
    positions: {},
    split: false,
    splitSize: 50,
  };
  const get = (id) => store.get(id);
  const related = (id) => store.related(id).map((r) => r.object);
  function notify(msg) {
    const n = Q('#toast');
    n.textContent = msg;
    n.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => n.classList.remove('on'), 3300);
  }
  const persist = () => {
    try {
      localStorage.setItem(sessionKey, JSON.stringify(session));
    } catch {
      notify('화면 위치를 저장할 공간이 부족합니다.');
    }
  };
  function showDialog(title, html, type = 'form') {
    if (!dlg.open) dialogOrigin = document.activeElement;
    modalType = type;
    dc.innerHTML =
      '<div class="panelhead"><h2>' +
      esc(title) +
      '</h2>' +
      btn('close', '', 'close', 'iconbtn', 'aria-label="닫기"') +
      '</div><div class="dialogbody">' +
      html +
      '<p class="err" role="alert" id="dialog-error"></p></div>';
    if (!dlg.open) dlg.showModal();
    (
      Q('[autofocus]', dlg) ||
      Q('input:not([type=checkbox]),textarea,select', dlg) ||
      Q('button', dlg)
    )?.focus();
  }
  dlg.addEventListener('close', () => {
    modalType = '';
    staged = null;
    readSerial++;
    if (dialogOrigin?.isConnected) dialogOrigin.focus({ preventScroll: true });
  });
  const close = () => {
    if (dlg.open) dlg.close();
  };
  const field = (title, control) =>
    '<label class="field"><span>' + esc(title) + '</span>' + control + '</label>';
  const item = (o, action = 'object') =>
    !o
      ? ''
      : '<button class="item" data-a="' +
        action +
        '" ' +
        byId(o.id) +
        '><span class="iglyph">' +
        I(glyph(o), 16) +
        '</span><span class="txt">' +
        esc(o.title) +
        '<small>' +
        esc(o.code || tname(o)) +
        '</small></span>' +
        I('chevron', 13) +
        '</button>';
  const links = (items) =>
    items
      .map(
        (j) =>
          '<a class="jira" href="' +
          esc(j.url) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(j.key) +
          I('up', 12) +
          '</a>',
      )
      .join(' ');
  function position() {
    if (!editorId) return;
    const el = Q('#editor');
    if (!el) return;
    const selection = getSelection();
    const entry = session.positions[editorId] || {};
    entry.scroll = window.scrollY;
    if (selection?.rangeCount && el.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0).cloneRange();
      range.selectNodeContents(el);
      range.setEnd(selection.anchorNode, selection.anchorOffset);
      entry.caret = range.toString().length;
    }
    session.positions[editorId] = entry;
  }
  function restorePosition(id, focus) {
    const p = session.positions[id];
    if (!p) return;
    const el = Q('#editor');
    if (!el) return;
    if (focus && Number.isFinite(p.caret)) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n,
        left = p.caret;
      while ((n = walker.nextNode())) {
        if (left <= n.length && n.parentElement.closest('[contenteditable=true]')) {
          n.parentElement.closest('[contenteditable=true]').focus({ preventScroll: true });
          getSelection().collapse(n, left);
          break;
        }
        left -= n.length;
      }
    }
    if (focus) window.scrollTo(0, p.scroll || 0);
  }
  function setSave(text, error = false) {
    const n = Q('#save-status');
    if (n) {
      n.textContent = text;
      n.className = error ? 'err' : 'small';
    }
  }
  let writeTimer,
    pendingDraft = null,
    draftKey,
    editorBaseline;
  const recovered = new Map();
  const volatile = new Set();
  const recoveryKey = (id) => draftKey + '.page.' + encodeURIComponent(id);
  function loadRecovery(id) {
    if (recovered.has(id)) return recovered.get(id);
    const found = [];
    for (const storage of [localStorage, sessionStorage]) {
      const value = storage.getItem(recoveryKey(id));
      if (!value) continue;
      const record = JSON.parse(value);
      if (record.id === id && typeof record.body === 'string') found.push(record);
    }
    found.sort((a, b) => (b.updated || 0) - (a.updated || 0));
    if (found.length) recovered.set(id, found[0]);
    return found[0] || null;
  }
  function checkpoint(storage, candidate) {
    const key = recoveryKey(candidate.id),
      value = JSON.stringify(candidate);
    try {
      if (storage.getItem(key) !== value) storage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
  function clearRecovery(id) {
    recovered.delete(id);
    volatile.delete(id);
    for (const storage of [localStorage, sessionStorage]) storage.removeItem(recoveryKey(id));
  }
  function rememberConflict(candidate) {
    recovered.set(candidate.id, candidate);
    conflictBody = candidate;
    const durable = checkpoint(localStorage, candidate) || checkpoint(sessionStorage, candidate);
    if (durable) volatile.delete(candidate.id);
    else volatile.add(candidate.id);
    setSave(
      durable ? '저장 실패 · 복구 초안 있음' : '저장 공간 부족 · 열린 본문을 복사하거나 공간을 확보하세요.',
      true,
    );
    if (Q('#recover-btn')) Q('#recover-btn').hidden = false;
    return durable;
  }
  function commitBody() {
    clearTimeout(writeTimer);
    if (!pendingDraft) return;
    const current = pendingDraft;
    try {
      store.saveBody(current.id, current.body, current.rev, GPTEditor.plainText(current.body));
      editRev = store.revision(current.id);
      clearRecovery(current.id);
      setSave('이 브라우저에 저장됨');
    } catch (e) {
      rememberConflict(current);
    }
    pendingDraft = null;
  }
  function writeBody(id, body) {
    if (editorBaseline === body) return;
    editorBaseline = body;
    const candidate = {
      ...recovered.get(id),
      id,
      body,
      rev: editRev,
      updated: Math.max(Date.now(), (recovered.get(id)?.updated || 0) + 1),
    };
    if (conflictBody?.id === id) {
      rememberConflict(candidate);
      return;
    }
    pendingDraft = candidate;
    try {
      // Replace one crash-recovery copy on each input. Commit one history event per typing burst.
      localStorage.setItem(recoveryKey(id), JSON.stringify(candidate));
      setSave('초안 저장됨 · 변경 기록 중');
    } catch {
      commitBody();
      return;
    }
    clearTimeout(writeTimer);
    writeTimer = setTimeout(commitBody, 400);
  }
  function unmount() {
    if (!editor) return;
    position();
    writeBody(editorId, editor.flush());
    commitBody();
    if (volatile.has(editorId) && !rememberConflict(recovered.get(editorId))) {
      session.space = 'notes';
      session.note = editorId;
      throw Error('초안을 보관할 수 없어 현재 노트를 유지합니다. 본문을 복사하거나 저장 공간을 확보하세요.');
    }
    editor.destroy();
    editor = null;
    editorId = null;
    editorToken++;
  }
  window.addEventListener('beforeunload', (event) => {
    if (!volatile.size) return;
    for (const id of [...volatile]) rememberConflict(recovered.get(id));
    if (volatile.size) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  function render() {
    if (!ready) return;
    unmount();
    persist();
    document.documentElement.dataset.theme = session.theme;
    rail();
    topbar();
    if (session.space === 'notes') notes();
    else ops();
    Q('#shell').classList.remove('showrail');
  }
  function visit(id) {
    const o = get(id);
    if (!o) return;
    unmount();
    if (o.type === 'Note') {
      session.space = 'notes';
      session.note = id;
      session.tabs = [...session.tabs.filter((k) => k !== id), id].slice(-12);
      restoreFocus = true;
    } else {
      session.space = 'ops';
      session.obj = id;
      if (o.type === 'Evaluation') session.view = 'eval';
      else if (o.type === 'Decision') session.view = 'decisions';
      else session.view = 'impact';
    }
    close();
    render();
    window.scrollTo(0, 0);
  }
  function rail() {
    const nav = (space, title, ico) =>
      btn(space, title, ico, 'navitem ' + (space === session.space ? 'sel' : ''));
    let tree = '';
    const notes = store.list('Note');
    const children = new Map();
    for (const n of notes) {
      const key = n.parentId || '';
      if (!children.has(key)) children.set(key, []);
      children.get(key).push(n);
    }
    const seen = new Set();
    function walk(k, level) {
      for (const n of children.get(k) || []) {
        if (seen.has(n.id) || seen.size >= 60) continue;
        seen.add(n.id);
        tree +=
          '<button class="navitem slim ' +
          (session.space === 'notes' && session.note === n.id ? 'sel' : '') +
          '" data-a="open" ' +
          byId(n.id) +
          ' style="padding-left:' +
          Math.min(10 + level * 12, 54) +
          'px">' +
          I(children.has(n.id) ? 'folder' : 'note', 14) +
          '<span class="trunc">' +
          esc(n.title) +
          '</span></button>';
        walk(n.id, level + 1);
      }
    }
    walk('', 0);
    Q('#rail').innerHTML =
      '<div class="brand"><span class="brandicon">' +
      I('orbit', 27) +
      '</span>Meridian <small>GPTv1</small></div><div class="railscroll"><div class="navlabel">워크스페이스</div>' +
      nav('ops', '운영 콘솔', 'grid') +
      nav('notes', '노트 보관함', 'note') +
      btn('team', '팀 게시물', 'layers', 'navitem') +
      '<div class="navlabel">조사 컨텍스트</div>' +
      ['inc-1', 'eval-1', 'prog-1']
        .map((id) => {
          const o = get(id);
          return o
            ? '<button class="navitem slim" data-a="open" ' +
                byId(id) +
                '>' +
                I(glyph(o), 15) +
                '<span class="trunc">' +
                esc(o.code || o.title) +
                '</span></button>'
            : '';
        })
        .join('') +
      '<div class="navlabel">개인 페이지</div>' +
      tree +
      (notes.length > seen.size ? btn('find', '전체 페이지 검색', 'search', 'navitem slim') : '') +
      '</div><div class="railfoot"><i class="dot"></i>' +
      esc(pub.mode === 'offline' ? '오프라인 · 합성 데이터' : 'Confluence · 합성 데이터') +
      '</div>';
  }
  function topbar() {
    Q('#topbar').innerHTML =
      btn('menu', '', 'menu', 'iconbtn mobile-menu', 'aria-label="탐색 메뉴"') +
      '<div class="crumb"><span class="optional">Meridian</span>' +
      I('chevron', 13) +
      '<strong>' +
      esc(session.space === 'notes' ? '노트 보관함' : '운영 콘솔') +
      '</strong></div><div class="push"></div><button class="quiet finder" data-a="find" aria-label="전체 검색">' +
      I('search', 15) +
      '<span>페이지 · 업무 검색</span><kbd>Ctrl K</kbd></button>' +
      btn('theme', '', 'sun', 'iconbtn', 'aria-label="테마 전환" title="테마 전환"');
  }
  function mast(title, subtitle, buttons) {
    return (
      '<div class="mast"><div><h1>' +
      esc(title) +
      '</h1><p class="small">' +
      esc(subtitle) +
      '</p></div><div class="buttons">' +
      buttons +
      '</div></div>'
    );
  }
  const incident = () => get('inc-1'),
    evaluation = () => get('eval-1');
  function nodes() {
    const inc = incident(),
      neighbors = related(inc.id);
    const left = neighbors.filter((x) => x.type === 'Equipment').slice(0, 1),
      right = neighbors.filter((x) => ['Product', 'Program'].includes(x.type)).slice(0, 3);
    function node(o, x, y, w, color, center = false) {
      return (
        '<g role="button" tabindex="0" class="graphnode" aria-label="' +
        esc(tname(o) + ' ' + o.title) +
        '" data-a="object" ' +
        byId(o.id) +
        ' transform="translate(' +
        x +
        ' ' +
        y +
        ')"><rect class="nodebox" width="' +
        w +
        '" height="48" rx="8"/><rect x="0" y="12" width="3" height="24" rx="1.5" fill="' +
        color +
        '"/><g transform="translate(11 14)" color="' +
        color +
        '">' +
        I(glyph(o), 19) +
        '</g><text x="37" y="21">' +
        esc(center ? '장애 원점' : o.title.replace('대체 설비 적격성 평가', '대체 설비 적격성')) +
        '</text><text class="sub" x="37" y="36">' +
        esc(o.code || o.id) +
        '</text></g>'
      );
    }
    const colors = { Product: 'var(--blue)', Program: 'var(--violet)' },
      ys = right.map((_, i) => 18 + i * 66);
    let drawing = '<path class="line" d="M154 108 H224"/>';
    drawing += ys
      .map((y) => '<path class="line" d="M370 108 C415 108 410 ' + (y + 24) + ' 465 ' + (y + 24) + '"/>')
      .join('');
    if (left[0]) drawing += node(left[0], 12, 84, 142, 'var(--teal)');
    drawing += node(inc, 224, 84, 146, 'var(--gold)', true);
    right.forEach((o, i) => {
      drawing += node(o, 465, ys[i], 155, colors[o.type]);
    });
    return panel(
      '영향 관계도',
      'graph',
      '<div class="map-area"><svg class="map-svg" viewBox="0 0 635 216" aria-label="설비에서 장애를 거쳐 영향받는 제품과 프로그램">' +
        drawing +
        '</svg></div><div class="panelnote legend"><span><i></i>기인 설비</span><span><i style="background:var(--gold)"></i>장애</span><span><i style="background:var(--blue)"></i>제품</span><span><i style="background:var(--violet)"></i>개발 프로그램</span></div>',
      '<span class="code">' + (1 + left.length + right.length) + '개 객체</span>',
    );
  }
  function matrix() {
    const ev = evaluation(),
      cond = ev.fields.conditions,
      flat = cond.flatMap((x) => x.runs);
    const stat = (name, v) =>
      '<div class="stat"><span class="small">' +
      esc(name) +
      '</span><b class="number">' +
      esc(v) +
      '</b></div>';
    return panel(
      '검증 조건 비교',
      'eval',
      '<div class="stats">' +
        stat('평가 조건', cond.length) +
        stat('반복 기록', flat.length) +
        stat('기준값 확인', flat.filter((r) => r.gt === 'verified').length) +
        ' </div><div class="tablewrap"><table class="matrix"><thead><tr><th>검증 조건</th><th>반복 01–10</th><th>오검출</th><th>누락</th></tr></thead><tbody>' +
        cond
          .map(
            (c) =>
              '<tr><td>' +
              esc(c.label) +
              '</td><td><span class="cellset">' +
              c.runs
                .map(
                  (r) =>
                    '<i class="' +
                    (r.outcome === 'false-positive' ? 'fp' : r.outcome === 'missing' ? 'missing' : '') +
                    '" title="' +
                    esc(r.repeat + ' · ' + r.outcome + ' · ' + r.gt) +
                    '"></i>',
                )
                .join('') +
              '</span></td><td>' +
              c.runs.filter((r) => r.outcome === 'false-positive').length +
              '</td><td>' +
              c.runs.filter((r) => r.outcome === 'missing').length +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div><div class="panelnote legend"><span><i></i>통과</span><span><i style="background:var(--gold)"></i>오검출</span><span><i style="background:var(--dim)"></i>누락</span></div>',
      label('GT ' + ev.fields.gtVersion),
    );
  }
  function evidencePanel() {
    const ev = evaluation(),
      ds = store.list('Decision'),
      relatedEvidence = store.list('Evidence');
    return panel(
      '근거와 결정',
      'layers',
      '<div class="pad">' + [ev, ...relatedEvidence, ...ds].map((o) => item(o)).join('') + '</div>',
      '<span class="code">' + (1 + relatedEvidence.length + ds.length) + '</span>',
    );
  }
  function jiraPanel(o) {
    return panel(
      'Jira 링크',
      'link',
      '<div class="pad inline-links">' +
        (o.jira?.length ? links(o.jira) : '<span class="hint">연결된 이슈 없음</span>') +
        '</div>',
      btn('jira', '', 'plus', 'iconbtn', byId(o.id) + ' aria-label="Jira 링크 추가"'),
    );
  }
  function inspector(o) {
    const rel = related(o.id);
    const extra = views
      .forObject(o.id)
      .map((v) =>
        panel(v.title, 'graph', '<div class="pad">' + v.items.map((o) => item(o)).join('') + '</div>'),
      )
      .join('');
    return (
      panel(
        '객체 상세',
        'layers',
        '<div class="pad"><div class="tokenline"><span class="kicker">' +
          esc(o.type.toUpperCase()) +
          '</span>' +
          label('r' + o.rev) +
          '</div><h3 style="margin:8px 0">' +
          esc(o.title) +
          '</h3><p class="desc">' +
          esc(o.summary) +
          '</p><div style="margin-top:16px">' +
          rows([
            ['식별 코드', o.code || o.id],
            ['상태', o.status || '기록됨'],
            ['직접 연결', rel.length + '개'],
          ]) +
          btn('history', '변경 이력', 'clock', 'sideaction', byId(o.id)) +
          '</div></div>',
      ) +
      extra +
      jiraPanel(o) +
      panel(
        '연결된 객체',
        'graph',
        '<div class="pad">' +
          (rel.map((n) => item(n)).join('') || empty('아직 연결된 객체가 없습니다.')) +
          '</div>',
      )
    );
  }
  function miniChart(ev) {
    const series = ev.fields.conditions.map((c) => ({
      name: c.label,
      rate:
        c.runs.filter((r) => r.outcome === 'false-positive').length /
        c.runs.filter((r) => r.gt === 'verified').length,
    }));
    const bars = series
      .map(
        (v, i) =>
          '<g><title>' +
          esc(v.name + ' · ' + Math.round(v.rate * 100) + '%') +
          '</title><rect x="' +
          (4 + i * 17) +
          '" y="' +
          (37 - v.rate * 75) +
          '" width="10" height="' +
          Math.max(1, v.rate * 75) +
          '" rx="1.5" fill="' +
          (i < 3 ? 'var(--blue)' : 'var(--teal)') +
          '"/></g>',
      )
      .join('');
    return (
      '<button class="hero-chart" data-a="view" data-id="eval" aria-label="조건별 오검출률 평가 보기"><span class="tiny">조건별 오검출률</span><svg viewBox="0 0 106 41" aria-hidden="true"><path d="M0 38h106" stroke="var(--dim)" opacity=".4"/>' +
      bars +
      '</svg><small>EQ-A01&nbsp; / &nbsp;EQ-B02</small></button>'
    );
  }
  function ops() {
    const o = get(session.obj) || incident(),
      inc = incident(),
      ev = evaluation();
    const tab = (id, title, ico) =>
      btn(
        'view',
        title,
        ico,
        'tab ' + (id === session.view ? 'sel' : ''),
        byId(id) + ' aria-pressed="' + (id === session.view) + '"',
      );
    const f = inc.fields;
    const statePanel = panel(
      '대응 상태',
      'pulse',
      '<div class="pad">' +
        rows([
          ['영향도', f.severity],
          ['임시 대응', f.containment],
          ['근본 원인', f.rootCause],
          ['영구 조치', f.permanentFix],
          ['검증', f.verification],
          ['원인 후보', f.candidate],
          ['레시피', f.recipeVersion],
        ]) +
        btn(
          'contain',
          f.containment === '임시 복구' ? '임시 복구 기록됨' : '임시 복구 기록',
          'save',
          'sideaction',
          f.containment === '임시 복구' ? 'disabled' : '',
        ) +
        '</div>',
      label(inc.code),
    );
    const noteRefs = related(inc.id).filter((n) => n.type === 'Note');
    const notesPanel = panel(
      '연결된 조사 노트',
      'note',
      '<div class="pad">' +
        (noteRefs.map((n) => item(n)).join('') || item(get('note-1'))) +
        btn('new-linked', '조사 노트 추가', 'plus', 'sideaction') +
        '</div>',
    );
    let body = '';
    if (session.view === 'eval')
      body =
        matrix() +
        panel(
          '평가 버전',
          'clock',
          '<div class="pad"><p class="desc">' +
            esc(ev.summary) +
            '</p><div class="buttons" style="margin-top:12px">' +
            btn('analysis', '분석 참조', 'link') +
            btn('revise', '결과 개정', 'eval') +
            btn('decision', '조건부 결정 기록', 'decision', 'primary') +
            '</div></div>',
          label('r' + ev.rev),
        );
    else if (session.view === 'decisions')
      body =
        store
          .list('Decision')
          .slice()
          .reverse()
          .map((d) => {
            const snap = d.fields.snapshot || {};
            return panel(
              d.title,
              'decision',
              '<div class="pad"><p class="desc">' +
                esc(d.summary) +
                '</p><div style="margin:12px 0">' +
                rows([
                  ['동결한 평가', snap.evaluationTitle || ev.title],
                  ['당시 평가 결과', snap.summary || '기존 집계'],
                  ['현재 평가 결과', ev.summary],
                  ['검토한 대안', (d.fields.alternatives || []).join(' / ')],
                  ['평가 리비전', snap.evaluationRev ?? '—'],
                  ['기준값 버전', snap.gtVersion || '—'],
                  ['후속 조건', (d.fields.conditions || []).join(' · ') || '—'],
                ]) +
                '</div><p class="hint">' +
                esc((snap.evidence || []).map((e) => e.title + ' r' + e.rev).join(' · ')) +
                '</p></div>',
              label(d.code || 'Decision'),
            );
          })
          .join('') + btn('decision', '조건부 결정 기록', 'plus', 'primary');
    else body = nodes() + evidencePanel();
    work.innerHTML =
      mast('운영 콘솔', '장애 조사 및 검증', btn('open', '조사 노트 열기', 'note', 'quiet', byId('note-1'))) +
      '<section class="casehero"><div class="herotext"><div class="tokenline"><span class="kicker">INCIDENT &nbsp;/&nbsp; ' +
      esc(inc.code) +
      '</span><span class="tag warn">' +
      I('incident', 12) +
      '영향도 ' +
      esc(f.severity) +
      '</span></div><h2>' +
      esc(inc.title) +
      '</h2><p class="summary">' +
      esc(inc.summary) +
      '</p></div>' +
      miniChart(ev) +
      '</section><div class="tabs">' +
      tab('impact', '영향 분석', 'graph') +
      tab('eval', '평가 스튜디오', 'eval') +
      tab('decisions', '결정 기록', 'decision') +
      '</div><div class="board"><div class="stack">' +
      body +
      '</div><aside class="stack">' +
      (o.id === 'inc-1' ? statePanel + notesPanel + jiraPanel(inc) : inspector(o)) +
      '</aside></div>';
  }

  function notes() {
    const n = get(session.note) || get('note-1'),
      pos = session.positions[n.id];
    conflictBody = loadRecovery(n.id);
    const tabList = session.tabs
      .filter((id) => get(id)?.type === 'Note')
      .map((id) => btn('open', get(id).title, 'note', 'doc-tab ' + (id === n.id ? 'sel' : ''), byId(id)))
      .join('');
    const refs = related(n.id),
      approval = n.fields.approval;
    const ed =
      '<section class="panel"><div class="notehead"><div class="tokenline"><span class="kicker">PERSONAL NOTE</span>' +
      label(n.code || 'PAGE') +
      '</div><h2>' +
      esc(n.title) +
      '</h2><div class="buttons" style="margin-top:10px">' +
      btn('rename', '이름 변경', null, 'quiet') +
      btn('move', '이동', 'move') +
      btn('bind', '업무 연결', 'graph') +
      btn('history', '이력', 'clock', 'quiet', byId(n.id)) +
      '</div></div><div id="editor" class="editor-shell"></div><div class="panelnote row">' +
      I('lock', 14) +
      '<span id="save-status">이 브라우저에 저장됨</span>' +
      btn('recover', '복구 초안 열기', null, 'quiet', 'id="recover-btn" ' + (conflictBody ? '' : 'hidden')) +
      '</div></section>';
    const side =
      panel(
        '업무 연결',
        'graph',
        '<div class="pad">' +
          (refs.map((o) => item(o)).join('') ||
            empty('업무를 연결하면 해당 객체에서도 이 노트를 열 수 있습니다.')) +
          '</div>',
      ) +
      jiraPanel(n) +
      panel(
        '팀 지식',
        'decision',
        '<div class="pad"><p class="desc">' +
          esc(
            approval
              ? '검토 기록 · 게시 버전 ' + approval.version + ' · ' + approval.reviewer
              : '게시할 본문과 근거를 직접 선택합니다.',
          ) +
          '</p><div class="buttons" style="margin-top:10px">' +
          btn('published', '게시본 확인', 'note') +
          '</div></div>',
      );
    work.innerHTML =
      mast(
        '노트 보관함',
        pub.mode === 'offline' ? '개인 보관함 · 로컬 저장' : '개인 보관함 · ' + pub.user,
        btn('new', '하위 페이지', 'plus') +
          btn('split', session.split ? '분할 닫기' : '분할 보기', 'split') +
          btn('publish', '팀에 게시', 'send', 'primary'),
      ) +
      '<div class="doc-tabs" aria-label="열린 페이지">' +
      tabList +
      '</div>' +
      (session.split
        ? '<label class="row small">노트 너비 <input id="splitter" type="range" min="35" max="65" value="' +
          session.splitSize +
          '"></label><div class="split-grid" id="split-grid">' +
          ed +
          '<aside class="stack">' +
          nodes() +
          matrix() +
          '</aside></div><div class="stack" style="margin-top:14px">' +
          side +
          '</div>'
        : '<div class="notesgrid"><div>' + ed + '</div><aside class="stack">' + side + '</aside></div>');
    if (session.split) applySplit();
    const token = ++editorToken;
    editorId = n.id;
    editRev = store.revision(n.id);
    editorBaseline = store.body(n.id);
    editor = GPTEditor.mount(Q('#editor'), {
      body: store.body(n.id),
      onChange(body) {
        if (token === editorToken) writeBody(n.id, body);
      },
      onError(e) {
        setSave(e.message || String(e), true);
      },
    });
    if (conflictBody?.id === n.id) setSave('저장되지 않은 복구 초안 있음', true);
    const focus = restoreFocus;
    restoreFocus = false;
    if (pos)
      requestAnimationFrame(() => {
        if (editorId === n.id) restorePosition(n.id, focus);
      });
  }
  function applySplit() {
    const el = Q('#split-grid');
    if (el)
      el.style.gridTemplateColumns =
        innerWidth > 900
          ? 'minmax(0,' + session.splitSize + 'fr) minmax(0,' + (100 - session.splitSize) + 'fr)'
          : '';
  }
  function searchDialog(bind = false) {
    showDialog(
      bind ? '노트에 업무 연결' : '워크스페이스 검색',
      field('제목 · 코드 · 본문', '<input id="query" type="search" autocomplete="off" autofocus>') +
        '<div class="scrolllist" id="results"></div>',
      bind ? 'bind' : 'find',
    );
    searchResults();
  }
  function searchResults() {
    const q = Q('#query').value.trim(),
      bind = modalType === 'bind';
    const found = store.search(q, 50).filter((o) => !bind || o.type !== 'Note');
    Q('#results').innerHTML =
      found
        .map(
          (o) =>
            '<button class="searchrow" data-a="' +
            (bind ? 'do-bind' : 'open') +
            '" ' +
            byId(o.id) +
            '>' +
            I(glyph(o), 16) +
            '<b>' +
            esc(o.title) +
            '</b><small>' +
            esc(o.code || tname(o)) +
            '</small></button>',
        )
        .join('') || empty('검색 결과가 없습니다.');
  }
  function noteForm(kind) {
    const n = get(session.note),
      isNew = ['new', 'new-linked'].includes(kind);
    const title = isNew ? '페이지 만들기' : kind === 'rename' ? '페이지 이름 변경' : '상위 페이지 이동';
    const parent =
      isNew || kind === 'move'
        ? field(
            '상위 페이지',
            '<select id="parent-page"><option value="">보관함 최상위</option>' +
              store
                .list('Note')
                .filter((o) => isNew || o.id !== n.id)
                .map(
                  (o) =>
                    '<option value="' +
                    esc(o.id) +
                    '" ' +
                    (o.id === (kind === 'move' ? n.parentId : kind === 'new-linked' ? 'note-root' : n.id)
                      ? 'selected'
                      : '') +
                    '>' +
                    esc(o.title) +
                    ' · ' +
                    esc(o.code || o.id) +
                    '</option>',
                )
                .join('') +
              '</select>',
          )
        : '';
    showDialog(
      title,
      (kind === 'move'
        ? ''
        : field(
            '페이지 이름',
            '<input id="field-title" maxlength="160" value="' + (isNew ? '' : esc(n.title)) + '" autofocus>',
          )) +
        parent +
        '<div class="buttons">' +
        btn('save-page', isNew ? '만들기' : '저장', 'save', 'primary', 'data-kind="' + kind + '"') +
        '</div>',
    );
  }
  function editForm(kind, id) {
    const isJira = kind === 'jira';
    const title = isJira ? 'Jira 이슈 연결' : kind === 'decision' ? '조건부 결정 기록' : '평가 결과 개정';
    const textLabel = isJira ? 'Jira 이슈 URL' : kind === 'decision' ? '결정 제목' : '개정 결과와 근거';
    showDialog(
      title,
      field(
        textLabel,
        isJira
          ? '<input type="url" id="entry" placeholder="https://jira.example.test/browse/DEMO-123" autofocus>'
          : '<textarea id="entry" autofocus></textarea>',
      ) +
        (kind === 'decision'
          ? field(
              '검토한 대안 · 한 줄에 하나',
              '<textarea id="options">주 검사기 재검증&#10;대체 설비 조건부 사용</textarea>',
            ) + field('후속 검증 조건', '<input id="condition" placeholder="예: 미취득 2회 재검증">')
          : '') +
        '<div class="buttons">' +
        btn(
          'save-entry',
          '저장',
          'save',
          'primary',
          byId(id) + ' data-kind="' + kind + '" data-rev="' + get(id).rev + '"',
        ) +
        '</div>',
    );
  }
  function sourceOptions(id, body) {
    const n = get(id),
      jira = [
        ...new Map(
          [...(n.jira || []), ...(GPTEditor.jiraLinks?.(body) || [])].map((j) => [j.url, j]),
        ).values(),
      ];
    return (
      related(id)
        .filter((o) => o.type === 'Evidence')
        .map(
          (o) =>
            '<label class="row"><input type="checkbox" name="evidence" value="' +
            esc(o.id) +
            '"> ' +
            esc(o.title) +
            ' · r' +
            o.rev +
            '</label>',
        )
        .join('') +
      jira
        .map(
          (j) =>
            '<label class="row"><input type="checkbox" name="jira" value="' +
            esc(j.url) +
            '"> ' +
            esc(j.key) +
            '</label>',
        )
        .join('')
    );
  }
  function publishForm() {
    if (conflictBody?.id === session.note) throw Error('복구 초안을 먼저 확인하세요.');
    const n = get(session.note),
      body = store.body(n.id),
      draft = publicDrafts.get(n.id);
    showDialog(
      '팀 게시 준비',
      '<p class="hint">' +
        esc(pub.destination) +
        '에 게시할 부분을 선택하세요. 개인 원본은 이 브라우저에 남습니다.</p>' +
        field('공개 제목', '<input id="public-title" value="' + esc(n.title) + '">') +
        field('공개 본문', '<textarea id="excerpt" autofocus></textarea>') +
        btn('use-body', '본문 텍스트 가져오기', 'note') +
        '<div class="field"><span>함께 공개할 근거 · Jira</span>' +
        sourceOptions(n.id, body) +
        '</div><div class="buttons">' +
        btn('preview-send', '게시 미리보기', 'arrow', 'primary') +
        '</div>',
      'publish-form',
    );
    if (draft) {
      Q('#public-title').value = draft.title;
      Q('#excerpt').value = draft.text;
      for (const el of dc.querySelectorAll('input[type=checkbox]'))
        el.checked = draft[el.name]?.includes(el.value) || false;
    }
  }
  function savePublicDraft() {
    const select = (name) =>
      [...dc.querySelectorAll('input[name="' + name + '"]:checked')].map((el) => el.value);
    publicDrafts.put(session.note, {
      title: Q('#public-title').value,
      text: Q('#excerpt').value,
      evidence: select('evidence'),
      jira: select('jira'),
    });
  }
  const readState = () => ++readSerial;
  async function teamLibrary() {
    const serial = readState();
    showDialog('팀 게시물', '<p class="hint">팀 게시물 확인 중…</p>', 'team');
    const records = await pub.list();
    if (!dlg.open || modalType !== 'team' || serial !== readSerial) return;
    showDialog(
      '팀 게시물',
      records.length
        ? '<div class="scrolllist">' +
            records
              .map(
                (r) =>
                  '<button class="searchrow" data-a="read-team" data-page="' +
                  esc(r.pageId) +
                  '">' +
                  I('note', 16) +
                  '<b>' +
                  esc(r.title) +
                  '</b><small>' +
                  esc(r.approval ? '검토 승인 · ' : '') +
                  'v' +
                  esc(r.version) +
                  '</small></button>',
              )
              .join('') +
            '</div>'
        : empty('읽을 수 있는 팀 게시물이 없습니다.'),
      'team',
    );
  }
  async function viewPublished(pageId = null) {
    const n = get(session.note),
      serial = readState();
    showDialog('팀 게시본', '<p class="hint">게시 버전 확인 중…</p>', 'remote');
    remotePageId = pageId;
    const r = pageId ? await pub.readPage(pageId) : await pub.read(n.id);
    if (!dlg.open || modalType !== 'remote' || serial !== readSerial) return;
    if (!r) {
      showDialog('팀 게시본', empty('이 페이지의 팀 게시본이 없습니다.'));
      return;
    }
    const approved = r.approval,
      reviewed = !!approved;
    const verified = (pageId ? [] : related(n.id)).filter(
      (o) => o.type === 'Evidence' && o.status === '검토됨',
    );
    const options = verified
      .map((e) => '<option value="' + esc(e.id) + '">' + esc(e.title) + ' · r' + e.rev + '</option>')
      .join('');
    showDialog(
      '팀 게시본',
      '<div class="tokenline">' +
        label('v' + r.version) +
        label(reviewed ? '검토 승인 기록 있음' : '검토 대기') +
        '</div><h3 style="margin:12px 0">' +
        esc(r.title) +
        '</h3><pre class="previewtext">' +
        esc(r.text) +
        '</pre>' +
        (reviewed
          ? '<p class="hint">' +
            esc(
              approved.reviewer +
                ' · ' +
                approved.scope +
                ' · 원본 v' +
                approved.sourceVersion +
                ' · 기록 계정 ' +
                approved.by,
            ) +
            '</p>'
          : options
            ? '<p class="hint">선택한 근거, 검토자, 적용 범위가 이 공개 게시물의 다음 버전에 포함됩니다.</p>' +
              field('검토 근거', '<select id="review-evidence">' + options + '</select>') +
              field(
                '검토자',
                '<input id="reviewer" value="' +
                  esc(pub.user) +
                  '" ' +
                  (pub.mode === 'confluence' ? 'readonly' : '') +
                  '>',
              ) +
              field('적용 범위', '<input id="review-scope">') +
              btn(
                'approve',
                '이 버전 검토 승인',
                'decision',
                'primary',
                'data-page="' + esc(r.pageId) + '" data-version="' + r.version + '"',
              )
            : pageId
              ? ''
              : '<p class="hint">검토된 근거를 노트에 연결하면 승인 기록을 남길 수 있습니다.</p>'),
      'remote',
    );
  }
  async function dispatch(action, b) {
    const id = b?.dataset.id,
      kind = b?.dataset.kind;
    switch (action) {
      case 'history': {
        const actions = {
          body: '본문 편집',
          decision: '결정 기록',
          createNote: '페이지 생성',
          rename: '이름 변경',
          move: '상위 페이지 이동',
          link: '업무 연결',
          jira: 'Jira 연결',
          contain: '임시 복구',
          reviseEvaluation: '평가 개정',
          approveKnowledge: '지식 검토 승인',
        };
        const events = store.history(id);
        showDialog(
          '변경 이력',
          events.length
            ? '<ol class="history">' +
                events
                  .map(
                    (e) =>
                      '<li><b>' +
                      esc(actions[e.action] || e.action) +
                      ' · r' +
                      e.rev +
                      '</b><small>' +
                      esc(new Date(e.at).toLocaleString('ko-KR')) +
                      ' · ' +
                      (e.applied ? '반영됨' : '충돌 보존') +
                      '</small></li>',
                  )
                  .join('') +
                '</ol>'
            : empty('합성 초기 데이터입니다. 이후 변경부터 기록합니다.'),
        );
        break;
      }
      case 'menu':
        Q('#shell').classList.toggle('showrail');
        break;
      case 'close':
        close();
        break;
      case 'theme': {
        session.theme = session.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = session.theme;
        persist();
        break;
      }
      case 'ops':
        session.space = 'ops';
        render();
        break;
      case 'notes':
        visit(session.note);
        break;
      case 'view':
        session.view = id;
        session.obj = id === 'eval' ? 'eval-1' : id === 'decisions' ? 'decision-1' : 'inc-1';
        render();
        break;
      case 'open':
      case 'object':
        visit(id);
        break;
      case 'find':
        searchDialog();
        break;
      case 'bind':
        searchDialog(true);
        break;
      case 'do-bind':
        store.link(session.note, id, get(session.note).rev);
        close();
        render();
        notify('노트와 업무를 연결했습니다.');
        break;
      case 'new':
      case 'new-linked':
      case 'rename':
      case 'move':
        noteForm(action);
        break;
      case 'save-page': {
        const parent = Q('#parent-page')?.value || null,
          title = Q('#field-title')?.value.trim();
        if (kind !== 'move' && !title) throw Error('페이지 이름을 입력하세요.');
        if (kind === 'move') store.move(session.note, parent, get(session.note).rev);
        else if (kind === 'rename') store.rename(session.note, title, get(session.note).rev);
        else {
          const n = store.createNote(title, parent);
          if (kind === 'new-linked') store.link(n.id, 'inc-1', n.rev);
          visit(n.id);
          break;
        }
        close();
        render();
        break;
      }
      case 'split':
        session.split = !session.split;
        render();
        break;
      case 'contain':
        store.contain('inc-1', incident().rev);
        render();
        notify('임시 복구를 기록했습니다. 원인 검증은 진행 중입니다.');
        break;
      case 'jira':
        editForm('jira', id);
        break;
      case 'analysis': {
        const a = evaluation().fields.analysis,
          source = get(a.sourceId);
        showDialog(
          '분석 세션 참조',
          '<div class="tokenline">' +
            label('Manifest v' + a.schemaVersion) +
            '</div><div style="margin:14px 0">' +
            rows([
              ['분석 도구', a.tool + ' ' + a.toolVersion],
              ['입력 버전', a.sourceId + ' · r' + a.sourceRev],
              [
                '원본 상태',
                !source ? '찾을 수 없음' : source.rev !== a.sourceRev ? '현재 버전이 다름' : '기록과 일치',
              ],
            ]) +
            '</div>' +
            (source ? item(source) : ''),
        );
        break;
      }
      case 'decision':
      case 'revise':
        editForm(action, 'eval-1');
        break;
      case 'save-entry': {
        const val = Q('#entry').value.trim(),
          rev = Number(b.dataset.rev);
        if (!val) throw Error('내용을 입력하세요.');
        if (kind === 'jira') store.addJira(id, val, rev);
        else if (kind === 'decision') {
          const options = Q('#options')
              .value.split(/\n/)
              .map((s) => s.trim())
              .filter(Boolean),
            condition = Q('#condition').value.trim();
          if (options.length < 2 || !condition) throw Error('대안 두 개와 후속 검증 조건을 입력하세요.');
          const d = store.recordDecision(
            id,
            { title: val, alternatives: options, conditions: [condition] },
            rev,
          );
          session.obj = d.id;
          session.view = 'decisions';
        } else store.reviseEvaluation(id, val, rev);
        close();
        render();
        notify('기록했습니다.');
        break;
      }
      case 'recover': {
        if (!conflictBody) break;
        showDialog(
          '복구 초안',
          '<p>현재 버전을 보존하면서 작성 내용을 새 개인 페이지로 복구합니다.</p>' +
            btn('recover-copy', '새 페이지로 복구', 'note', 'primary'),
        );
        break;
      }
      case 'recover-copy': {
        const recovery = conflictBody;
        if (!recovery.copyId) {
          recovery.copyId = crypto.randomUUID();
          recovery.copyTitle = (get(recovery.id)?.title || '페이지') + ' · 복구';
          recovery.updated = Math.max(Date.now(), (recovery.updated || 0) + 1);
          rememberConflict(recovery);
        }
        const n = store.createNote(recovery.copyTitle, null, recovery.copyId);
        if (store.body(n.id) !== recovery.body)
          store.saveBody(n.id, recovery.body, 1, GPTEditor.plainText(recovery.body));
        if (editor) {
          editorToken++;
          editor.destroy();
          editor = null;
          editorId = null;
        }
        clearRecovery(recovery.id);
        conflictBody = null;
        visit(n.id);
        break;
      }
      case 'publish':
        publishForm();
        break;
      case 'use-body':
        Q('#excerpt').value = GPTEditor.publishText(store.body(session.note));
        savePublicDraft();
        break;
      case 'preview-send': {
        const n = get(session.note),
          text = Q('#excerpt').value.trim(),
          title = Q('#public-title').value.trim();
        if (!text || !title) throw Error('공개할 제목과 본문을 입력하세요.');
        const selected = (name) =>
          [...dc.querySelectorAll('input[name="' + name + '"]:checked')].map((el) => el.value);
        savePublicDraft();
        const serial = readState();
        const preview = await pub.prepare({
          noteId: n.id,
          title,
          text,
          jira: selected('jira'),
          evidence: selected('evidence').map((id) => {
            const e = get(id);
            return e.title + ' · ' + e.code + ' · r' + e.rev;
          }),
        });
        if (serial !== readSerial || !dlg.open) return;
        staged = preview;
        showDialog(
          '게시 미리보기',
          '<p class="hint">' +
            esc(preview.destination) +
            ' · ' +
            esc(preview.expectedVersion ? '버전 ' + preview.expectedVersion + ' 개정' : '새 게시') +
            '</p><h3>' +
            esc(title) +
            '</h3><pre class="previewtext">' +
            esc(text) +
            '</pre><p>' +
            [...preview.evidence, ...preview.jira].map(esc).join('<br>') +
            '</p>' +
            (preview.previousText
              ? '<details><summary>이전 게시 본문</summary><pre class="previewtext">' +
                esc(preview.previousText) +
                '</pre></details>'
              : '') +
            '<div class="buttons">' +
            btn('confirm-send', '팀에 게시 확정', 'send', 'primary') +
            '</div>',
          'send',
        );
        break;
      }
      case 'confirm-send': {
        if (!staged) return;
        const serial = readState(),
          intent = staged;
        const result = await pub.publish(intent);
        publicDrafts.remove(intent.noteId);
        if (serial !== readSerial || !dlg.open) return;
        showDialog(
          '팀 게시 완료',
          '<p>' +
            esc(result.title) +
            ' · v' +
            result.version +
            '</p><p class="hint">게시한 버전은 검토 대기 상태입니다.</p><div class="buttons">' +
            btn('published', '게시본 확인', 'note', 'primary') +
            '</div>',
        );
        break;
      }
      case 'published':
        await viewPublished();
        break;
      case 'team':
        await teamLibrary();
        break;
      case 'read-team':
        await viewPublished(b.dataset.page);
        break;
      case 'approve': {
        const n = get(session.note),
          pageId = b.dataset.page,
          version = Number(b.dataset.version),
          reviewer = Q('#reviewer').value.trim(),
          scope = Q('#review-scope').value.trim(),
          evidenceId = Q('#review-evidence').value;
        if (!reviewer || !scope) throw Error('검토자와 적용 범위를 입력하세요.');
        const latest = await pub.read(n.id);
        if (!latest || String(latest.pageId) !== pageId || latest.version !== version)
          throw Error('게시 버전이 바뀌었습니다. 게시본을 다시 확인하세요.');
        const evidence = related(n.id).find(
          (x) => x.id === evidenceId && x.type === 'Evidence' && x.status === '검토됨',
        );
        if (!evidence) throw Error('노트에 연결된 검토 근거를 확인하세요.');
        const result = await pub.review({
          noteId: n.id,
          pageId,
          version,
          reviewer,
          scope,
          evidence: [evidence.title + ' · ' + evidence.code + ' · r' + evidence.rev],
        });
        try {
          store.approveKnowledge(
            n.id,
            { pageId, version: result.version, reviewer, scope, evidenceId },
            n.rev,
          );
        } catch {
          close();
          render();
          notify('팀 승인은 저장됐습니다. 개인 기록을 갱신하지 못했습니다.');
          break;
        }
        close();
        render();
        notify('팀 게시본 v' + result.version + '에 검토 승인을 기록했습니다.');
        break;
      }
    }
  }
  function run(action, b) {
    if (!ready || b?.disabled) return;
    if (editor) {
      writeBody(editorId, editor.flush());
      commitBody();
    }
    if (b?.tagName === 'BUTTON') b.disabled = true;
    Promise.resolve(dispatch(action, b))
      .catch((e) => {
        if (dlg.open) {
          const err = Q('#dialog-error');
          if (err) err.textContent = e.message;
          if ([401, 403, 404].includes(e.status)) {
            showDialog('접근할 수 없음', '<p class="err">' + esc(e.message) + '</p>');
          } else if (e.status === 409) {
            staged = null;
            Q('[data-a="confirm-send"]')?.remove();
            Q('#dialog-error')?.insertAdjacentHTML(
              'afterend',
              btn('publish', '최신 버전으로 다시 검토', 'clock'),
            );
          }
        } else notify(e.message || '요청 처리에 실패했습니다.');
      })
      .finally(() => {
        if (b?.isConnected && b.tagName === 'BUTTON') b.disabled = false;
      });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || b.closest('#editor')) return;
    run(b.dataset.a, b);
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'query') searchResults();
    if (modalType === 'publish-form') {
      try {
        savePublicDraft();
      } catch (err) {
        Q('#dialog-error').textContent = err.message;
      }
    }
    if (e.target.id === 'splitter') {
      session.splitSize = Number(e.target.value);
      applySplit();
      persist();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229 || !ready) return;
    if (e.key === 'Escape' && dlg.open) {
      e.preventDefault();
      close();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchDialog();
      return;
    }
    if (modalType === 'find' || modalType === 'bind') {
      const buttons = [...dc.querySelectorAll('#results button')],
        idx = buttons.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        buttons[(idx + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
      }
      if (e.key === 'Enter' && e.target.id === 'query') {
        e.preventDefault();
        buttons[0]?.click();
      }
    }
    const graph = e.target.closest('.graphnode');
    if (graph && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      run('object', graph);
    }
    if (e.key === 'Escape' && !dlg.open) Q('#shell').classList.remove('showrail');
  });
  window.addEventListener('pagehide', () => {
    if (ready) {
      if (editor) {
        writeBody(editorId, editor.flush());
        commitBody();
        position();
      }
      persist();
    }
  });
  let syncFocus = false;
  const embedded = document.documentElement.dataset.host === 'confluence';
  async function recheck() {
    if (!ready || !embedded || syncFocus || document.hidden) return;
    syncFocus = true;
    try {
      const current = await GPTPublish.connect({ embedded: true });
      if (current.scope !== pub.scope) throw Error('사용자가 변경되었습니다.');
      if (modalType === 'remote') await viewPublished(remotePageId);
      else if (modalType === 'team') await teamLibrary();
    } catch {
      ready = false;
      close();
      Q('#shell').hidden = true;
      location.reload();
    } finally {
      syncFocus = false;
    }
  }
  window.addEventListener('focus', recheck);
  document.addEventListener('visibilitychange', recheck);
  try {
    pub = await GPTPublish.connect({ embedded });
    publicDrafts = GPTPublishDrafts.open(pub.scope);
    sessionKey = 'gptv01.workspace.v1.' + pub.scope;
    store = GPTDomain.open({ scope: pub.scope });
    views = GPTViews.open(store);
    for (const id of ['evidence', 'methods']) views.enable(id, 1, 'relations:read');
    let tabToken = sessionStorage.getItem(sessionKey + '.tab');
    if (!tabToken) {
      tabToken = crypto.randomUUID();
      sessionStorage.setItem(sessionKey + '.tab', tabToken);
    }
    draftKey = sessionKey + '.draft.' + tabToken;
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(sessionKey));
      for (const [storage, key] of [
        [localStorage, draftKey],
        [sessionStorage, sessionKey + '.recovery'],
      ]) {
        const prior = JSON.parse(storage.getItem(key));
        if (prior?.id && typeof prior.body === 'string' && checkpoint(storage, prior))
          storage.removeItem(key);
      }
    } catch {
      notify('이전 화면 설정을 읽지 못했습니다.');
    }
    if (saved) {
      session = { ...session, ...saved };
      session.tabs = Array.isArray(session.tabs)
        ? session.tabs.filter((id) => get(id)?.type === 'Note')
        : ['note-1'];
      session.positions ||= {};
      if (get(session.note)?.type !== 'Note') session.note = 'note-1';
      if (!get(session.obj)) session.obj = 'inc-1';
    }
    restoreFocus = session.space === 'notes';
    ready = true;
    render();
  } catch (e) {
    work.innerHTML =
      '<section class="panel pad"><h1>워크스페이스를 열 수 없습니다</h1><p class="err">' +
      esc(e.message) +
      '</p><p>페이지 접근 권한과 브라우저 저장소를 확인한 뒤 새로고침하세요.</p></section>';
    console.error('GPTv1 초기화 실패', e.name);
  }
})();
