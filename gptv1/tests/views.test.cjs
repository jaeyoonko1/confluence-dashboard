const test = require('node:test');
const assert = require('node:assert/strict');
require('../ui/views.js');

test('built-in read-only views load and unload, projecting only declared fields', () => {
  const target = {
    id: 'ev',
    type: 'Evidence',
    rev: 1,
    title: '합성 근거',
    code: 'E1',
    privateBody: '개인 초안',
  };
  const store = {
    get: (id) => ({ type: id === 'eval' ? 'Evaluation' : 'Step' }),
    related: () => [{ direction: 'out', kind: 'usesEvidence', object: target }],
  };
  const views = GPTViews.open(store);
  assert.throws(() => views.enable('remote', 1, 'relations:read'));
  assert.throws(() => views.enable('evidence', 2, 'relations:read'));
  assert.throws(() => views.enable('evidence', 1, 'documents:write'));
  for (const id of ['evidence', 'methods']) views.enable(id, 1, 'relations:read');
  assert.equal(views.forObject('step')[0].title, '검사 요구사항');
  const [item] = views.forObject('eval')[0].items;
  assert.equal(item.id, 'ev');
  assert.equal(item.privateBody, undefined);
  views.disable('evidence');
  views.disable('methods');
  assert.deepEqual(views.forObject('eval'), []);
  assert.deepEqual(views.forObject('step'), []);
});
