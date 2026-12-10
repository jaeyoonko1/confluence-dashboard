"""배포 커밋 직전에 KST 시각을 기록하고 같은 버전의 생성물을 만든다."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import subprocess
import sys

if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    version = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
    (root / "src/mi-platform-v4/version.txt").write_text(version + "\n", encoding="utf-8")
    subprocess.run([sys.executable, root / "tools/build-v4.py"], check=True)
