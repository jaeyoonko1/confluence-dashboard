# confluence-dashboard

사내 Confluence 페이지 안에서 도는 **MI Hub**(검사·계측 업무 허브) 프로토타입입니다. 요청함, 셋업 현황, 평가, 트렌드, 백서·PPID, 보고서를 한 화면에서 다룹니다. 아래 화면은 **합성 데이터**로 실제 실행한 모습입니다.

![홈 화면 (합성 데이터, 실제 실행)](docs/screenshots/01-home.png)

![문의하기 팝업과 이미지 첨부 (합성 데이터, 실제 실행)](docs/screenshots/03-inquiry-attach.png)

![화면 설정: 이름 바꾸기 (합성 데이터, 실제 실행)](docs/screenshots/04-names.png)

![의견 남기기 (합성 데이터, 실제 실행)](docs/screenshots/02-feedback.png)

## 사용법

1. Confluence 페이지의 HTML 매크로(소스 편집기)에 `src/mi-hub/mi-hub-storage.xml` 내용 전체를 붙여넣고 저장합니다. Confluence 없이 보려면 `preview/mi-hub-preview.html`을 브라우저로 엽니다(`.xml`은 브라우저로 직접 열 수 없습니다).
2. 접속하면 소속을 읽어 **MI 담당 화면** 또는 **TD·공정 화면**이 자동으로 열립니다. MI는 오른쪽 위에서 "요청자로 보기"로 전환할 수 있습니다.
3. 단축키: `/` 검색, `N` 문의하기, `1`~`7` 화면 이동, `Esc` 팝업 닫기.
4. **문의하기**(`N` 또는 오른쪽 위 버튼)는 화면 위에 팝업으로 열립니다. 2단계에서 사진·캡처를 끌어다 놓거나, 눌러서 고르거나, `Ctrl+V`로 붙여넣습니다(최대 6장). 보낸 문의는 새로고침해도 남습니다.
5. 상단 **슬라이더 아이콘 → 화면 설정**에서 프리셋을 고르고, **이름 바꾸기**에서 화면의 합성 이름(홍길동, 최TD 등)을 우리 팀 이름으로 바꿉니다. 같은 창 아래 **연결 상태**에서 지금 데이터가 어디에 저장되는지 확인하고 "연결 테스트"를 누를 수 있습니다.
6. LLM이 만든 화면 프리셋 JSON은 같은 창에서 검사한 뒤 적용합니다(`docs/preset-prompt.md`).
7. 하단 **의견 남기기**는 그 페이지의 Confluence 댓글로 VOC를 저장합니다.
8. 오른쪽 위 **창 아이콘**은 Confluence 메뉴 없이 앱 창으로 엽니다. 주소 끝에 `?mih=app`을 붙여도 됩니다.

## 저장되는 곳

| 환경 | 문의·의견·프리셋 |
|---|---|
| Confluence Server/Data Center의 HTML 매크로 | Confluence 페이지 속성(문의·프리셋), 댓글(의견), 첨부 파일(사진). 20초마다 다른 사람의 변경을 가져옵니다. |
| 미리보기 파일, 또는 Confluence에 접근할 수 없는 환경(예: Cloud의 별도 프레임) | 이 브라우저에만 저장. 화면 아래와 "연결 상태"에 그렇게 표시됩니다. |

나머지 업무 데이터(셋업, 평가, 트렌드 등)는 합성 데이터이며 저장되지 않습니다.

## 구성

| 경로 | 내용 |
|---|---|
| `src/mi-hub/mi-hub-storage.xml` | MI Hub 프로토타입 v2.4 (Confluence HTML 매크로용, **원본**) |
| `preview/mi-hub-preview.html` | Confluence 없이 여는 미리보기. 원본에서 `python tools/build-preview.py`로 다시 만듭니다 |
| `src/mi-dashboard/mi-dashboard-storage.xml` | 초기 평가 대시보드 v0.3.2 (라벨 `mi-eval` 페이지에 실제 저장) |
| `docs/design-v2.md`, `docs/design-v1.md` | 설계 v2(현재 기준), v1 초안 |
| `docs/preset-prompt.md` | 동료용 프리셋 생성 LLM 프롬프트 |
| `docs/four-week-plan.md` | 12/14~1/8 4주 VOC 운영 계획 |

## 상태

프로토타입 단계입니다. 메신저 요약, DATAS, 의뢰서 연동은 화면만 있고 실제 수집은 없습니다. v2.4는 모의 Confluence 서버(속성·첨부·다른 사용자 동기화)와 브라우저에서 검증했고, 실제 사내 Confluence와 Cloud에서의 동작은 사용자가 확인 중입니다.
