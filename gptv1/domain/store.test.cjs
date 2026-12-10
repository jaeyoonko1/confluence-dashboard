const test = require('node:test');
const assert = require('node:assert/strict');
require('./fixtures.js');
require('./store.js');

class Storage {
  data = new Map();
  get length() { return this.data.size; }
  key(i) { return [...this.data.keys()][i]; }
  getItem(k) { return this.data.get(k) ?? null; }
  setItem(k,v) { this.data.set(k,String(v)); }
}
const open = (storage = new Storage(), scope = 'synthetic-user/workspace') => GPTDomain.open({storage,scope});

test('one incident, independent products, program and two inspection methods on a step',() => {
  const s = open();
  const targets = s.related('inc-1').filter(x => x.kind === 'affects').map(x => x.object.type);
  assert.deepEqual(targets,['Product','Product','Program']);
  assert.equal(s.related('prod-1').find(x => x.kind === 'affects').object.id,'inc-1');
  assert.equal(s.related('prod-2').find(x => x.kind === 'affects').object.id,'inc-1');
  assert.deepEqual(s.related('step-1').filter(x => x.kind === 'requires')
    .map(x => x.object.fields.method),['산란광','반사광']);
  assert.throws(() => s.connect('inc-1','origin','eq-2'),{code:'invalid'});
  assert.throws(() => s.connect('prod-1','affects','req-1'),{code:'invalid'});
  s.connect('eval-1','checks','req-2');
  assert.equal(s.related('req-2').some(x => x.object.id === 'eval-1'),true);
  assert.equal(s.contain('inc-1').fields.rootCause,'검증 중');
  assert.equal(s.get('inc-1').fields.verification,'대기');
});

test('evaluation denominator, fixed evidence and reproducible decisions',() => {
  const storage = new Storage();
  const s = open(storage);
  const ev = s.get('eval-1');
  const runs = ev.fields.conditions.flatMap(c => c.runs);
  assert.equal(runs.length,60);
  assert.equal(runs.filter(r => r.gt === 'verified').length,58);
  assert.equal(runs.filter(r => r.outcome === 'false-positive').length,10);
  const decision = s.recordDecision(ev.id,'조건부 전환',ev.rev,'first-decision');
  s.reviseEvaluation(ev.id,'재측정 결과 검토',ev.rev);
  assert.equal(s.get(decision.id).fields.snapshot.resultVersion,1);
  assert.throws(() => s.recordDecision(ev.id,'이전 평가',ev.rev),{code:'conflict'});
  assert.deepEqual(open(storage).get(decision.id),decision);
  assert.deepEqual(s.get(decision.id).fields.snapshot.evidence[0].id,'evidence-1');
  assert.equal(s.get(decision.id).fields.snapshot.summary,ev.summary);
  const request = {title:'측정 범위 제한',alternatives:['감도 변경','설비 전환'],conditions:['오경보 기준 재검증']};
  const custom = s.recordDecision(ev.id,request,s.get(ev.id).rev);
  assert.deepEqual(custom.fields.alternatives,request.alternatives);
  assert.deepEqual(custom.fields.conditions,request.conditions);
  assert.throws(() => s.recordDecision(ev.id,{...request,alternatives:['동일','동일']}),{code:'invalid'});
});

test('nested pages keep bodies, search index, UID backlinks and Jira after moves and reopening',() => {
  const storage = new Storage();
  const s = open(storage);
  const p = s.createNote('같은 제목','note-root');
  const c = s.createNote('같은 제목',p.id);
  s.link(c.id,'eval-1');
  s.saveBody(c.id,'원본 전용',undefined,'발견 관찰');
  assert.deepEqual(s.search('관찰 발견').map(x => x.id),[c.id]);
  s.rename(c.id,'새 노트');
  assert.throws(() => s.move(p.id,c.id),{code:'invalid'});
  s.move(c.id,'note-root');
  s.addJira(c.id,'https://jira.example.test/browse/DEMO-123');
  s.addJira(c.id,'https://jira.example.test/browse/DEMO-123');
  assert.equal(s.get(c.id).jira.length,1);
  assert.throws(() => s.addJira(c.id,'javascript:alert(1)'),{code:'invalid'});
  assert.throws(() => s.addJira(c.id,'https://name:secret@example.test/browse/DEMO-123'),{code:'invalid'});
  assert.throws(() => s.addJira(c.id,'https://jira.example.test/browse/DEMO-123?token=test'),{code:'invalid'});
  assert.throws(() => s.addJira(c.id,'https://jira.example.test/browse/DEMO-123#private'),{code:'invalid'});
  const r = open(storage);
  assert.equal(r.body(c.id),'원본 전용');
  assert.equal(r.search('DEMO-123')[0].id,c.id);
  assert.equal(r.related('eval-1').some(x => x.object.id === c.id),true);
  assert.equal(r.get(c.id).parentId,'note-root');
  assert.equal(open(storage,'second-user/workspace').get(c.id),undefined);
});

test('approval snapshots only reviewed evidence linked to the note and a published version',() => {
  const s = open();
  const p = s.createNote('조사');
  const review = {pageId:'12',version:2,reviewer:'검토자 A',scope:'오로라',evidenceId:'evidence-1'};
  assert.throws(() => s.approveKnowledge(p.id,review),{code:'invalid'});
  s.link(p.id,'evidence-1');
  assert.throws(() => s.approveKnowledge(p.id,{...review,version:0}),{code:'invalid'});
  s.approveKnowledge(p.id,review);
  assert.deepEqual(s.get(p.id).fields.approvals[0].evidence.rev,1);
  assert.equal(s.get(p.id).status,'개인');
});

test('stale writes retain drafts, stable operation IDs are idempotent and replay is repeatable',() => {
  const storage = new Storage();
  const a = open(storage), b = open(storage);
  const rev = a.get('note-1').rev;
  a.saveBody('note-1','first',rev,undefined,'once');
  a.saveBody('note-1','first',rev,undefined,'once');
  assert.equal(a.history('note-1').length,1);
  assert.throws(() => a.saveBody('note-1','changed',rev,undefined,'once'),{code:'invalid'});
  assert.throws(() => b.saveBody('note-1','second',rev),{code:'conflict'});
  assert.equal(b.body('note-1'),'first');
  assert.deepEqual(b.recoveries('note-1'),['second']);
  assert.deepEqual(open(storage).list(),a.list());
});

test('simultaneous writes retain competing candidates and converge across two independent views',() => {
  const st = new Storage();
  const a = open(st), b = open(st);
  const baseSet = st.setItem.bind(st);
  let interleave = true, pendingRevision;
  st.setItem = (key,value) => {
    if (interleave && key.endsWith('event:aaa')) {
      interleave = false;
      b.saveBody('note-1','tab B',1,undefined,'bbb');
      pendingRevision = b.revision('note-1');
    }
    baseSet(key,value);
  };
  a.saveBody('note-1','tab A',1,undefined,'aaa');
  b.refresh();
  for (const store of [a,b,open(st)]) {
    assert.equal(store.body('note-1'),'tab A');
    assert.deepEqual(store.recoveries('note-1'),['tab B']);
    assert.deepEqual(store.history('note-1').map(x => x.applied),[false,true]);
  }
  assert.throws(() => b.saveBody('note-1','still editing B',pendingRevision),{code:'conflict'});
});

test('storage failure rolls back live projection and preserves readable committed body',() => {
  const storage = new Storage(), s = open(storage);
  const prev = s.body('note-1');
  const base = storage.setItem.bind(storage);
  storage.setItem = (key,value) => {
    if (key.includes(':event:')) throw new Error('quota');
    base(key,value);
  };
  assert.throws(() => s.saveBody('note-1','quota draft'),/quota/);
  assert.equal(s.body('note-1'),prev);
  assert.equal(s.get('note-1').rev,1);
  assert.deepEqual(s.recoveries('note-1'),['quota draft']);
  assert.deepEqual(open(storage).recoveries('note-1'),['quota draft']);
});

test('a follow-up edit on a competing revision never replaces the winning branch during replay',() => {
  const st = new Storage();
  const a = open(st), b = open(st), base = st.setItem.bind(st);
  st.setItem = (k,v) => {
    if (k.endsWith('event:aaa')) {
      b.saveBody('note-1','draft B',1,undefined,'bbb');
      b.saveBody('note-1','continued B',2,undefined,'ccc');
    }
    base(k,v);
  };
  a.saveBody('note-1','winning A',1,undefined,'aaa');
  assert.equal(open(st).body('note-1'),'winning A');
  assert.deepEqual(open(st).recoveries('note-1').sort(),['continued B','draft B']);
});

test('synthetic benchmark persists metadata and lazily fetches requested plain bodies',() => {
  const storage = new Storage(), s = open(storage);
  s.installBenchmark(80);
  const reads = [];
  const read = storage.getItem.bind(storage);
  storage.getItem = k => { reads.push(k);return read(k); };
  const warm = open(storage);
  assert.equal(reads.filter(k => k.includes(':body:')).length,0);
  assert.equal(warm.search('표본 0080')[0].title,'반복 검사 0080');
  assert.match(warm.body('bench-0080'),/합성 측정 관찰 표본 0080/);
  assert.equal(warm.get('bench-0080').parentId,'bench-0051');
  assert.equal(reads.filter(k => k.includes(':body:')).length,1);
});
