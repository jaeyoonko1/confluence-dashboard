import csv
import json
import os
import secrets
import socket
import subprocess
import time
import xml.etree.ElementTree as ET

from config import (CONF, HEAP_MAX, HEAP_MIN, HOST, HTTP, JDK, MAIL_UI, PACKAGES,
                    PG, POSTGRES, ROOT, SHUTDOWN, SMTP, SYNCHRONY, URL)
from runtime import launch, locked, owned, wait_ready
from rest import ensure_accounts

DATA = ROOT / "pgdata"
BIN = ROOT / POSTGRES / "bin"
HOME_DIR = ROOT / "confluence-home"


def credentials():
    private = ROOT / "private"
    private.mkdir(exist_ok=True)
    sid = next(csv.reader([subprocess.check_output(
        ["whoami", "/user", "/fo", "csv", "/nh"], text=True).strip()]))[-1]
    subprocess.run(["icacls", private, "/inheritance:r", "/grant:r", f"*{sid}:(OI)(CI)F"],
                   check=True, stdout=subprocess.DEVNULL)
    file = private / "database.json"
    if not file.exists():
        if (DATA / "PG_VERSION").exists():
            raise SystemExit("기존 DB의 private/database.json을 복원하세요.")
        tmp = file.with_suffix(".tmp")
        tmp.write_text(json.dumps({k: secrets.token_urlsafe(32) for k in ("postgres", "mitest", "shutdown")}))
        tmp.replace(file)
    return json.loads(file.read_text())


def free_ports(*ports):
    for port in ports:
        with socket.socket() as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            try:
                sock.bind((HOST, port))
            except OSError:
                raise SystemExit(f"포트 사용 중: {HOST}:{port}") from None


def listening(port):
    try:
        with socket.create_connection((HOST, port), 1):
            return True
    except OSError:
        return False


def postgres(keys):
    with owned("postgres") as handle:
        if handle is None:
            free_ports(PG)
            if not (DATA / "PG_VERSION").exists():
                pw = ROOT / "private" / "init-password"
                pw.write_text(keys["postgres"] + "\n", encoding="ascii")
                try:
                    subprocess.run([BIN / "initdb.exe", "-D", DATA, "-U", "postgres", "-E", "UTF8",
                                    "--locale=C", "--auth=scram-sha-256", f"--pwfile={pw}"], check=True)
                finally:
                    pw.unlink(missing_ok=True)
            proc = launch("postgres", [BIN / "postgres.exe", "-D", DATA, "-h", HOST, "-p", str(PG),
                                       "-c", "default_transaction_isolation=read committed"])
            wait_ready(proc, lambda: listening(PG), 60)
    # readiness requires an authenticated connection, including on a partial restart.
    sql = (f"SELECT 'CREATE ROLE mitest LOGIN PASSWORD ''{keys['mitest']}''' "
           "WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='mitest') \\gexec\n"
           "SELECT 'CREATE DATABASE mitest OWNER mitest ENCODING ''UTF8'' TEMPLATE template0' "
           "WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname='mitest') \\gexec\n")
    ready = [BIN / "pg_isready.exe", "-h", HOST, "-p", str(PG), "-U", "postgres"]
    for _ in range(60):
        if subprocess.run(ready, stdout=subprocess.DEVNULL).returncode == 0:
            break
        time.sleep(1)
    subprocess.run([BIN / "psql.exe", "-X", "-w", "-q", "-v", "ON_ERROR_STOP=1", "-h", HOST,
                    "-p", str(PG), "-U", "postgres", "-d", "postgres"], input=sql, text=True,
                   check=True, env=dict(os.environ, PGPASSWORD=keys["postgres"]),
                   stderr=subprocess.DEVNULL)


def confluence(keys):
    base = ROOT / CONF
    home = HOME_DIR.as_posix()
    HOME_DIR.mkdir(exist_ok=True)
    prop = base / "confluence/WEB-INF/classes/confluence-init.properties"
    lines = prop.read_bytes().splitlines()
    lines = [line for line in lines if not line.strip().startswith(b"confluence.home=")]
    # Java Properties accepts UTF-16 code units, including pairs for non-BMP paths.
    escaped = "".join(char if char.isascii() else "".join("\\u" + unit.hex() for unit in _units(char))
                      for char in home)
    prop.write_bytes(b"\r\n".join(lines + [("confluence.home=" + escaped).encode("ascii")]) + b"\r\n")
    server = base / "conf/server.xml"
    tree = ET.parse(server, parser=ET.XMLParser(target=ET.TreeBuilder(insert_comments=True)))
    tree.getroot().attrib.update(address=HOST, port=str(SHUTDOWN), shutdown=keys["shutdown"])
    connectors = tree.findall(".//Connector")
    if len(connectors) != 1 or "AJP" in connectors[0].get("protocol", ""):
        raise SystemExit("server.xml의 활성 HTTP Connector 구성을 확인하세요.")
    connectors[0].attrib.update(address=HOST, port=str(HTTP))
    tree.write(server, encoding="utf-8", xml_declaration=True)

    # Apply last, after the heap defaults in the vendor's setenv.bat.
    setenv = base / "bin/setenv.bat"
    vendor = setenv.with_name("setenv-vendor.bat")
    if not vendor.exists():
        setenv.rename(vendor)
    options = (f"-Xms{HEAP_MIN} -Xmx{HEAP_MAX} -Dsynchrony.host={HOST} -Dsynchrony.bind={HOST} "
               f"-Dsynchrony.port={SYNCHRONY} "
               f"-Dcom.sun.management.jmxremote.host={HOST} -Djava.rmi.server.hostname={HOST}")
    setenv.write_bytes(b'@call "%~dp0setenv-vendor.bat" %*\r\n'
                       + f'set "CATALINA_OPTS=%CATALINA_OPTS% {options}"\r\n'.encode("ascii"))
    env = dict(os.environ, JAVA_HOME=str(ROOT / JDK), JRE_HOME=str(ROOT / JDK),
               CATALINA_BASE=str(base), CATALINA_HOME=str(base), CONFLUENCE_HOME=str(HOME_DIR))
    proc = launch("confluence", [os.environ["ComSpec"], "/d", "/c", str(base / "bin/catalina.bat"), "run"],
                  cwd=base / "bin", env=env)
    wait_ready(proc, lambda: listening(HTTP), 300)


def _units(value):
    data = value.encode("utf-16-be")
    return (data[i:i + 2] for i in range(0, len(data), 2))


def main():
    with locked():
        for name, (_, _, marker) in PACKAGES.items():
            if not (ROOT / name / marker).is_file():
                raise SystemExit("먼저 fetch.py --yes를 실행하세요.")
        keys = credentials()
        ensure_accounts()
        postgres(keys)
        with owned("mailpit") as handle:
            if handle is None:
                free_ports(SMTP, MAIL_UI)
                proc = launch("mailpit", [ROOT / "mailpit/mailpit.exe", "--smtp", f"{HOST}:{SMTP}",
                                          "--listen", f"{HOST}:{MAIL_UI}"])
                wait_ready(proc, lambda: listening(SMTP) and listening(MAIL_UI), 30)
        with owned("confluence") as handle:
            if handle is None:
                free_ports(HTTP, SHUTDOWN, SYNCHRONY)
                confluence(keys)
        print(f"Confluence {URL}   Mailpit http://{HOST}:{MAIL_UI}")


if __name__ == "__main__":
    main()

