# MI v4 화면 모듈

`src/mi-platform-v4/modules/<이름>.js`에 독립 스크립트를 둔다. 빌드는 store·import·공용 모듈 API 다음에 파일명 오름차순으로 각 스크립트를 넣고 마지막에 app.js를 실행한다. 파일 안에서 즉시 함수로 상태를 감싸고 한 번 등록한다.

```js
MI_MODULES.register({
  id: 'sample', label: '예시', icon: 'layers', lenses: ['work', 'eval'],
  render(ctx, arg) { return '<button'+ctx.A(ctx.sheet('detail'))+'>상세</button>'; },
  sheet(ctx, value, node) { ctx.openSheet(ctx.esc(value)); },
  action(ctx, value, node) { ctx.toast(value); },
  widget: {label: '예시', description: '오늘 요약', col: 'side', render(ctx) { return '요약'; }},
  search(ctx) { return [{label: '예시 상세', detail: '', action: ctx.sheet('detail')}]; }
});
```

- 필수 필드는 고유한 `id`(영문 소문자로 시작, 소문자·숫자·하이픈), `label`, 동기 HTML 함수 `render`다. 경로는 `#/mod-<id>[/arg]`다. 위젯은 오늘의 위젯 추가 목록에 나타난다. `lenses`를 생략하면 모든 렌즈에 포함한다. 메뉴·경로·위젯·검색·핸들러에 같은 기준을 쓴다.
- `ctx`는 `plain`, `lens()`, `route`, `go(path)`, `render(true)`, `esc`, `icon`, `A`, `openSheet(html)`, `closeSheet()`, `openModal(html, after)`, `closeModal()`, `toast(text)`, `products()`, `prod(productId)`, `pt(productId, stepCode)`, `pts(productId)`를 제공한다. 제품·스텝 결과는 조회용이다. 미리보기 전용 데이터는 `!ctx.plain`에서만 사용한다. HTML에 넣는 사용자 값은 `esc`로 처리한다.
- `ctx.action(value)`와 `ctx.sheet(value)`는 이 모듈의 액션 문자열을 만든다. 버튼에는 `ctx.A(문자열)`을 붙인다. 검색 결과의 `action`에도 같은 문자열을 쓴다. `node`는 키보드 실행 시 생략될 수 있다.
- 편집 전 `await ctx.load()`로 문자열 `id`가 고유한 JSON 객체 배열을 받는다. 변경한 항목과 삭제 ID만 `await ctx.save([바뀐객체], [삭제ID])`에 전달한다. 두 호출 모두 최신 전체 배열을 반환한다. 성공하면 모듈 상태를 반환값으로 교체하고 다시 그린다. 비동기 로드는 렌더마다 반복하지 않는다. 오류는 toast와 rejected Promise로 전달되므로 입력 초안을 보존하고 충돌 시 다시 불러온다.
- 사내판은 앱 페이지의 `mi.module.<id>` 속성이 가리키는 32 KiB 이하 조각을 읽는다. 저장은 최신 항목 병합 후 버전을 확인해 색인을 교체한다. 같은 항목의 동시 변경은 실패한다. 색인 응답 유실 시 이미 공개됐을 수 있는 조각을 보존한다. 단독 미리보기는 같은 인터페이스로 브라우저에 저장하며 일반·plain 데이터를 분리한다.
- 화면 설정의 `uiSchema()`와 LLM 프롬프트는 현재 렌즈의 모듈 메뉴·위젯도 읽는다. 위젯은 선택 필드 `phase`, `plain`, `words`, `options`를 선언할 수 있다. 예를 들어 `options: {rows: {type: 'integer', min: 3, max: 20, default: 6}}`은 입력 범위를 검사한다. 위젯의 `render(ctx, opts)`에서 옵션을 받아 사용한다. `plain: false` 위젯은 사내판에서 제외된다.
- 검사는 `tools/check_mod_<이름>.py`에 독립 실행 스크립트로 두고 실패 시 0이 아닌 코드로 종료한다. `python tools/build-v4.py` 후 `python tools/check.py`로 전체를 검증한다.

## 통합 검색

앱에서 Ctrl+F(Mac은 Cmd+F)를 누르면 현재 메모리에 있는 앱 항목을 검색한다. 같은 단축키를 다시 누르면 브라우저 찾기가 열리고 Esc는 앱 검색창을 닫는다. 방향키로 결과를 선택하고 Enter로 연다.

Confluence에 연결한 경우 아래쪽에서 현재 공간 또는 전체 Confluence를 검색한다. 연결된 앱의 요청·제품·스텝 페이지는 원본 항목을 열고, 일반 페이지는 새 탭에서 연다. 단독 미리보기에서는 앱 데이터만 검색한다.

## 활동 이력

제품·스텝·요청·공유 모듈 항목을 저장하면 활동 이력에 변경자, 저장 시각과 필드별 이전·새 값이 쌓인다. 기존 되돌리기도 별도 변경으로 남는다. 활동 이력에서 대상과 변경자로 필터링하거나 제품 표의 스텝 행에서 이력을 열 수 있다. 개인 일지·할 일 저장은 이력 수집 대상에서 제외한다.

공유 이력은 앱 페이지의 `mi.module.history` 색인과 32 KiB 이하 조각을 사용한다. 다음 기록을 저장할 때 최근 90일 이내의 최대 500건을 남기며, 다른 사용자가 동시에 저장하면 최신 색인에 병합한 뒤 같은 보관 기준을 적용한다. 이력 쓰기는 업무 저장과 독립적이다. 이력 화면에서 새로고침하면 다른 사용자의 변경도 읽는다.

## 저장 데이터

사이드바 하단, 연결 확인 창 또는 Ctrl+K에서 ‘저장 데이터’를 열면 현재 권한으로 앱 페이지의 저장 항목을 조회한다. 모듈·일지·제품의 분할 값은 원본 형식의 JSON 하나로 편집한다. 일지·스텝 사본은 원본으로 연결한다. 수정 전 변경 요약을 검토하고, 파일 가져오기에서는 복원할 항목을 선택한다.

복구 기록은 앱 페이지의 `mi.admin.backups`와 세대별 조각에 저장한다. 최근 40건, 직전 값 합계 1 MiB 이내로 보관하며 단일 백업이 한도를 넘거나 백업 게시에 실패하면 원본 변경을 중단한다. 복원도 같은 백업 절차를 거친다. 라벨과 삭제 REST에는 조건부 버전 쓰기가 없어 실행 직전에 대상을 다시 비교한다. 선택 복원은 항목별로 실행하며 실패하면 완료된 항목이 표시된다.
