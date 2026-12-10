/* 지식 카드는 한 건씩 저장한다. 검색과 조합 입력 중에는 편집 DOM을 교체하지 않는다. */
(function () {
  'use strict';
  const stages = ['관찰', '가설', '검증', '표준'];
  const fields = {title:'제목', stage:'단계', step:'제품 · 스텝', tool:'설비', defect:'결함', note:'관찰 · 가설', evidence:'검증 근거 · 조치'};
  let cards = [], draft = null, original = null, undo = null;
  let query = '', status = 'initial', busy = false, bound = false;
  const newId = () => 'K-' + Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(16).padStart(8,'0')).join('');
  const find = id => cards.find(card => card.id === id) || null;
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  function stepOptions(c) {
    return c.products().flatMap(p => c.pts(p.id).map(s => ({
      label:p.id + ' / ' + s.code + ' · ' + s.name + (s.uid ? ' (' + s.uid + ')' : ''),
      target:c.plain ? (s.uid ? 'gridrow:' + s.uid : '') : 'step:' + p.id + '/' + s.code + '/his'
    })));
  }
  const matches = card => Object.keys(fields).some(k => String(card[k] || '').toLowerCase().includes(query.trim().toLowerCase()));
  function button(c, action, label, primary) {
    return '<button class="btn sm' + (primary ? ' pri' : '') + '"' + c.A(c.action(action)) + '>' + label + '</button>';
  }
  function applyFilter(root) {
    let visible = 0;
    for (const row of root.querySelectorAll('[data-knowledge-row]')) {
      row.hidden = !matches(find(row.dataset.knowledgeRow));
      if (!row.hidden) visible++;
    }
    root.querySelector('[data-knowledge-empty]').hidden = !!(visible || draft);
  }
  function bind() {
    if (bound) return;
    bound = true;
    document.getElementById('mi').addEventListener('input', event => {
      const field = event.target, root = field.closest('[data-knowledge]');
      if (!root) return;
      if (field.hasAttribute('data-knowledge-query')) {
        query = field.value;
        applyFilter(root);
      } else if (draft && Object.hasOwn(fields, field.name)) draft[field.name] = field.value;
    });
  }
  async function load(c) {
    status = 'loading';
    try {
      cards = await c.load();
      status = 'ready';
    } catch {
      status = 'failed'; // 저장소가 원인을 알린다. 재시도는 사용자가 선택한다.
    }
    c.render(true);
  }
  function editor(c) {
    const steps = stepOptions(c);
    const controls = Object.entries(fields).map(([key,label]) => {
      const value = c.esc(draft[key] || '');
      let control;
      if (key === 'stage') {
        control = '<select name="stage" aria-label="단계">' + stages.map(s => '<option' + (draft.stage === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>';
      } else if (key === 'note' || key === 'evidence') {
        control = '<textarea rows="2" name="' + key + '">' + value + '</textarea>';
      } else {
        control = '<input name="' + key + '" value="' + value + '"' + (key === 'step' ? ' list="mi-knowledge-steps"' : '') + '>';
      }
      return '<label class="kn-' + key + '">' + label + control + '</label>';
    }).join('');
    const changed = !same(original, find(draft.id));
    return '<fieldset class="card kn-edit"' + (busy ? ' disabled' : '') + '>' + controls +
      '<datalist id="mi-knowledge-steps">' + steps.map(s => '<option value="' + c.esc(s.label) + '"></option>').join('') + '</datalist>' +
      '<div class="kn-actions">' + (changed ? '다른 사용자가 이 카드를 변경했어요. ' : '') +
      button(c,'save',changed ? '새 카드로 저장' : '저장',true) + button(c,'cancel','취소') +
      (original && !changed ? button(c,'remove','삭제') : '') + '</div></fieldset>';
  }
  function row(c, card, targets) {
    const cell = (key, fallback) => '<button class="btn sm"' + c.A(c.action('edit:' + card.id + ':' + key)) +
      ' title="' + fields[key] + ' 편집">' + c.esc(card[key] || fallback) + '</button>';
    return '<article class="card" data-knowledge-row="' + c.esc(card.id) + '"' + (matches(card) ? '' : ' hidden') + '><div class="kn-line">' +
      cell('stage','관찰') + cell('title','제목') + '</div><div class="kn-line">' + cell('step','스텝 연결') + cell('tool','설비 연결') +
      cell('defect','결함 연결') + (targets.has(card.stepTarget) ? '<button class="btn sm"' + c.A(card.stepTarget) + '>연결 스텝 열기</button>' : '') +
      '</div>' + (card.note ? '<div class="kn-note">' + c.esc(card.note) + '</div>' : '') +
      (card.evidence ? '<div class="kn-note t3">검증 근거 · ' + c.esc(card.evidence) + '</div>' : '') + '</article>';
  }
  async function persist(c, before, after, reverse) {
    busy = true;
    c.render(true);
    try {
      cards = await c.save(after ? [after] : [], after ? [] : [before.id]);
      undo = reverse ? null : {before, after};
      original = draft = null;
    } catch {
      await load(c); // 최신본을 읽고 원래 초안을 유지한다.
    } finally {
      busy = false;
      c.render(true);
    }
  }
  MI_MODULES.register({
    id:'knowledge', label:'지식 · 노하우 카드', icon:'know',
    render(c, selectedId) {
      bind();
      if (status === 'initial') load(c);
      if (status !== 'ready') return '<h2>노하우 카드</h2>' + (status === 'failed' ? button(c,'retry','다시 불러오기') : '불러오는 중…');
      const list = cards.filter(card => card.id !== draft?.id && (!selectedId || selectedId === card.id));
      const targets = new Set(stepOptions(c).map(s => s.target).filter(Boolean));
      return '<section data-knowledge><style>' +
        '#mi [data-knowledge] [hidden]{display:none}#mi [data-knowledge] .kn-list{display:grid;gap:6px;margin-top:8px}' +
        '#mi [data-knowledge] .kn-edit{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr));gap:6px;border:0;margin:6px 0}' +
        '#mi .kn-edit label{display:grid;gap:2px;font-size:11px;color:var(--text-3)}#mi .kn-edit .kn-title,#mi .kn-edit .kn-actions{grid-column:1/-1}' +
        '#mi [data-knowledge] :is(input,textarea,select){min-width:0;border:1px solid var(--sep);border-radius:5px;background:var(--surface);color:var(--text);font:inherit;padding:4px 6px}' +
        '#mi [data-knowledge] textarea{resize:vertical}#mi .kn-line,#mi .kn-actions{display:flex;align-items:center;gap:4px;flex-wrap:wrap}#mi .kn-line+.kn-line,#mi .kn-note{margin-top:4px}' +
        '#mi .kn-note{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}#mi .kn-line .btn{max-width:100%;overflow:hidden;text-overflow:ellipsis}</style>' +
        '<h2>노하우 카드</h2><div class="kn-line">' + (selectedId ? '<button class="btn sm"' + c.A('go:' + c.route) + '>전체 카드</button>' : '') + '<input type="search" aria-label="지식 검색" placeholder="제목·단계·스텝·설비·결함 검색" data-knowledge-query value="' + c.esc(query) + '">' +
        (!draft && !selectedId ? button(c,'add','카드 추가',true) : '') + (undo && !draft ? button(c,'undo','되돌리기') : '') + '</div>' +
        (draft ? editor(c) : '') + '<div class="kn-list">' + list.map(card => row(c,card,targets)).join('') + '</div>' +
        '<p class="t3" data-knowledge-empty' + (draft || list.some(matches) ? ' hidden' : '') + '>' +
        (cards.length ? '검색 결과가 없어요.' : '등록된 노하우 카드가 없어요.') + '</p>' +
        (!c.plain ? '<details><summary>합성 예시</summary>가설 · 예시 스텝의 줄무늬가 조명 방향에 따라 달라지는지 비교한다.</details>' : '') + '</section>';
    },
    async action(c, value) {
      if (busy) return;
      if (value.startsWith('open:')) { query = ''; c.go(c.route + '/' + value.slice(5)); return; }
      if (value === 'retry') { if (status === 'failed') await load(c); return; }
      if (status !== 'ready') return;
      const [cmd,id,key] = value.split(':');
      if (cmd === 'undo' && undo && !draft) {
        if (!same(find((undo.after || undo.before).id),undo.after)) {
          undo = null;
          c.toast('다른 사용자가 변경한 카드여서 되돌릴 수 없어요');
        } else return persist(c,undo.after,undo.before,true);
      } else if (cmd === 'edit' || cmd === 'add') {
        if (draft) { c.toast('편집 중인 카드를 먼저 저장하거나 취소해 주세요'); return; }
        original = cmd === 'edit' ? find(id) : null;
        if (cmd === 'edit' && !original) return;
        draft = original ? {...original} : {id:newId(),stage:'관찰'};
        c.render(true);
        document.querySelector('#mi .kn-edit [name="' + (Object.hasOwn(fields,key) ? key : 'title') + '"]').focus();
        return;
      } else if (cmd === 'cancel') original = draft = null;
      else if (cmd === 'remove' && original && same(original,find(original.id))) return persist(c,original,null,false);
      else if (cmd === 'save' && draft) {
        if (!draft.title?.trim()) { c.toast('제목을 입력해 주세요'); return; }
        const changed = !same(original,find(draft.id));
        const card = {...draft,id:changed ? newId() : draft.id,title:draft.title.trim()};
        if (draft.step !== original?.step) card.stepTarget = stepOptions(c).find(s => s.label === draft.step)?.target || '';
        return persist(c,changed ? null : original,card,false);
      }
      c.render(true);
    },
    search(c) {
      return cards.map(card => ({label:card.title,detail:[card.stage,card.step,card.tool,card.defect].filter(Boolean).join(' · '),
        action:c.action('open:' + card.id)}));
    }
  });
})();
