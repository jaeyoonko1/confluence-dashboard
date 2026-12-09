# confluence-dashboard

사내 Confluence 페이지 안에서 도는 **MI Hub**(검사·계측 업무 허브) 프로토타입입니다. 요청함, 셋업 현황, 평가, 트렌드, 백서·PPID, 보고서를 한 화면에서 다룹니다. 아래 화면은 **합성 데이터**로 실제 실행한 모습입니다.

![홈 화면 (합성 데이터, 실제 실행)](docs/screenshots/01-home.png)

![의견 남기기 (합성 데이터, 실제 실행)](docs/screenshots/02-feedback.png)

## Confluence 없이 미리보기

`preview/mi-hub-preview.html`을 브라우저로 열면 됩니다(`.xml`은 브라우저로 직접 열 수 없습니다). 합성 데이터로 화면과 조작을 볼 수 있고, 저장·댓글·소속 인식 같은 Confluence 연동은 사내 Confluence에서만 동작합니다. `.xml`을 수정하면 이 파일도 같은 내용으로 다시 만들어야 합니다.

## 사용법

1. Confluence에서 새 페이지를 만들고 **소스 편집기**를 엽니다.
2. `src/mi-hub/mi-hub-storage.xml` 내용 전체를 붙여넣고 저장합니다.
3. 접속하면 소속을 읽어 **MI 담당 화면** 또는 **TD·공정 화면**이 자동으로 열립니다. MI는 오른쪽 위에서 "요청자로 보기"로 전환할 수 있습니다.
4. 단축키: `/` 검색, `N` 문의하기, `1`~`7` 화면 이동.
5. 오른쪽 위 **창 아이콘**을 누르면 Confluence 메뉴 없이 앱 창으로 열립니다. 주소 끝에 `?mih=app`을 붙여도 됩니다.
6. 상단 **슬라이더 아이콘**에서 화면 프리셋을 고르거나 LLM이 만든 JSON을 검사해 적용합니다(`docs/preset-prompt.md`).
7. 하단 **의견 남기기**를 누르면 그 페이지의 Confluence 댓글로 VOC가 저장됩니다.

저장되는 것은 의견(댓글)과 팀 공유 프리셋(페이지 속성)뿐이고, 나머지 데이터는 합성입니다.

## 구성

| 경로 | 내용 |
|---|---|
| `src/mi-hub/mi-hub-storage.xml` | MI Hub 프로토타입 v2.3 (Confluence HTML 매크로용) |
| `src/mi-dashboard/mi-dashboard-storage.xml` | 초기 평가 대시보드 v0.3.2 (라벨 `mi-eval` 페이지에 실제 저장) |
| `preview/mi-hub-preview.html` | Confluence 없이 브라우저로 여는 미리보기 |
| `docs/design-v2.md` | 설계 v2 (현재 기준) |
| `docs/design-v1.md` | 설계 v1 초안 (MI Planner 기반) |
| `docs/preset-prompt.md` | 동료용 프리셋 생성 LLM 프롬프트 |
| `docs/four-week-plan.md` | 12/14~1/8 4주 VOC 운영 계획 |

## 상태

프로토타입 단계입니다. 메신저 요약, DATAS, 의뢰서 연동은 화면만 있고 실제 수집은 아직 없습니다. 사내 Confluence에서의 동작은 사용자가 직접 확인 중입니다.
