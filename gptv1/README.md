# Meridian · GPTv1 엔지니어링 워크스페이스

설비 장애의 영향, 평가 근거, 결정 당시의 버전과 개인 조사 노트를 연결하는 한국어 프로토타입이다. 합성 설비·제품·노트만 들어 있다. **미리보기**는 [단독 HTML](preview/index.html)을 내려받아 Edge 또는 Chrome에서 연다. **Confluence**에서는 [저장 형식 XML](preview/confluence-storage.xml)을 별도 테스트 페이지의 저장 형식 편집기에 넣고 페이지를 저장한다. [설치 및 게시 권한](publish/README.md)

![GPTv1 실제 독립 미리보기. 하나의 장애에서 두 제품과 개발 프로그램으로 가는 영향 관계](docs/operations.png)

1. **운영 콘솔 → 영향 분석.** EQ-A01에서 시작한 장애 I-0409가 두 제품과 독립 프로그램에 미치는 영향을 확인한다. 제품을 선택하면 오른쪽에서 실제 연결을 따라갈 수 있다. 임시 복구를 기록하면 근본 원인은 계속 검증 중으로 남는다.
2. **평가 스튜디오 → 조건부 결정 기록.** 설비 2대 × 감도 3수준 × 반복 10회의 결과를 살핀다. 60회 중 58회 취득했고 참 음성 58건에서 오검출은 10건이다. 누락은 분모에서 제외한다. 대안과 후속 조건을 기록한 뒤 평가를 개정해 결정 기록의 동결된 값과 비교한다.
3. **노트 보관함 → 하위 페이지.** 본문을 한 번 눌러 편집하고, 편집 도구에서 표나 단을 추가한다. ‘업무 연결’에서 장애·평가·근거·결정을 찾는다. 페이지 이름이나 상위 페이지를 바꿔도 업무 링크는 유지된다. Ctrl+K로 업무 코드, 페이지 이름과 본문을 찾고 Enter로 이동한다.
4. **Jira 링크 → 추가.** 업무 객체나 노트에 합성 주소 `https://jira.example.test/browse/DEMO-123`를 붙이면 키가 표시된다. 편집 본문에 붙여넣을 수도 있다. 링크를 열면 새 탭으로 이동한다. 앱은 Jira API를 호출하지 않는다.
5. **팀에 게시 → 미리보기 → 확정.** 직접 입력한 공개 문단과 선택한 근거·Jira만 게시한다. 게시본을 다시 열어 검토된 근거와 적용 범위를 지정하면 해당 버전의 검토 승인이 팀 게시물에 기록된다. 오프라인 HTML의 팀은 브라우저 내 모의 공간이고, XML의 팀은 현재 Confluence 페이지와 그 권한을 사용한다.

![실제 노트 보관함. MI_Planner 편집기와 업무 연결](docs/notes.png)

## 설계와 검증

[아키텍처·제품 결정·이슈별 범위](docs/architecture.md) · [편집기 구성과 MIT 라이선스](editor/README.md) · [Confluence 데이터 계약](publish/README.md) · [5,000페이지 및 v4.1 비교 방법](docs/performance.md) · [측정 원본](docs/performance.json)

아래 명령은 저장소 루트에서 실행한다. 배포 파일 재생성에는 Python 표준 라이브러리만 사용한다. 테스트에는 Node.js, Python Playwright, 설치된 Edge가 필요하다.

```powershell
python gptv1/build.py
python gptv1/build.py --check
node --test gptv1/domain/store.test.cjs gptv1/publish/adapter.test.cjs gptv1/tests/views.test.cjs
python gptv1/editor/test_editor.py
python gptv1/tests/scenarios.py
python gptv1/tests/recovery.py
python gptv1/publish/test_macro.py
python gptv1/tests/performance.py
```

자동화 범위에는 독립 HTML, 실제 XML을 삽입한 모의 Confluence, 실제 브라우저 편집과 새로고침, 저장 공간 부족과 계정·권한 변경이 포함된다. 실제 사내 매크로 정책·SSO, Windows IME 후보창 조작, 데스크톱 Excel·PowerPoint 클립보드 왕복은 현장 검증 항목이다.
