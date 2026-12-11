"""로컬 시험 환경의 버전, 경로, 포트."""
import os
from pathlib import Path

CONFLUENCE_VERSION = "9.2.27"
JAVA_MAJOR = 17
POSTGRES_VERSION = "16.10-1"
ROOT = Path(os.environ.get("CONFLUENCE_LOCAL_ROOT", r"C:\CODEX\confluence-local-env")).resolve()
REPO = Path(__file__).resolve().parents[2]
HOST = "127.0.0.1"
HTTP, PG, SMTP, MAIL_UI, SHUTDOWN, SYNCHRONY = 8090, 5433, 1025, 8025, 8000, 8091
HEAP_MIN, HEAP_MAX = "2g", "8g"
URL = f"http://{HOST}:{HTTP}"
SPACE = "MITEST"
CONF = f"confluence-{CONFLUENCE_VERSION}"
JDK = f"jdk-{JAVA_MAJOR}"
POSTGRES = f"postgresql-{POSTGRES_VERSION}"
PACKAGES = {
    CONF: (f"https://product-downloads.atlassian.com/software/confluence/downloads/atlassian-confluence-{CONFLUENCE_VERSION}.zip", 990, "bin/catalina.bat"),
    JDK: (f"https://api.adoptium.net/v3/binary/latest/{JAVA_MAJOR}/ga/windows/x64/jdk/hotspot/normal/eclipse", 182, "bin/java.exe"),
    POSTGRES: (f"https://get.enterprisedb.com/postgresql/postgresql-{POSTGRES_VERSION}-windows-x64-binaries.zip", 308, "bin/initdb.exe"),
    "mailpit": ("https://github.com/axllent/mailpit/releases/latest/download/mailpit-windows-amd64.zip", 11, "mailpit.exe"),
}


def check_root():
    if ROOT == REPO or ROOT.is_relative_to(REPO):
        raise SystemExit("런타임은 저장소 밖에 두세요.")

