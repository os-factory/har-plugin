#!/usr/bin/env bash
# Example HAR plugin stage — replace this body with your real check.
#
# Stage script contract (full reference: .har/STAGES.md in a harnessed repo):
#   - stdout: a single JSON result object (status, stageId, agent_id, ...)
#   - stderr: human-readable progress
#   - $1: agent slot id; extra args may follow
#   - artifacts: write reports/screenshots/logs under .har/artifacts/example-check/
#   - exit code: the real status (0 = pass)
#
# Usage: ./.har/stages/example-check.sh <agent-id> [extra args...]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HARNESS_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$HARNESS_DIR/.." && pwd)"
# agent-slot.sh expects SCRIPT_DIR to be .har/ (slot registry lives there)
SCRIPT_DIR="$HARNESS_DIR"

# shellcheck source=/dev/null
source "$HARNESS_DIR/harness.env"
# shellcheck source=/dev/null
source "$HARNESS_DIR/agent-slot.sh"

AGENT_ID="${1:?Usage: example-check.sh <agent-id> [extra args...]}"
validate_agent_id "$AGENT_ID"

ENV_FILE="$(resolve_agent_env_file "$AGENT_ID" "$REPO_ROOT")" || {
  echo "No .env.agent.${AGENT_ID} found." >&2
  har_suggest_launch "$AGENT_ID" >&2
  exit 1
}
set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a

WORK_DIR="$(resolve_agent_work_dir "$ENV_FILE")"

# Artifacts land under the main checkout .har/ (not the worktree).
ARTIFACTS_DIR="$HARNESS_DIR/artifacts/example-check"
mkdir -p "$ARTIFACTS_DIR"

echo "==> [example-check agent-${AGENT_ID}] running in ${WORK_DIR}" >&2
START=$(now_ms)

# ── Replace this block with your real check ───────────────────────────────────
# Run from $WORK_DIR (the agent's isolated checkout). Slot ports/env are already
# loaded from $ENV_FILE. Write evidence under $ARTIFACTS_DIR.
set +e
OUTPUT=$(
  cd "$WORK_DIR" && {
    echo "example-check: OK (replace this with your real verification)"
    # Example: fail the stage with `false` or a non-zero tool exit.
    true
  }
)
EXIT_CODE=$?
set -e

printf '%s\n' "$OUTPUT" >"$ARTIFACTS_DIR/output.log"

END=$(now_ms)
STATUS="fail"
[ "$EXIT_CODE" = "0" ] && STATUS="pass"
OUTPUT_JSON=$(escape_step_output "$OUTPUT")

node -e "process.stdout.write(JSON.stringify({
  status: '$STATUS',
  stageId: 'example-check',
  kind: 'test',
  agent_id: $AGENT_ID,
  total_ms: $(( END - START )),
  output: $OUTPUT_JSON
}, null, 2) + '\n');"

exit "$EXIT_CODE"
