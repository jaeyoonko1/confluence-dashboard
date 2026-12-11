# confluence-dashboard

사내 Confluence HTML 매크로 안에서 도는 MI(검사·계측) 업무 플랫폼. 이 파일이 에이전트 작업 규칙의 원본이고 CLAUDE.md 는 이 파일을 불러온다.
이 저장소의 작업에서는 아래 규칙이 전역 설정(PLAN.md 작성, 보고 형식 등)보다 우선한다.

## 역할
- Claude: 작업 지시, 결과 검토, 커밋·푸시.
- Codex: 구현과 테스트. 지시받은 범위만 고치고 바로 구현한다. **커밋·푸시·브랜치 생성은 하지 않는다.**

## 구조
- `src/mi-platform-v4/`: 현재 개발 대상. `style.css` · `data.js`(합성 데이터) · `store.js` · `import.js` · `app.js`
- `src/mi-platform-v4/mi-platform-v4-storage.xml`, `preview/mi-platform-v4-mockup.html`: **생성물, 직접 수정 금지**
- `src/mi-hub/`(v2.4, 미리보기는 `python tools/build-preview.py`): 지시가 있을 때만 수정
- 설계 기준: `docs/design-v4-platform.md`

## 빌드와 테스트
1. `python tools/build-v4.py` (src 를 고치면 항상 실행하고 생성물도 함께 커밋)
2. `python tools/check.py` (통과해야 완료)
3. 배포 커밋 직전: `python tools/stamp.py` (버전 = 푸시 시각)
- 화면 동작을 바꾸면 `tools/check.py` 에 그 동작을 확인하는 검사를 추가한다.

## 규칙
- 공개 저장소다. 사람·제품·스텝·설비·회사 이름과 수치는 모두 합성 데이터만 쓴다. 실제 사내 정보, 계정, 주소를 넣지 않는다.
- 화면 밀도 기본값은 촘촘(compact)이다. 여백을 키우지 않는다.
- 외부 CDN·네트워크 의존을 넣지 않는다(사내망의 단일 매크로 파일).
- 소스에 `]]>`, `</script` 를 넣지 않는다(빌드가 거부).
- 화면 문구는 한국어.
- 로딩을 최소화한다. 시작 때는 첫 화면에 필요한 것만 읽고 그리며, 나머지 화면·데이터는 열 때 읽는다(속성은 캐시). 시작을 막는 REST 호출을 늘리지 않는다.
- 두 데이터 모드: 미리보기는 합성 데이터, Confluence 빌드(`data-plain`)는 빈 채로 시작. 둘 다 깨지지 않게 한다.
- 사내 REST 제약: `descendant/page` 는 500(→ `child/page` 반복·CQL `ancestor=`), CQL `label is not empty` 는 400. 운영 공간의 실제 키·페이지 ID는 공개 저장소에 적지 않는다. 점검은 `src/tools/thermal-mi-access-check.xml`.
- PR 은 만들지 않는다. 테스트 통과 후 main 에 직접 커밋·푸시한다.

## 완료 보고
10줄 이내: 바꾼 파일, 한 일, 실행한 검사와 결과, 못 한 것.
