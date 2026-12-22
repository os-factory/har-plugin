# CLAUDE.md

Read **[AGENTS.md](./AGENTS.md)** before changing this package. That file is the
canonical guide for coding agents: what a HAR plugin is, when to ship one vs a
custom stage, examples (Semgrep, Gitleaks, Playwright, …), and the authoring
checklist.

Detailed rename / manifest / publish steps: [docs/AUTHORING.md](./docs/AUTHORING.md).

## Quick reminders

- A **plugin** is an install-time file bundle (`template.manifest.json` + files).
- A **stage** is what runs on verify. Agents only use the stage registry (no new MCP tools).
- A plugin only produces evidence: no commits, pushes, PR or ticket comments, model calls.
- Stage scripts read `WORK_DIR`, `ENV_FILE`, `AGENT_ID` and `HAR_HARNESS_DIR` from the runner;
  `.har/agent-slot.sh` is gone since HAR 1.0.
- Declare every `HARNESS_*` key the plugin reads in the manifest's `settings`.
- Good plugins are **reusable gates** (SAST, secrets, e2e, vulns) with shared config/CI.
- One-off repo checks: a custom stage, not a plugin.
- Validate with `npm run check-manifest`, then HAR's plugin-ready pipeline on this folder
  (`scripts/plugin-ready.sh --path <this package>` in a HAR checkout; CI runs it).
