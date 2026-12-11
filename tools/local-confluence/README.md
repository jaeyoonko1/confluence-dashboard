# Windows 로컬 Confluence 9.2 LTS

Windows x64, 일반 사용자 PowerShell, Python 3.12에서 사용한다. 저장소 루트에서 아래 순서로 실행한다. 설치 파일, DB, 홈, 로그는 기본적으로 `C:\CODEX\confluence-local-env`에 둔다. 이 경로를 쓸 수 없으면 첫 실행 전에 `$env:CONFLUENCE_LOCAL_ROOT = "$env:LOCALAPPDATA\confluence-local-env"`를 설정하고 이후에도 같은 경로를 사용한다.

~~~powershell
cd tools/local-confluence
python fetch.py          # 예상 크기와 URL만 표시
python fetch.py --yes    # 인터넷 연결 시 한 번, downloads에 보관 후 압축 해제
python start.py
~~~

## 최초 설치

1. [Confluence 설치 마법사](http://127.0.0.1:8090)를 열고 운영용 설치(Production installation)를 선택한다. Data Center 배포 방식은 단일 노드(Single node)로 설정한다.
2. 라이선스를 직접 붙여 넣는다. Atlassian은 2026-03-30부터 신규 고객 평가판 발급을 중단했다. 회사 관리자에게 **Confluence Data Center 개발자(비운영) 라이선스**를 요청하거나, 개발자 문서의 3시간 만료 공개 timebomb 라이선스를 사용한다. 후자의 9.2 수락 여부는 미확인이다. 키는 저장소에 넣지 않는다. [Atlassian timebomb 라이선스](https://developer.atlassian.com/platform/marketplace/timebomb-licenses-for-testing-server-apps/)
3. 외부 데이터베이스에서 PostgreSQL을 선택한다. 호스트 `127.0.0.1`, 포트 `5433`, DB와 사용자 모두 `mitest`다. 암호는 런타임의 `private/database.json`에서 `mitest` 값만 마법사에 입력한다. JDBC 입력 방식이면 `jdbc:postgresql://127.0.0.1:5433/mitest`다. DB는 UTF8, C 로캘, READ COMMITTED로 구성한다.
4. 빈 사이트를 선택하고 로컬 사용자 관리와 관리자 계정을 설정한다. 기본 URL은 `http://127.0.0.1:8090`으로 맞춘다.
5. `python seed.py`로 `MITEST` 공간을 만든다. REST 스크립트는 실행마다 관리자 계정과 암호를 숨김 입력받는다. 자동화 시 `CONFLUENCE_ADMIN`, `CONFLUENCE_ADMIN_PASSWORD`를 프로세스 환경으로 전달할 수 있다.

## 설치 후 관리 화면 설정

아래 항목은 9.2용 공개 REST 쓰기 계약을 확인하지 못해 관리 화면에서 설정한다. 메뉴 이름은 표시 언어에 따라 달라질 수 있다.

- **보기 전용 사용자** — 관리 ⚙ → 사용자 관리 → 그룹에서 시험 그룹을 만들고, 사용자 → 사용자 추가에서 합성 계정을 만든다. 시험 그룹에 넣고 기본 편집 그룹 등 다른 권한을 주는 그룹에서 제외한다. 관리 → 전역 권한에서 시험 그룹에 사용 가능(Can Use)만 부여한다. MITEST → 공간 도구 → 권한 → 권한 편집에서 시험 그룹에 보기만 부여한다. 익명 권한과 사용자 직접 권한도 확인한다. 별도 브라우저 세션에서 이 계정으로 페이지 열람과 편집 제한을 확인한다.
- **HTML 매크로** — 관리 ⚙ → 앱 관리(Manage apps) → 시스템 앱 → Confluence HTML Macros → 모듈 펼치기 → HTML (html) 활성화. HTML 매크로 페이지 편집 권한은 신뢰하는 로컬 관리자에게만 부여한다.
- **메일** — 관리 ⚙ → 메일 서버(Mail Servers) → SMTP 서버 추가. 호스트 `127.0.0.1`, 포트 `1025`, 인증 없음, TLS 없음으로 설정하고 합성 발신 주소 `test@example.invalid`를 사용한다. 테스트 메일 전송 후 [Mailpit 받은편지함](http://127.0.0.1:8025)에서 확인한다.

## 게시·점검·종료

~~~powershell
python publish.py
python quirks.py
python stop.py
~~~

`publish.py`는 MITEST에서 파일명을 제목(확장자 제외)으로 사용하고 같은 제목이 있으면 새 버전으로 갱신한다. 각 페이지를 다시 읽어 XML의 매크로 본문과 문자 참조 순서를 비교한다. `quirks.py`는 같은 공간의 **문자 참조 재현 점검** 페이지를 생성·갱신한 뒤 네 항목을 표로 출력한다. 다중 expand는 합성 속성 16개로 시험한다. HTTP 상태와 응답 형식을 함께 확인한다.

이후에는 `start.py`와 `stop.py`를 사용한다. 시작 실패 시 런타임의 `logs/`와 Confluence 홈의 `logs/`를 확인한다. 종료는 기록된 PID와 생성 시각을 검사하고 Tomcat과 DB에는 정상 종료를 요청한다. Mailpit의 기본 메일함은 종료하면 비워진다. DB를 유지하려면 `pgdata`, `private`, `confluence-home`을 함께 보관한다.

버전과 포트·힙은 `config.py`에서 바꾼다(기본 힙 2g–8g). 다른 버전의 독립 시험에는 새 런타임 폴더를 지정해 기존 홈과 DB의 자동 업그레이드를 피한다. JDK 17과 Mailpit의 다운로드는 최신 릴리스를 가리키므로 동일 바이너리로 재시험할 때는 보관한 ZIP을 사용한다. 이 환경은 사내 설정·플러그인·데이터 규모를 복제하지 않으며 Chrome 118에서의 화면 동작은 별도로 확인해야 한다.

