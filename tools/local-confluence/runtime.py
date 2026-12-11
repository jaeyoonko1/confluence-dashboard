"""Windows 프로세스 소유권과 시작/종료 직렬화."""
import _winapi
import ctypes
import json
import msvcrt
import subprocess
import time
from contextlib import contextmanager

from config import ROOT, check_root


@contextmanager
def locked():
    check_root()
    ROOT.mkdir(parents=True, exist_ok=True)
    with (ROOT / "lifecycle.lock").open("a+b") as lock:
        lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            raise SystemExit("다른 시작/종료 작업이 실행 중입니다.") from None
        try:
            yield
        finally:
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)


def creation(handle):
    times = [ctypes.c_ulonglong() for _ in range(4)]
    if not ctypes.windll.kernel32.GetProcessTimes(ctypes.c_void_p(int(handle)), *(ctypes.byref(t) for t in times)):
        raise ctypes.WinError()
    return times[0].value


def record(name):
    return ROOT / (name + ".pid.json")


@contextmanager
def owned(name):
    path = record(name)
    handle = None
    if path.exists():
        pid, stamp = json.loads(path.read_text())
        try:
            handle = _winapi.OpenProcess(0x1000 | 0x100000 | 1, False, pid)
        except OSError as exc:
            if exc.winerror != 87:
                raise
        if handle is not None and (creation(handle) != stamp or _winapi.WaitForSingleObject(handle, 0) == 0):
            _winapi.CloseHandle(handle)
            handle = None
        if handle is None:
            path.unlink()
    try:
        yield handle
    finally:
        if handle is not None:
            _winapi.CloseHandle(handle)


def launch(name, argv, *, cwd=None, env=None):
    logs = ROOT / "logs"
    logs.mkdir(exist_ok=True)
    with (logs / (name + ".log")).open("ab") as log:
        proc = subprocess.Popen(argv, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                                stdout=log, stderr=subprocess.STDOUT,
                                creationflags=subprocess.CREATE_NO_WINDOW)
    path = record(name)
    tmp = path.with_suffix(".tmp")
    try:
        tmp.write_text(json.dumps([proc.pid, creation(proc._handle)]))
        tmp.replace(path)
    except OSError:
        proc.terminate()
        raise
    return proc


def wait_ready(proc, probe, seconds):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            break
        if probe():
            return
        time.sleep(1)
    raise SystemExit(f"시작을 확인하지 못했습니다. {ROOT / 'logs'} 확인 후 stop.py를 실행하세요.")

