# CLAUDE.md

Read **[AGENTS.md](./AGENTS.md)** before changing this package. That file is the
canonical guide for coding agents: what a HAR plugin is, when to ship one vs a
custom stage, examples (Semgrep, Gitleaks, Playwright, …), and the authoring
checklist.

Detailed rename / manifest / publish steps: [docs/AUTHORING.md](./docs/AUTHORING.md).

## Quick reminders

- A **plugin** is an install-time file bundle (`template.manifest.json` + files).
- A **stage** is what runs on verify — agents only use the stage registry (no new MCP tools).
- Good plugins are **reusable gates** (SAST, secrets, e2e, vulns) with shared config/CI.
- One-off repo checks → custom stage, not a plugin.
- Validate with `npm run check-manifest`, then `har env add-plugin .` on a fixture harness.
