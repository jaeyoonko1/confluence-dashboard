#!/usr/bin/env bash
# Codex CLI 에 작업 하나를 맡기고 마지막 보고와 변경 요약만 출력한다.
# 사용: bash tools/codex-task.sh <지시 파일>   (후속 지시는 새 지시 파일로 다시 실행)
set -euo pipefail
task=$(realpath "$1")
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || echo "주의: 작업 전부터 커밋 안 된 변경이 있습니다"
git pull -q --ff-only
log=$(mktemp) out=$(mktemp)
if ! codex exec -s workspace-write -o "$out" - <"$task" >"$log" 2>&1; then
  tail -20 "$log"; echo "codex 실패. 전체 로그: $log"; exit 1
fi
cat "$out"
echo "--- 변경"; git status --short; git diff --stat
echo "--- 전체 로그: $log"
