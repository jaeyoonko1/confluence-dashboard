/* GPTv1 standalone domain and private, scoped browser persistence. */
(function (global) {
  'use strict';
  const copy = value => structuredClone(value);
  const normalize = text => String(text ?? '').normalize('NFKC').toLocaleLowerCase();
  const uid = () => crypto.randomUUID();
  const fixture = global.GPTDomainFixture;
  const compare = (a,b) => a.sequence - b.sequence || a.id.localeCompare(b.id);
  // Singular limits are per source; inverse navigation never creates a second record.
  const relationTypes = {
    affects:{from:['Incident'],to:['Product','Program']},
    origin:{from:['Incident'],to:['Equipment'],max:1},
    alternative:{from:['Incident'],to:['Equipment']},
    investigates:{from:['Incident'],to:['Evaluation']},
    candidate:{from:['Incident'],to:['Recipe']},
    requires:{from:['Step'],to:['Requirement']},
    uses:{from:['Product'],to:['Step']},
    evaluates:{from:['Program'],to:['Evaluation']},
    checks:{from:['Evaluation'],to:['Requirement']},
    usesEvidence:{from:['Evaluation'],to:['Evidence']},
    basedOn:{from:['Decision'],to:['Evaluation'],max:1},
    references:{from:['Note'],to:['Incident','Product','Program','Equipment','Recipe','Step',
      'Requirement','Evaluation','Decision','Evidence','Note']}
  };

  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }
  function label(value) {
    if (typeof value !== 'string' || !value.trim()) fail('invalid','내용을 입력해 주세요.');
    return value.trim();
  }
  function decisionDetails(text) {
    if (typeof text === 'string') return {title:label(text),
      alternatives:['대체 설비 활용','기존 설비 재검증'],conditions:['후속 반복 측정 검토']};
    const lines = (v,min) => {
      if (!Array.isArray(v) || v.length < min) fail('invalid','결정 대안 두 가지와 후속 조건을 입력해 주세요.');
      const result = [...new Set(v.map(label))];
      if (result.length < min) fail('invalid','결정 대안을 서로 다르게 입력해 주세요.');
      return result;
    };
    return {title:label(text?.title),alternatives:lines(text.alternatives,2),conditions:lines(text.conditions,1)};
  }
  function jiraLink(raw) {
    let url;
    try { url = new URL(raw); } catch { fail('invalid','Jira 이슈의 HTTPS 주소를 입력해 주세요.'); }
    const key = url.pathname.match(/\/browse\/([A-Z][A-Z0-9_]*-[1-9]\d*)\/?$/);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !key) {
      fail('invalid','HTTPS 주소의 /browse/이슈키 형식을 확인해 주세요.');
    }
    return {key:key[1],url:url.href};
  }

  function open({scope, storage = global.localStorage}) {
    const prefix = 'gptv01:v1:' + encodeURIComponent(label(scope)) + ':';
    const eventPrefix = prefix + 'event:';
    const listeners = new Set();
    const unsaved = new Map();
    let objects, links, searchable, bodyRefs, seedBodies, heads;
    let knownLength = -1, sequence = 0, events = [], applied = new Set(), eventIds = new Map();
    function index(obj, text) {
      const prior = searchable.get(obj.id);
      const content = text === undefined ? prior?.content || '' : normalize(text);
      searchable.set(obj.id,{content,meta:normalize([obj.title,obj.code,obj.type,obj.summary,
        ...obj.jira.map(x => x.key)].join(' '))});
    }
    function reset() {
      const seed = fixture.seed();
      objects = new Map(seed.records.map(r => [r.id,r]));
      links = [];
      for (const edge of seed.links) addRelation(...edge);
      seedBodies = seed.bodies;
      bodyRefs = new Map();
      heads = new Map();
      searchable = new Map();
      for (const obj of objects.values()) index(obj,seedBodies[obj.id] || '');
      applied = new Set();
    }
    function requireObject(id, type) {
      const obj = objects.get(id);
      if (!obj || (type && obj.type !== type)) fail('invalid','참조 대상의 종류 또는 ID를 확인해 주세요.');
      return obj;
    }
    function checkParent(id, parentId) {
      for (let p = parentId; p != null; p = requireObject(p,'Note').parentId) {
        if (p === id) fail('invalid','자기 자신 또는 하위 페이지로 이동할 수 없습니다.');
      }
    }
    function addRelation(id,kind,targetId) {
      const rule = relationTypes[kind];
      if (!rule?.from?.includes(requireObject(id).type) || !rule.to.includes(requireObject(targetId).type)) {
        fail('invalid','두 객체 사이에 허용되지 않는 관계입니다.');
      }
      if (id === targetId) fail('invalid','다른 객체를 선택해 주세요.');
      const matches = links.filter(([a,k]) => a === id && k === kind);
      if (matches.some(([, , b]) => b === targetId)) return;
      if (matches.length >= (rule.max ?? Infinity)) fail('invalid','이 관계에는 하나의 대상만 연결할 수 있습니다.');
      links.push([id,kind,targetId]);
    }
    function seedBenchmark(batch) {
      for (const row of batch) {
        const obj = {id:row.id,type:'Note',code:row.id,title:row.title,status:'개인',summary:'',fields:{},jira:[],rev:1,parentId:row.parentId ?? null};
        objects.set(obj.id,obj);
        bodyRefs.set(obj.id,row.id);
        index(obj,row.text);
      }
    }
    function apply(e) {
      const p = e.payload;
      let obj = objects.get(e.objectId);
      if ((obj?.rev || 0) !== e.expectedRev) fail('conflict','다른 창에서 먼저 수정했습니다. 현재 버전과 초안을 확인해 주세요.');
      if (e.baseEvent !== undefined && e.baseEvent !== (heads.get(e.objectId) ?? null)) {
        fail('conflict','같은 버전에서 나뉜 변경입니다. 복구 초안을 확인해 주세요.');
      }
      switch (e.action) {
        case 'benchmark':
          seedBenchmark(p.rows);
          break;
        case 'createNote':
          checkParent(e.objectId,p.parentId);
          obj = {id:e.objectId,type:'Note',code:'N-' + e.objectId.slice(-6).toUpperCase(),title:label(p.title),
            status:'개인',summary:'',fields:{},jira:[],parentId:p.parentId,rev:0};
          break;
        case 'body':
          requireObject(e.objectId,'Note');
          bodyRefs.set(e.objectId,e.objectId + ':' + e.id);
          break;
        case 'rename':
          requireObject(e.objectId,'Note');
          obj = {...obj,title:label(p.title)};
          break;
        case 'move':
          requireObject(e.objectId,'Note');
          checkParent(e.objectId,p.parentId);
          obj = {...obj,parentId:p.parentId};
          break;
        case 'link':
          addRelation(e.objectId,p.kind || 'references',p.targetId);
          break;
        case 'jira': {
          requireObject(e.objectId);
          const item = jiraLink(p.url);
          if (!obj.jira.some(x => x.url === item.url)) obj = {...obj,jira:[...obj.jira,item]};
          break;
        }
        case 'contain':
          requireObject(e.objectId,'Incident');
          obj = {...obj,status:'원인 조사 중',fields:{...obj.fields,containment:'임시 복구'}};
          break;
        case 'reviseEvaluation':
          requireObject(e.objectId,'Evaluation');
          obj = {...obj,summary:label(p.summary),fields:{...obj.fields,resultVersion:obj.fields.resultVersion + 1}};
          break;
        case 'approveKnowledge': {
          requireObject(e.objectId,'Note');
          const evidence = requireObject(p.evidenceId,'Evidence');
          if (evidence.status !== '검토됨' || !links.some(([a,k,b]) =>
            a === e.objectId && k === 'references' && b === p.evidenceId)) {
            fail('invalid','검토한 근거를 이 노트에 먼저 연결해 주세요.');
          }
          if (!Number.isInteger(p.version) || p.version < 1) fail('invalid','게시된 버전을 확인해 주세요.');
          const approval = {pageId:label(String(p.pageId ?? '')),version:p.version,scope:label(p.scope),
            reviewer:label(p.reviewer),at:e.at,noteRev:e.expectedRev,evidence:{
              id:evidence.id,rev:evidence.rev,title:evidence.title,summary:evidence.summary}};
          obj = {...obj,fields:{...obj.fields,approvals:[...(obj.fields.approvals || []),approval],approval}};
          break;
        }
        case 'decision': {
          const evaluation = requireObject(p.evalId,'Evaluation');
          if (evaluation.rev !== p.evalRev) fail('conflict','근거가 갱신되었습니다. 최신 평가를 확인해 주세요.');
          const evidence = links.filter(([a,k]) => a === evaluation.id && k === 'usesEvidence')
            .map(([, , id]) => requireObject(id,'Evidence'));
          const decision = decisionDetails(p.text);
          obj = {id:e.objectId,type:'Decision',code:'D-' + e.objectId.slice(-6).toUpperCase(),rev:0,
            title:decision.title,summary:evaluation.title + '에 대한 조건부 결정',status:'조건부',jira:[],
            fields:{alternatives:decision.alternatives,conditions:decision.conditions,
              snapshot:fixture.snapshot(evaluation,evidence)}};
          links.push([e.objectId,'basedOn',evaluation.id]);
          break;
        }
        default: fail('schema','지원하지 않는 작업입니다.');
      }
      if (obj) {
        obj = {...obj,rev:obj.rev + 1};
        objects.set(obj.id,obj);
        heads.set(obj.id,e.id);
        index(obj,e.action === 'body' ? p.text : undefined);
      }
      applied.add(e.id);
    }
    function replay(e) {
      if (e.schema !== 1) fail('schema','저장 형식의 버전을 확인해 주세요.');
      try { apply(e); } catch (error) {
        // Competing immutable events survive refresh. Their losing body remains recoverable.
        if (error.code !== 'conflict' && error.code !== 'invalid') throw error;
      }
    }
    function refresh() {
      if (knownLength === storage.length) return false;
      const incoming = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (!k?.startsWith(eventPrefix) || eventIds.has(k.slice(eventPrefix.length))) continue;
        const event = JSON.parse(storage.getItem(k));
        if (event.id !== k.slice(eventPrefix.length) || event.schema !== 1) fail('schema','기록의 ID 또는 버전이 올바르지 않습니다.');
        incoming.push(event);
      }
      knownLength = storage.length;
      if (!incoming.length) return false;
      incoming.sort(compare);
      for (const e of incoming) eventIds.set(e.id,e);
      if (events.length && compare(events.at(-1),incoming[0]) >= 0) {
        events = events.concat(incoming).sort(compare);
        reset();
        for (const e of events) replay(e);
      } else {
        events.push(...incoming);
        for (const e of incoming) replay(e);
      }
      sequence = events.at(-1).sequence;
      return true;
    }
    function readBodyRef(ref) {
      const text = storage.getItem(prefix + 'body:' + ref);
      if (text === null) fail('storage','저장된 노트 본문을 찾을 수 없습니다.');
      return text;
    }
    function body(id) {
      requireObject(id,'Note');
      return bodyRefs.has(id) ? readBodyRef(bodyRefs.get(id)) : (seedBodies[id] || '');
    }
    function run(action,id,payload,rev,raw,operationId = uid()) {
      const previousRev = objects.get(id)?.rev || 0;
      const previousHead = heads.get(id) ?? null;
      refresh();
      const prior = eventIds.get(operationId);
      if (prior) {
        if (action !== prior.action || id !== prior.objectId || JSON.stringify(payload) !== JSON.stringify(prior.payload)
          || (action === 'body' && raw !== readBodyRef(id + ':' + operationId))) fail('invalid','작업 ID가 이미 사용되었습니다.');
        if (!applied.has(prior.id)) fail('conflict','동시에 저장한 변경을 복구 초안에서 확인해 주세요.');
        return copy(objects.get(id));
      }
      const token = typeof rev === 'object' && rev !== null ? rev : undefined;
      const expectedRev = token?.rev ?? rev ?? (objects.get(id)?.rev || 0);
      const baseEvent = token ? token.head : expectedRev === previousRev ? previousHead : (heads.get(id) ?? null);
      const event = {schema:1,id:operationId,objectId:id,action,payload,expectedRev,baseEvent,
        sequence:sequence + 1,at:new Date().toISOString(),actor:'workspace-user'};
      // Validate using the same reducer as replay; persistence failures rebuild the last committed view.
      let changed = false;
      try {
        apply(event);
        changed = true;
        if (typeof raw === 'string') storage.setItem(prefix + 'body:' + id + ':' + event.id,raw);
        storage.setItem(eventPrefix + event.id,JSON.stringify(event));
      } catch (error) {
        if (changed) {
          reset();
          for (const old of events) replay(old);
        }
        if (typeof raw === 'string') {
          unsaved.set(id,raw);
          // A failed metadata commit leaves its durable body available as an orphan draft.
          if (error.code === 'conflict') storage.setItem(prefix + 'recovery:' + id + ':' + event.id,raw);
        }
        throw error;
      }
      events.push(event);
      eventIds.set(event.id,event);
      sequence = event.sequence;
      // Do not sample storage.length here: another tab may just have appended an unseen event.
      knownLength += typeof raw === 'string' ? 2 : 1;
      if (knownLength !== storage.length) refresh();
      if (!applied.has(event.id)) fail('conflict','동시에 저장한 변경을 복구 초안에서 확인해 주세요.');
      return copy(objects.get(id));
    }
    function storageChanged(event) {
      if (event.key === null || event.key.startsWith(eventPrefix)) {
        knownLength = -1;
        if (refresh()) for (const fn of listeners) fn();
      }
    }
    reset();
    refresh();
    global.addEventListener?.('storage',storageChanged);
    return {
      get: id => copy(objects.get(id)),
      revision: id => ({rev:requireObject(id).rev,head:heads.get(id) ?? null}),
      list: type => Array.from(objects.values()).filter(obj => !type || obj.type === type).map(copy),
      related: id => links.filter(([a,,b]) => a === id || b === id).map(([a,kind,b]) => ({
        kind,direction:a === id ? 'out' : 'in',object:copy(objects.get(a === id ? b : a))})),
      body,
      search(q,limit = 30) {
        const tokens = normalize(q).trim().split(/\s+/);
        const found = [];
        for (const [id,row] of searchable) {
          if (tokens.every(t => row.meta.includes(t) || row.content.includes(t))) {
            found.push(copy(objects.get(id)));
            if (found.length >= limit) break;
          }
        }
        return found;
      },
      createNote(title,parentId = null,operationId = uid()) {
        return run('createNote','note-' + operationId,{title,parentId},0,undefined,operationId);
      },
      saveBody(id,text,rev,searchText = text,operationId) {
        if (typeof text !== 'string') fail('invalid','본문을 문자열로 전달해 주세요.');
        const current = objects.get(id)?.rev;
        const matches = rev === undefined || rev === current || (rev?.rev === current && rev.head === (heads.get(id) ?? null));
        if (knownLength === storage.length && operationId === undefined && matches
            && text === body(id)) return copy(objects.get(id));
        return run('body',id,{text:String(searchText)},rev,text,operationId);
      },
      rename:(id,title,rev,op) => run('rename',id,{title},rev,undefined,op),
      move:(id,parentId,rev,op) => run('move',id,{parentId:parentId ?? null},rev,undefined,op),
      link:(id,targetId,rev,op) => run('link',id,{targetId},rev,undefined,op),
      connect:(id,kind,targetId,rev,op) => run('link',id,{kind,targetId},rev,undefined,op),
      addJira:(id,url,rev,op) => run('jira',id,{url:jiraLink(url).url},rev,undefined,op),
      contain:(id,rev,op) => run('contain',id,{},rev,undefined,op),
      reviseEvaluation:(id,summary,rev,op) => run('reviseEvaluation',id,{summary},rev,undefined,op),
      approveKnowledge:(id,publication,rev,op) => run('approveKnowledge',id,publication,rev,undefined,op),
      recordDecision(evalId,text,evalRev,operationId = uid()) {
        return run('decision','decision-' + operationId,{evalId,text,evalRev:evalRev ?? requireObject(evalId,'Evaluation').rev},0,undefined,operationId);
      },
      recoveries(id) {
        const results = new Set();
        const drafts = prefix + 'recovery:' + id + ':';
        const bodies = prefix + 'body:' + id + ':';
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key?.startsWith(drafts)) results.add(storage.getItem(key));
          else if (key?.startsWith(bodies) && !applied.has(key.slice(bodies.length))) {
            results.add(readBodyRef(key.slice((prefix + 'body:').length)));
          }
        }
        if (unsaved.has(id)) results.add(unsaved.get(id));
        return [...results];
      },
      history(id) {
        return events.filter(e => !id || e.objectId === id).map(e => ({
          id:e.id,action:e.action,at:e.at,actor:e.actor,objectId:e.objectId,rev:e.expectedRev + 1,applied:applied.has(e.id)
        })).reverse();
      },
      refresh,
      onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      close() { listeners.clear(); global.removeEventListener?.('storage',storageChanged); },
      installBenchmark(count = 5000) {
        if (eventIds.has('synthetic-benchmark')) return;
        if (!Number.isInteger(count) || count < 1 || count > 5000) fail('invalid','벤치마크 범위는 1~5000입니다.');
        const rows = Array.from({length:count},(_,i) => {
          const n = String(i + 1).padStart(4,'0');
          const first = i % 50 === 0;
          const group = String(Math.floor(i / 50) * 50 + 1).padStart(4,'0');
          const title = (first ? '비교 측정 묶음 ' : '반복 검사 ') + n;
          const text = '# ' + title + '\n\n## 측정 조건\n\n합성 측정 관찰 표본 ' + n
            + ' · 감도 ' + (1 + (i % 4) * .2).toFixed(1) + '× · 반복 ' + (1 + i % 10)
            + '회\n\n대체 설비의 취득 결과를 기준 시편과 대조한다.\n\n- [ ] 미취득 항목 확인\n- [ ] 비교 결과 기록';
          return {id:'bench-' + n,title,text,parentId:first ? 'note-root' : 'bench-' + group};
        });
        for (const row of rows) storage.setItem(prefix + 'body:' + row.id,row.text);
        run('benchmark','benchmark',{rows},0,undefined,'synthetic-benchmark');
      }
    };
  }
  global.GPTDomain = Object.freeze({open,jiraLink});
})(globalThis);
