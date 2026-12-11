# Windows 로컬 Confluence 9.2 LTS

Windows x64, 일반 사용자 PowerShell, Python 3.12에서 사용한다. 저장소 루트에서 아래 순서로 실행한다. 설치 파일, DB, 홈, 로그는 기본적으로 `C:\CODEX\confluence-local-env`에 둔다. 이 경로를 쓸 수 없으면 첫 실행 전에 `$env:CONFLUENCE_LOCAL_ROOT = "$env:LOCALAPPDATA\confluence-local-env"`를 설정하고 이후에도 같은 경로를 사용한다.

~~~powershell
cd tools/local-confluence
python fetch.py          # 예상 크기와 URL만 표시
python fetch.py --yes    # 인터넷 연결 시 한 번, downloads에 보관 후 압축 해제
python start.py
~~~

## 최초 설치

1. [설치 마법사](http://127.0.0.1:8090)에서 **Production**을 선택하고 라이선스 키를 입력한다. 9.2.27은 공개 3시간 timebomb 라이선스를 받아들인다. 만료되면 읽기 전용이 된다. `stop.py` → `start.py`로 시간이 갱신된다는 외부 보고는 이 환경에서 확인하지 않았다. [Atlassian timebomb 라이선스](https://developer.atlassian.com/platform/marketplace/timebomb-licenses-for-testing-server-apps/)
2. **Non-clustered** → **PostgreSQL**을 선택한다. 호스트는 `127.0.0.1`, 포트는 `5433`, DB와 사용자는 모두 `mitest`다. 암호는 런타임의 `private/database.json`에서 `mitest` 값을 사용한다. JDBC 입력 방식이면 `jdbc:postgresql://127.0.0.1:5433/mitest`다.
3. **Empty Site** → **내부 사용자 관리**를 선택한다. 관리자 계정은 `mitest-admin`, 이메일은 `admin@example.invalid`, 암호는 `start.py`가 준비한 런타임의 `private/accounts.json`에서 `admin` 값을 사용한다. 기본 URL은 `http://127.0.0.1:8090`이다.
4. 설치가 끝나면 `python seed.py`를 실행한다. HTML 매크로 모듈 두 개를 켜고 `MITEST` 공간과 `mitest-viewer` 계정이 없으면 생성한 뒤 공간 읽기 권한을 부여한다. 새 보기 계정의 암호는 같은 파일의 `viewer` 값이다. 사용자 생성 REST는 `example.invalid` 주소를 HTTP 400으로 거부하므로 `viewer@example.com`을 쓴다. 반복 실행해도 기존 암호를 재설정하지 않는다.
5. 보기 계정으로 별도 세션에서 열람과 편집 제한을 확인한다. `seed.py` 는 `MITEST` 에서 `confluence-users` 그룹의 만들기·편집 권한을 회수한다(새 공간 기본값이면 보기 계정도 편집할 수 있다).

REST 스크립트는 기본적으로 계정 파일의 관리자 암호를 사용한다. 다른 관리자로 실행하려면 `CONFLUENCE_ADMIN`과 `CONFLUENCE_ADMIN_PASSWORD`를 프로세스 환경에 설정한다.

## 메일 설정

관리 → 메일 서버 → 새 SMTP에서 호스트 `127.0.0.1`, 포트 `1025`, 발신 주소 `test@example.com`을 입력한다. 인증 이름은 비우고 TLS는 끈다. 이 설정으로 테스트 메일 수신을 확인했다. [Mailpit 받은편지함](http://127.0.0.1:8025)

## 소스 편집기 (최초 1회)

9.2 에 Source Editor 가 들어 있지만 기본값은 아무에게도 허용하지 않는다. 관리 ⚙ → Source Editor → 편집 → Restrict to groups 에 `confluence-administrators` → Save. 이후 `mitest-admin` 의 페이지 편집 화면 오른쪽 위 `</>` 버튼으로 연다. 설정은 DB 에 남는다.

## 게시·점검·종료

~~~powershell
python publish.py
python quirks.py
python stop.py
~~~

`publish.py`는 MITEST에서 파일명을 제목(확장자 제외)으로 사용하고 같은 제목이 있으면 새 버전으로 갱신한다. 각 페이지를 다시 읽어 XML의 매크로 본문과 문자 참조 순서를 비교한다. `quirks.py`는 같은 공간의 **문자 참조 재현 점검** 페이지를 생성·갱신한 뒤 네 항목을 표로 출력한다. 다중 expand는 합성 속성 16개로 시험한다. HTTP 상태와 응답 형식을 함께 확인한다.

### 9.2.27 실측 결과

| 점검 항목 | 관측 결과 |
| --- | --- |
| CQL `label is not empty` | HTTP 400 재현 |
| `descendant/page` | HTTP 500, `application/json` 본문으로 부분 재현. HTTP 500과 `text/html`이면 재현 |
| 다중 expand | HTTP 200으로 500 미재현 |
| 문자 참조 변환 | REST 저장 및 storage ↔ editor 변환 API에서 모두 미재현. 브라우저 편집기 저장은 미확인 |

HTML 매크로가 꺼져 있으면 저장본이 `<ac:macro ac:name="html" />`로 바뀌고 본문이 사라진다. 이때는 문자 참조 판정을 보류한다. `python seed.py` 실행 후 게시와 점검을 다시 실행한다.

이후에는 `start.py`와 `stop.py`를 사용한다. 시작 실패 시 런타임의 `logs/`와 Confluence 홈의 `logs/`를 확인한다. 종료는 기록된 PID와 생성 시각을 검사하고 Tomcat과 DB에는 정상 종료를 요청한다. Mailpit의 기본 메일함은 종료하면 비워진다. DB를 유지하려면 `pgdata`, `private`, `confluence-home`을 함께 보관한다.

버전과 포트·힙은 `config.py`에서 바꾼다(기본 힙 2g–8g). 다른 버전의 독립 시험에는 새 런타임 폴더를 지정해 기존 홈과 DB의 자동 업그레이드를 피한다. JDK 17과 Mailpit의 다운로드는 최신 릴리스를 가리키므로 동일 바이너리로 재시험할 때는 보관한 ZIP을 사용한다. 이 환경은 사내 설정·플러그인·데이터 규모를 복제하지 않으며 Chrome 118에서의 화면 동작은 별도로 확인해야 한다.

