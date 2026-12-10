/* Public synthetic fixtures, version 1. No host or employee identifiers. */
(function (global) {
  'use strict';
  function entity(id, type, code, title, status, summary, fields = {}) {
    return {id, type, code, title, status, summary, fields, rev: 1, jira: []};
  }

  function conditions() {
    const levels = [1.0, 1.2, 1.4];
    return Array.from({length: 6}, (_, i) => {
      const equipment = i < 3 ? 'EQ-A01' : 'EQ-B02';
      const label = equipment + ' · ' + levels[i % 3].toFixed(1) + '×';
      // All measured synthetic samples have a known negative reference.
      // A repeat with no acquisition has neither truth label nor classifier output.
      const runs = Array.from({length: 10}, (_, j) => {
        const missing = (i === 4 && j === 8) || (i === 5 && j === 9);
        const fp = !missing && j < [4, 3, 2, 1, 0, 0][i];
        return {repeat: j + 1, sample: 'SYN-' + (j + 1).toString().padStart(2, '0'),
          gt: missing ? 'missing' : 'verified', reference: missing ? null : 'negative',
          outcome: missing ? 'missing' : fp ? 'false-positive' : 'pass'};
      });
      return {id: 'cond-' + (i + 1), label, equipmentId: i < 3 ? 'eq-1' : 'eq-2', runs};
    });
  }

  function seed() {
    const records = [
      entity('inc-1','Incident','I-0409','광학 검사 오경보 급증','조사 중',
        '설비 EQ-A01의 오경보가 기준을 넘어 두 제품의 검사 결과를 재검토합니다.',
        {severity:'높음', containment:'미조치', rootCause:'검증 중', permanentFix:'대기', verification:'대기', candidate:'C-0052', recipeVersion:'PRP v4'}),
      entity('prod-1','Product','PRD-A','오로라 A','영향 확인','광학 검사 결과의 재확인이 필요합니다.'),
      entity('prod-2','Product','PRD-B','오로라 B','영향 확인','같은 설비에서 얻은 검사 결과를 대조합니다.'),
      entity('prog-1','Program','PG-012','대체 설비 적격성 평가','근거 대기','대체 설비의 두 조건에서 취득하지 못한 반복 측정값을 보완해야 합니다.',
        {gate:'대체 설비 검증',nextAction:'누락된 반복 2회 재취득'}),
      entity('eq-1','Equipment','EQ-A01','주 검사기 A01','검토 필요','오경보 원인을 분리하기 위해 기준 조건으로 재측정합니다.'),
      entity('eq-2','Equipment','EQ-B02','대체 검사기 B02','검증 중','최종 사용 승인 전까지 비교 측정에 사용합니다.'),
      entity('step-1','Step','ST-3150','표면 광학 검사','진행 중','반사와 산란 두 방법을 독립된 요구사항으로 추적합니다.'),
      entity('req-1','Requirement','RQ-031','산란광 오경보 검증','검증 중','참 음성 샘플에서 오경보를 집계합니다.',{method:'산란광'}),
      entity('req-2','Requirement','RQ-032','반사광 균일성 검증','대기','반사광 균일성을 독립된 기준으로 확인합니다.',{method:'반사광'}),
      entity('recipe-1','Recipe','PRP v4','산란광 검사 레시피','검토 중','합성 기준 시편으로 검토 중인 레시피입니다.',{version:4}),
      entity('eval-1','Evaluation','EV-024','설비 교차 검증','검토 중',
        '두 설비에서 감도 3수준을 각 10회 반복했습니다. 미취득 반복은 오경보율 분모에서 제외합니다.',
        {method:'설비 2종 × 감도 3수준',gtVersion:'GT-3',resultVersion:1,conditions:conditions(),
          analysis:{schemaVersion:1,tool:'합성 측정 뷰어',toolVersion:'1.0',sourceId:'evidence-1',sourceRev:1}}),
      entity('evidence-1','Evidence','EVD-008','교차 검증 원본 집계','검토됨',
        '60회 계획 중 58회 취득, 참 음성 58건 중 오경보 10건. 감도 수준별 반복을 보존합니다.',{gtVersion:'GT-3'}),
      entity('note-root','Note','NB-001','검사 연구 노트','개인','검사 연구 노트의 최상위 페이지입니다.'),
      entity('note-1','Note','N-014','광학 검사 조사 기록','개인','교차 검증의 관찰과 다음 측정 계획')
    ];
    const evaluation = records.find(x => x.id === 'eval-1');
    const evidence = records.find(x => x.id === 'evidence-1');
    const decisions = {alternatives:['주 검사기 재검증','대체 검사기로 조건부 전환'],conditions:['미취득 2회 재측정'],
      snapshot:snapshot(evaluation,[evidence])};
    records.push(entity('decision-1','Decision','D-007','대체 검사기 조건부 사용','조건부',
      '재측정 결과를 검토한 뒤 검사 범위를 확대합니다.',decisions));
    for (const r of records.filter(x => x.type === 'Note')) r.parentId = r.id === 'note-1' ? 'note-root' : null;
    const links = [
      ['inc-1','affects','prod-1'],['inc-1','affects','prod-2'],['inc-1','affects','prog-1'],
      ['inc-1','origin','eq-1'],['inc-1','alternative','eq-2'],['inc-1','investigates','eval-1'],
      ['inc-1','candidate','recipe-1'],['step-1','requires','req-1'],['step-1','requires','req-2'],
      ['prod-1','uses','step-1'],['prod-2','uses','step-1'],['prog-1','evaluates','eval-1'],
      ['eval-1','checks','req-1'],['eval-1','usesEvidence','evidence-1'],['decision-1','basedOn','eval-1'],
      ['note-1','references','inc-1'],['note-1','references','eval-1'],['note-1','references','evidence-1'],
      ['note-1','references','decision-1']
    ];
    return {records, links, bodies:{'note-root':'# 검사 연구 노트','note-1':'# 광학 검사 조사 기록\n\n## 관찰\n\n두 제품에서 동일한 주 검사기를 사용한다.\n\n## 다음 검증\n\n- [ ] 대체 검사기의 미취득 반복 2회 재측정'}};
  }
  function snapshot(evaluation, evidence) {
    const f = evaluation.fields;
    return {evaluationId:evaluation.id,evaluationTitle:evaluation.title,evaluationRev:evaluation.rev,
      summary:evaluation.summary,resultVersion:f.resultVersion,gtVersion:f.gtVersion,conditions:structuredClone(f.conditions),
      evidence:evidence.map(({id,title,rev,summary}) => ({id,title,rev,summary}))};
  }
  global.GPTDomainFixture = {seed,snapshot};
})(globalThis);
