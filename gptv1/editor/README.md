# GPTv1 개인 노트 편집기

이 디렉터리는 MI_Planner의 `mountEditor`와 `mountNoteColumns`를 실제로 사용한다. 편집 엔진의 공개 기준은 [MI_Planner 85ee466](https://github.com/jaeyoonko1/MI_Planner/tree/85ee466851ba0e6355b2dce8e0b5d54f2efc500e)이다. 원 저작권 및 MIT 전문은 [LICENSE-MI_Planner.txt](LICENSE-MI_Planner.txt)와 배포 번들에 포함된다.

## 편집과 저장

- 본문은 즉시 편집할 수 있다. **편집 도구**에서 제목, 목록, 강조, 표, 이미지, 단 구성을 조절한다. 표 셀에 진입하면 표 도구가 활성화된다.
- 최초 입력은 일반 Markdown 문자열이다. 실제 단 너비를 변경하거나 이미지를 첨부하면 버전 표시, Markdown, 레이아웃, 첨부를 담은 문자열로 직렬화한다. 기존 열 경계 주석과 읽기 전용 블록은 MI_Planner 형식을 유지한다. 변경 없는 문서는 최초 문자열을 그대로 돌려준다.
- 이미지 파일 선택과 붙여넣기는 이미지당 512 KB까지 지원한다. 이미지 바이트와 본문을 같은 초안 리비전으로 넘긴다. 첨부가 없는 기존 `files/…` 참조는 원문을 보존한다. 원격 이미지는 자동으로 가져오지 않는다.
- `GPTEditor.mount(container, {body, onChange, onError})`에서 `onChange(body)`는 동기 체크포인트다. 컨트롤러의 `flush()`는 현재 본문을 반환하고, `destroy()`는 이벤트와 편집기를 해제한다. 저장 실패 시 호출자가 받는 오류와 아직 열린 본문으로 재시도할 수 있다. 호스트는 탭 전환 전에 flush를 호출한다.
- `plainText`는 검색할 본문과 기본 표의 셀 텍스트를, `publishText`는 명시적 게시 미리보기용 평문을 반환한다. 게시 평문은 이미지, 링크 목적지, 상호 참조, Excel·미지원 블록 메타데이터를 제외한다. 게시 시 고급 서식·차트·첨부가 필요한 경우 별도 포맷과 권한 계약이 필요하다. 링크로 내보낼 Jira 항목은 `jiraLinks(body)`를 사용해 별도로 선택한다.
- 게시 미리보기에서 본문을 가져오면 링크 제목과 Jira 키도 함께 빠진다. 쿼리 문자열·조각·계정 정보가 있는 Jira 주소는 붙여넣기, 열기, 게시 선택 대상에서 제외한다. 이 규칙은 실제 링크와 표 안의 Markdown 링크에도 적용한다.

## 엔진 통합 결정

MI_Planner 전체 화면을 넣으면 경로 기반 Vault API, 전역 페이지 라우팅, 파생 검색 요청이 개인 초안과 결합된다. GPTv1은 DOM 편집, Markdown 변환, 다단, 표, 수식, 차트 렌더러와 붙여넣기를 고정 버전으로 가져오고 호스트 의존부는 분리한다. 저장 완료 여부는 GPTv1 저장 어댑터가 결정한다. 개인 노트 편집기는 Confluence REST를 호출하지 않는다.

`refresh_engine.py`에서 공개 SHA의 Git 객체를 읽어 의존성을 묶고 필요한 어댑터 변경을 재현한다. 배포에는 빌드 도구와 패키지 다운로드가 필요 없다. 엔진 갱신 시에만 Git 체크아웃, Node/npm과 esbuild 0.25.12가 필요하다. 아티팩트 생성은 UTF-8과 LF로 고정한다.

```powershell
python gptv1/editor/refresh_engine.py <MI_Planner-checkout>
python gptv1/editor/test_editor.py --channel msedge
```

공개 커밋의 `LICENSE` Git blob과 배포한 라이선스의 blob은 모두 `668309ad8cc4c65267a20b8bc61ce9e55660f1df`다. 같은 SHA로 독립적인 임시 디렉터리에 두 번 조립해 JS와 CSS 바이트가 각각 동일함을 확인했다. LF 기준 SHA-256은 JS `6691445b53f0bd2fa28c77849075d4e1d5a04b820d72b8a785d09175b7a9a440`, CSS `6e24563cff2e61105df9e3d21491f4670f7649ab1ad2091cddaa303308c37b8c`다.

브라우저 검증은 합성 문서의 열·강조·표·수식·차트·조건부 서식·불투명 블록을 열고, 한 문단만 고친 뒤 즉시 새로고침해 나머지 원문을 비교한다. 굵게·실행 취소, 파일 선택과 이미지 바이트 복원, 저장 실패 후 재시도, Jira 붙여넣기·열기, 네트워크 요청 0건을 검사한다. 한글 검사는 합성 composition 이벤트와 입력을 사용한다. 실제 Windows IME 후보 선택 및 데스크톱 Excel·PowerPoint 클립보드 호환성은 설치된 환경에서 별도 확인이 필요하다.
