#!/usr/bin/env bash
# Example HAR plugin stage: every JSON file in the change parses (jq).
# Replace the check with your own; keep the contract below.
#
# Stage script contract (full reference: .har/STAGES.md in a harnessed repo):
#   - stdout: a single JSON result object (status, stageId, agent_id, ...)
#   - stderr: human-readable progress
#   - $1: agent slot id; extra args may follow
#   - artifacts: write reports and logs under .har/artifacts/example-check/
#   - exit code: the real status (0 = pass)
#
# Settings (.har/harness.env, declared in template.manifest.json "settings"):
#   HARNESS_EXAMPLE_BIN    the jq to run (default: jq on PATH)
#   HARNESS_EXAMPLE_PATHS  folders to check, space-separated (default: .)
#   HARNESS_EXAMPLE_MODE   fail (default) or report: report lists bad files without failing
#
# Usage: ./.har/stages/example-check.sh <agent-id> [extra args...]
set -euo pipefail

# The runner exports WORK_DIR, ENV_FILE, AGENT_ID and HAR_HARNESS_DIR, with
# harness.env and the slot env file already sourced.
HARNESS_DIR="${HAR_HARNESS_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"

AGENT_ID="${1:-${AGENT_ID:?Usage: example-check.sh <agent-id> [extra args...]}}"
now_ms() { node -e 'process.stdout.write(String(Date.now()))' 2>/dev/null || echo 0; }

WORK_DIR="${WORK_DIR:?No slot work dir for agent ${AGENT_ID}: run har env launch ${AGENT_ID} first}"
ARTIFACTS_DIR="$HARNESS_DIR/artifacts/example-check"
mkdir -p "$ARTIFACTS_DIR"
: > "$ARTIFACTS_DIR/jq.log"
START=$(now_ms)

JQ="${HARNESS_EXAMPLE_BIN:-jq}"
PATHS="${HARNESS_EXAMPLE_PATHS:-.}"
MODE="${HARNESS_EXAMPLE_MODE:-fail}"

# One JSON result on stdout (and in report.json), built by node so file names never break the quoting.
result() { # status exit message
  STATUS="$1" MESSAGE="$3" CHECKED="${CHECKED:-0}" INVALID="${INVALID:-}" TOTAL=$(( $(now_ms) - START )) \
    AGENT="$AGENT_ID" REPORT="$ARTIFACTS_DIR/report.json" MODE="$MODE" node -e '
    const e = process.env;
    const invalid = e.INVALID ? e.INVALID.split("\n").filter(Boolean) : [];
    const out = { status: e.STATUS, stageId: "example-check", kind: "test", agent_id: Number(e.AGENT),
      total_ms: Number(e.TOTAL), mode: e.MODE, files_checked: Number(e.CHECKED), invalid_count: invalid.length,
      invalid, report: e.REPORT, output: e.MESSAGE };
    require("fs").writeFileSync(e.REPORT, JSON.stringify(out, null, 2) + "\n");
    process.stdout.write(JSON.stringify(out, null, 2) + "\n");'
  exit "$2"
}

case "$MODE" in
  fail|report) ;;
  *) result error 1 "HARNESS_EXAMPLE_MODE must be fail or report (got '$MODE')" ;;
esac

if ! command -v "$JQ" >/dev/null 2>&1; then
  echo "==> [example-check agent-${AGENT_ID}] $JQ not found" >&2
  result error 1 "jq not found ($JQ). Install it (brew install jq, apt-get install jq) or set HARNESS_EXAMPLE_BIN"
fi

cd "$WORK_DIR"
for p in $PATHS; do
  [ -e "$p" ] || result error 1 "HARNESS_EXAMPLE_PATHS entry '$p' not found in the work dir"
done

echo "==> [example-check agent-${AGENT_ID}] checking JSON files in ${WORK_DIR} (${PATHS})" >&2
# Tracked and new files, .gitignore respected. A while-read loop keeps it working on macOS bash 3.2.
CHECKED=0
INVALID=""
# shellcheck disable=SC2086 # PATHS is a space-separated list on purpose
while IFS= read -r file; do
  [ -f "$file" ] || continue
  CHECKED=$((CHECKED + 1))
  if ! "$JQ" empty "$file" >/dev/null 2>>"$ARTIFACTS_DIR/jq.log"; then
    echo "    invalid JSON: $file" >&2
    INVALID="${INVALID}${file}
"
  fi
done < <(git ls-files --cached --others --exclude-standard -- $PATHS | grep -E '\.json$' || true)

if [ -z "$INVALID" ]; then
  result pass 0 "$CHECKED JSON files parse"
elif [ "$MODE" = report ]; then
  result pass 0 "report only: some JSON files do not parse (HARNESS_EXAMPLE_MODE=report)"
else
  result fail 1 "some JSON files do not parse: see invalid and .har/artifacts/example-check/jq.log"
fi
