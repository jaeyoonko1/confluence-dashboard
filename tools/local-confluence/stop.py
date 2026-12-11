import _winapi
import json
import socket
import subprocess

from config import HOST, POSTGRES, ROOT, SHUTDOWN
from runtime import locked, owned, record


def verify_tomcat_listener(pid):
    # catalina.bat run keeps the recorded cmd.exe alive while its JVM runs.
    script = f"""
$ErrorActionPreference = 'Stop'
$listener = Get-NetTCPConnection -State Listen -LocalAddress '{HOST}' -LocalPort {SHUTDOWN}
$ownerId = $listener.OwningProcess
while ($ownerId -and $ownerId -ne {pid}) {{
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$ownerId"
    $ownerId = $process.ParentProcessId
}}
if ($ownerId -ne {pid}) {{ exit 1 }}
"""
    subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script], check=True)


def stop(name):
    with owned(name) as handle:
        if handle is None:
            return
        pid = json.loads(record(name).read_text())[0]
        if name == "confluence":
            verify_tomcat_listener(pid)
            token = json.loads((ROOT / "private/database.json").read_text())["shutdown"]
            with socket.create_connection((HOST, SHUTDOWN), timeout=5) as sock:
                sock.sendall(token.encode("ascii"))
        elif name == "postgres":
            data = ROOT / "pgdata"
            if int((data / "postmaster.pid").read_text().splitlines()[0]) != pid:
                raise SystemExit("DB가 기록한 PID가 다릅니다. 종료를 중단합니다.")
            subprocess.run([ROOT / POSTGRES / "bin/pg_ctl.exe", "-D", data,
                            "stop", "-m", "fast", "-w", "-t", "120"], check=True)
        else:
            _winapi.TerminateProcess(handle, 0)
        if name == "confluence" and _winapi.WaitForSingleObject(handle, 60000) != 0:
            # Tomcat 이 HTTP 를 닫고도 JVM 이 남는 일이 있다. 기록한 cmd 와 그 자식만 끝낸다.
            subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], check=True, stdout=subprocess.DEVNULL)
        if _winapi.WaitForSingleObject(handle, 120000) != 0:
            raise SystemExit(f"{name} 종료 대기 시간 초과. 로그 확인 후 다시 실행하세요.")
        record(name).unlink()
        print(f"{name} 종료 (PID {pid})")


if __name__ == "__main__":
    with locked():
        for service in ("confluence", "mailpit", "postgres"):
            stop(service)

