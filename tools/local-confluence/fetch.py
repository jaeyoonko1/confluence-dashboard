import argparse
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path

from config import PACKAGES, ROOT, check_root


def install(name, url, marker):
    target = ROOT / name
    if (target / marker).is_file():
        return
    if target.exists():
        raise SystemExit(f"불완전한 설치 경로를 확인하세요: {target}")
    downloads = ROOT / "downloads"
    downloads.mkdir(parents=True, exist_ok=True)
    archive = downloads / f"{name}.zip"
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        stage = Path(temp)
        if not archive.exists():
            partial = stage / "download.part"
            request = urllib.request.Request(url, headers={"User-Agent": "local-test-setup/1.0"})  # 기본 UA 는 403
            with urllib.request.urlopen(request, timeout=300) as response, partial.open("wb") as out:
                shutil.copyfileobj(response, out)
            with zipfile.ZipFile(partial):
                pass
            partial.rename(archive)
        extracted = stage / "unpacked"
        with zipfile.ZipFile(archive) as package:
            package.extractall(extracted)
        roots = [p.parents[len(Path(marker).parts) - 1] for p in extracted.rglob(Path(marker).name)
                 if p.as_posix().lower().endswith("/" + marker.lower())]
        if len(roots) != 1:
            raise SystemExit(f"ZIP 구조 확인 필요: {archive}")
        roots[0].rename(target)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--yes", action="store_true")
    args = parser.parse_args()
    print(f"다운로드 위치: {ROOT / 'downloads'}")
    for name, (url, size, _) in PACKAGES.items():
        print(f"{name:20} 약 {size} MB  {url}")
    if args.yes:
        check_root()
        for name, (url, _, marker) in PACKAGES.items():
            install(name, url, marker)


if __name__ == "__main__":
    main()

