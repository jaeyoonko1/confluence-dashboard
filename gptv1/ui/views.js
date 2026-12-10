/* Only declarative, bundled view definitions are accepted. The renderer receives text DTOs. */
(function (root) {
  'use strict';
  const catalog = Object.freeze({
    evidence: {
      version: 1,
      source: 'Evaluation',
      relation: 'usesEvidence',
      target: 'Evidence',
      title: '평가 근거',
    },
    methods: {
      version: 1,
      source: 'Step',
      relation: 'requires',
      target: 'Requirement',
      title: '검사 요구사항',
    },
  });
  function open(store) {
    const installed = new Set();
    return {
      enable(id, version, permission) {
        if (!Object.hasOwn(catalog, id) || catalog[id].version !== version)
          throw Error('지원하지 않는 확장 또는 버전입니다.');
        if (permission !== 'relations:read') throw Error('이 보기에 허용된 권한은 관계 조회입니다.');
        installed.add(id);
      },
      disable(id) {
        installed.delete(id);
      },
      forObject(id) {
        const object = store.get(id);
        return [...installed]
          .filter((key) => catalog[key].source === object?.type)
          .map((key) => {
            const def = catalog[key];
            const items = store
              .related(id)
              .filter(
                (edge) =>
                  edge.kind === def.relation && edge.direction === 'out' && edge.object.type === def.target,
              )
              .map(({ object: o }) => ({ id: o.id, title: o.title, code: o.code, rev: o.rev, type: o.type }));
            return { title: def.title, items };
          });
      },
    };
  }
  root.GPTViews = Object.freeze({ open });
})(globalThis);
