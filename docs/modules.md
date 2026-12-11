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
- 사내판에서 신규 공유 유형은 첫 저장부터 항목 페이지를 사용한다. 페이지 편집 권한이 있으면 첫 화면을 그린 뒤 유휴 시간에 기존 요청과 모듈의 이전을 시작한다. 전체 값과 순서를 검증하고 Page Properties 목록을 준비한 후 경로를 전환한다. 진행 상태는 사이드바 하단에 표시한다. 중단되면 다음 접속에서 재개하거나 **저장소 연결 확인 → 모듈 저장 전환 → 전환 · 이어서**로 재시도할 수 있다. **전환 전 원본 사용**을 선택한 유형은 수동으로 다시 전환할 때까지 원본을 사용한다. 미리보기는 브라우저의 일반·plain 저장소를 사용한다.
- 화면 설정의 `uiSchema()`와 LLM 프롬프트는 현재 렌즈의 모듈 메뉴·위젯도 읽는다. 위젯은 선택 필드 `phase`, `plain`, `words`, `options`를 선언할 수 있다. 예를 들어 `options: {rows: {type: 'integer', min: 3, max: 20, default: 6}}`은 입력 범위를 검사한다. 위젯의 `render(ctx, opts)`에서 옵션을 받아 사용한다. `plain: false` 위젯은 사내판에서 제외된다.
- 검사는 `tools/check_mod_<이름>.py`에 독립 실행 스크립트로 두고 실패 시 0이 아닌 코드로 종료한다. `python tools/build-v4.py` 후 `python tools/check.py`로 전체를 검증한다.

## 통합 검색

앱에서 Ctrl+F(Mac은 Cmd+F)를 누르면 현재 메모리에 있는 앱 항목을 검색한다. 같은 단축키를 다시 누르면 브라우저 찾기가 열리고 Esc는 앱 검색창을 닫는다. 방향키로 결과를 선택하고 Enter로 연다.

Confluence에 연결한 경우 아래쪽에서 현재 공간 또는 전체 Confluence를 검색한다. 연결된 앱의 요청·제품·스텝 페이지는 원본 항목을 열고, 일반 페이지는 새 탭에서 연다. 단독 미리보기에서는 앱 데이터만 검색한다.

## 활동 이력

제품·스텝·요청·공유 모듈 항목을 저장하면 활동 이력에 변경자, 저장 시각과 필드별 이전·새 값이 쌓인다. 기존 되돌리기도 별도 변경으로 남는다. 활동 이력에서 대상과 변경자로 필터링하거나 제품 표의 스텝 행에서 이력을 열 수 있다. 개인 일지·할 일 저장은 이력 수집 대상에서 제외한다.

전환 전 공유 이력은 앱 페이지의 `mi.module.history` 색인과 32 KiB 이하 조각을 사용한다. 공유 이력도 항목 페이지로 전환할 수 있다. 다음 기록을 저장할 때 최근 90일 이내의 최대 500건을 활성 상태로 남기며, 다른 사용자가 동시에 저장하면 최신 색인에 병합한 뒤 같은 보관 기준을 적용한다. 이력 쓰기는 업무 저장과 독립적이다. 이력 화면에서 새로고침하면 다른 사용자의 변경도 읽는다.

## 저장 데이터

사이드바 하단, 연결 확인 창 또는 Ctrl+K에서 ‘저장 데이터’를 열면 현재 권한으로 앱 페이지의 저장 항목을 조회한다. 모듈·일지·제품의 분할 값은 원본 형식의 JSON 하나로 편집한다. 일지·스텝 사본은 원본으로 연결한다. 수정 전 변경 요약을 검토하고, 파일 가져오기에서는 복원할 항목을 선택한다.

복구 기록은 앱 페이지의 `mi.admin.backups`와 세대별 조각에 저장한다. 최근 40건, 직전 값 합계 1 MiB 이내로 보관하며 단일 백업이 한도를 넘거나 백업 게시에 실패하면 원본 변경을 중단한다. 복원도 같은 백업 절차를 거친다. 라벨과 삭제 REST에는 조건부 버전 쓰기가 없어 실행 직전에 대상을 다시 비교한다. 선택 복원은 항목별로 실행하며 실패하면 완료된 항목이 표시된다.

## 이 PC의 사본

사내판은 페이지와 계정별로 서버에서 읽은 속성과 항목 개정을 IndexedDB에 보관한다. 재방문 시 Confluence의 현재 계정을 페이지에서 확인할 수 있으면 제품과 열린 모듈의 사본을 먼저 표시한다. 서버 색인과 개정을 확인한 뒤 바뀐 값을 반영하며, 편집 중에는 편집을 시작한 값으로 충돌을 검사한다. 앱 버전과 사본 형식이 일치해야 재사용한다. **저장소 연결 확인 → 이 PC의 사본 지우기**로 현재 브라우저의 이 사이트에 쌓인 IndexedDB 사본을 지울 수 있다. 전송 대기 중인 편집은 별도로 보관된다.

## 항목 페이지 저장 API

저장 데이터 화면은 앱 페이지의 활성 유형을 찾아 유형·항목 키·제목으로 검색한다. 삭제한 항목도 페이지 열기와 직전 값 복원을 지원한다. 전체 내보내기에는 검색 조건과 관계없이 활성 항목의 유형·키·JSON 값이 들어간다. 파일 복원은 대상 유형의 항목 페이지 저장이 활성화된 상태에서 실행한다.

앱 페이지 아래에 유형별 목록이 있고 각 항목은 그 목록의 자식이다. 원본과 직전 값은 항목의 숨은 속성에 보관한다. Confluence에서 목록을 열면 Page Properties Report가 활성 항목을 표로 모은다. 삭제한 페이지는 보존한다. **항목 직전 값 복원**에 키를 입력하면 수정·삭제를 되돌린다. **전환 전 원본 사용**은 해당 유형의 전환 당시 값으로 돌아간다. 전환 이후 값은 항목 페이지에 남는다. 전환 전 색인 사본은 `mi.entity.legacy.<유형>.<세대>`에, 원래 조각은 기존 키에 보관한다.

본문 표는 저장 후 350ms 동안 연속 변경을 모아 minor edit로 반영한다. 반영 전에 탭을 닫아도 항목 속성의 개정 번호가 남아 다음 조회에서 이어진다. 읽기 전용 사용자는 복구한 색인을 메모리에서 조회할 수 있다. [Confluence Data Center의 Page Properties Report](https://confluence.atlassian.com/conf93/page-properties-report-macro-1502350489.html)

요청 어댑터는 `mi.module.requests` 경로를 사용한다. 요청자 화면의 대기 항목은 별도 유형인 `mi.module.requester`에 속한다. 이전할 때 앱 직속의 `mi-req` 페이지를 끝까지 조회하고, 원본 `mi.item` 속성과 페이지를 보존한다. 기존 요청 페이지 제목에서 유래한 키와 작성자 표시도 유지한다. 어댑터를 사용하는 원본 쓰기와 경로 전환은 같은 버전의 경로 속성을 조건부로 갱신한다.

유형별 어댑터는 `MI_ENTITY.open(type, 한국어유형명, MI_STORE, toast)`로 저장소를 만든다. 유형 키는 영문 소문자로 시작하며 앱 페이지마다 고유해야 한다. 생성 시 REST 호출은 0건이다.

- `await repo.summary()`는 본문을 읽지 않고 활성 항목의 `{id,page,revision,title}` 목록을 반환한다.
- 관리 화면은 `summary(true)`로 삭제 항목과 `deleted`·`epoch`도 조회한다. `snapshot(route, ids)`에 키 Set을 넘기면 해당 키만 읽는다. `restore(id, {epoch,revision})`은 목록 조회 후 개정이 바뀌면 복원을 중단한다.
- 전환된 유형은 `const view = await repo.snapshot(await repo.settled())`로 연다. `view.items`는 항목 키에서 JSON 문자열로의 Map이다. `await repo.save(view.epoch, view.items, edits, view.versions)`는 바뀐 키만 병합한다. `edits`의 값은 JSON 문자열이며 삭제는 `undefined`다. 성공하면 반환된 스냅샷을 다음 편집 기준으로 사용한다.
- `repo.migrate({n,head,items}, progress)`의 `n`과 `head`는 앱 페이지의 전환 경로 속성 `mi.module.<type>`의 버전과 값이다. 신규 유형은 `{n:0,head:null,items:new Map()}`으로 시작한다. 다른 원본에서 이전하는 어댑터는 그 원본의 동시 쓰기와 전환 시점을 조정해야 한다. `repo.restore(id)`는 한 항목의 직전 값, `repo.rollback()`은 유형의 기존 속성 경로를 복원한다.

### 용어·셋업 끝 조건·템플릿·FAQ

공부의 **공유 용어 · 기본 팩**이나 저장 데이터의 **콘텐츠 · 엑셀 붙여넣기**에서 관리한다. 기본 팩은 선택하면 50개를 초안으로 넣고 이미 풀이가 있는 항목은 보존한다. 엑셀은 용어·뜻 두 열과 선택 열인 우리 예를 받는다. 머리글이 있으면 열 순서를 추정한다. 검토 상태는 초안, 검토, 게시, 재확인 필요다.

다른 모듈은 `MI_CONTENT.open(type)`을 처음 사용할 때 호출한다. `await repo.list()`는 이름과 상태 등의 색인을 반환하고 `await repo.list(true)`는 새로고침한다. `await repo.get(id)`로 본문을 읽고 `await repo.save([{before,after}])`로 저장한다. 수정 시 `before`는 읽은 객체, `after`는 그 사본이며 신규 항목의 `before`는 null이다. 새 항목은 `MI_CONTENT.draft(id,title,fields)`로 만든다. 이 경로는 사내판에서 항목 페이지를, 단독 파일에서 모드별 브라우저 저장소를 사용한다.

| 유형 | 항목 단위와 주요 필드 |
| --- | --- |
| `term` | 용어 하나. `title`, `body`(뜻), `example`(우리 예). 풀이 요청은 빈 초안에 `requested`로 집계한다. |
| `exit` | `method/<정규화한 방식>` 하나에 여섯 단계의 `stages` 줄 목록. `step/<스텝 키>`에 작성한 단계만 우선한다. 스텝별 `lots`는 사용자가 확인한 연속 무이슈 Lot 이름이다. |
| `tpl` | 틀 하나. `title`, `body`. 실제 삽입 시 `MI_CONTENT.use('tpl',id)`로 사용을 기록한다. |
| `faq` | 질문 하나. `title`은 질문, `body`는 답변이다. |

공통 필드는 `id`, `title`, `status`, `created`, `updated`다. 사내판의 첫 세대는 항목 페이지의 `mi.<유형>` 속성에 개정 및 본문 참조를 저장하고, `mi-<유형>` 라벨로 Page Properties 보고서를 구성한다. 읽은 용어, 단계별 선택 체크, 첫 30일 체크는 개인 설정에 저장한다. 「채울 것」과 「첫 30일 체크리스트」는 오늘의 위젯 추가에서 선택한다.

### 제품·상세·스텝

제품은 기존 작성자와 같은 버전으로 충돌을 검사하기 위해 `mi.data.idx`에서 경로를 전환한다. 관리 화면에서 제품 전체를 읽을 때는 `MI_IMPORT.load(MI_STORE)`, 편집할 때는 읽은 값과 버전을 기준으로 `MI_IMPORT.save(MI_STORE, data, version)`를 사용한다. 전환·재개와 원본 복귀는 각각 `MI_IMPORT.migration(MI_STORE).run(progress)`와 `.rollback()`이다.

`MI 제품·스텝 목록` 아래에 제품·상세·스텝별 페이지가 생긴다. `catalog`는 제품 순서를, 제품 항목은 상세·스텝 순서를 보관한다. 스텝은 상세 키와 전체 원본 필드를 보관한다. 키 형식은 `p:<제품키>`, `d:<제품키>/<상세키>`, `s:<제품키>/<스텝키>`이며 각 키 구성 요소는 URL 인코딩한다. 원래 미러가 있으면 그 페이지를 목록으로 이동해 같은 ID와 페이지 이력을 이어 쓴다.

자동 전환은 첫 화면을 표시하고 편집 권한을 확인한 뒤 유휴 시간에 시작한다. 원본과 전체 순서, 항목 값, 목록 보고서 쓰기를 확인한 뒤 경로를 공개한다. 전환 당시 색인은 `mi.entity.legacy.products.<세대>`에 보관한다. 원본 사용을 선택하면 기존 색인의 `retained`가 이후 저장에서도 유지되어 자동 전환을 건너뛴다. 기존 색인이 32 KiB 한도에 닿으면 제외 표시를 별도 속성 `mi.entity.original.products`에 보관한다.
