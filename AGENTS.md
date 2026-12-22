# Agent guide — authoring a HAR plugin

This repository is the **template** for HAR verification plugins. Coding agents
working here should turn the example into a real, installable plugin — or help a
human do the same.

Canonical install / publish steps: [docs/AUTHORING.md](./docs/AUTHORING.md).  
Product docs: https://harproject.dev/docs/guides/plugins/

---

## Mental model (read this first)

| Concept | What it is | What it is not |
|---|---|---|
| **Plugin** | An install-time **file bundle** (`template.manifest.json` + scripts/config/CI) applied with `har env add-plugin` | A runtime process, Cordis-style in-process extension, or new MCP tool |
| **Stage** | What actually **runs** on `har env verify` / MCP `har_run_stage` | The plugin package name |
| **Custom stage** | A one-off check you hand-add to a single repo’s `.har/stages.json` | Something you need to publish |

**Rule:** agents only talk to the **stage registry**. Plugins never add stack-specific
MCP tools like `run_playwright` or `run_semgrep`. Your job is to ship scaffolding
that registers generic stage kinds (`test`, `verify`, …).

```text
har env add-plugin <spec>   →  copies files + registers stages
har env verify --full       →  runs those stages (agents stay on this API)
```

---

## What makes a good plugin?

Ship a plugin when the check is **reusable across many repos** and you want a
one-command install that also drops docs, config, and optional CI.

### Good fit

- **Same failure meaning everywhere** — secrets found, SAST findings, e2e red, vuln in deps
- **Clear tool / contract** — a CLI, scanner, or framework with stable exit codes and reports
- **Needs scaffolding** — config file, allowlists, npm deps, GitHub Action, adaptation guide
- **Belongs on `--full`** — agents should not call the work “done” until this gate passes
- **Artifacts matter** — JSON/HTML/sarif under `.har/artifacts/<stage-id>/` for humans and Mission Control

### Poor fit (prefer a custom stage instead)

- Logic that only makes sense in **one** product repo
- A thin wrapper with no shared config or CI story
- Something that needs a **new MCP tool** or changes HAR core orchestration
- Interactive / non-deterministic checks that cannot be run headlessly in CI and slots

When unsure: start as a **custom stage** in one harness. Promote to a plugin once a
second team wants the same install experience.

---

## Examples of good plugins

These are the kinds of checks that already ship (or should) as HAR plugins.
Use them as design references — look at manifests and stage scripts under
[os-factory/har `src/templates/plugins/`](https://github.com/os-factory/har/tree/main/src/templates/plugins).

### Security & compliance

| Plugin idea | Stage id (typical) | Why it fits |
|---|---|---|
| **[Semgrep](https://semgrep.dev/)** | `sast` | Reusable SAST; rulesets + noise tuning; CI can publish to Semgrep AppSec / compliance |
| **[Gitleaks](https://github.com/gitleaks/gitleaks)** | `secrets-scan` | Secrets in agent worktrees (including uncommitted) must fail the gate; allowlists + CI action |
| **[Trivy](https://trivy.dev/)** | vuln / fs scan | Dependency and image CVEs; report artifacts for auditors |
| Policy / license scanners | `license-check`, `policy-gate` | Org-wide rules with shared config |

Semgrep is a textbook plugin: external CLI, env for config (`HARNESS_SEMGREP_CONFIG`),
adaptation doc (`.har/stages/SEMGREP.md`), optional CI workflow, stage on
`verificationStages` so `har env verify --full` always runs it.

### Quality & product proof

| Plugin idea | Stage id (typical) | Why it fits |
|---|---|---|
| **[Playwright](https://playwright.dev/)** | `browser-e2e` | Browser proof against the live slot URL; npm merge + screenshots |
| **RocketSim** / mobile flows | `mobile-flows` | iOS Simulator flows when the harness has that capability |
| Cypress, Maestro, Detox | `browser-e2e` / `mobile-flows` | Same pattern as Playwright — different runner |
| Visual / a11y suites | `a11y`, `visual-regression` | Shared tooling + stable artifact layout |

### Repo hygiene & supply chain

| Plugin idea | Why it fits |
|---|---|
| Lockfile / SBOM generators | Repeatable evidence for every agent session |
| Typecheck / lint packs for a **language ecosystem** (not one app) | Useful when many repos share the same toolchain |
| Contract / OpenAPI diff checks | Same gate across services |

Name **stages by what they prove** (`sast`, `secrets-scan`, `browser-e2e`), not only by
vendor brand. The plugin `id` can be the brand (`semgrep`); the stage id should stay
stable if you ever swap tools.

---

## How to create a plugin (agent checklist)

Work **in this package root** (or a repository made from the GitHub template).

1. **Read** [docs/AUTHORING.md](./docs/AUTHORING.md), then the example:
   `.har/stages/example-check.sh`, `template.manifest.json` and `samples/`.
2. **Rename** placeholders (`example` to your plugin id, `example-check` to the stage id,
   `HARNESS_EXAMPLE_*` to `HARNESS_<ID>_*`, `@osfactory/har-plugin` to your npm name).
   Update `package.json` and the README.
3. **Implement** the stage script against HAR's stage environment:
   - `WORK_DIR`, `ENV_FILE`, `AGENT_ID` and `HAR_HARNESS_DIR` come from the runner, with
     `harness.env` and the slot env already sourced. Never source `.har/agent-slot.sh`
     or call `.har/*.sh` entry points: HAR 1.0 retired them.
   - Portable bash: no `mapfile`, `readarray`, `declare -A` or GNU-only `date +%s%3N`.
   - Artifacts under `.har/artifacts/<stage-id>/`.
   - **stdout** = one JSON result; **stderr** = progress; exit code = the real status.
   - A missing tool is status `error` with how to install it.
4. **Fill** `template.manifest.json`: `stages` (each with a `tier`), `verificationStages`,
   `files`, `docsPath`, `nextSteps`, and `settings` for every `HARNESS_*` key the plugin
   reads. Optional: CI via `optionalFiles` + `skipFlag: skipCi`, `sessionNotes`,
   `merge.package.json`.
5. **Write samples** in `samples/`: a fixture repo and cases, at least one `pass`, one
   `fail` and one `tool-missing`, each asserting the reason with `expect.match`.
6. **Validate:** `npm run check-manifest`, then HAR's plugin-ready pipeline:

   ```bash
   git clone https://github.com/os-factory/har && cd har && npm ci && npm run build
   scripts/plugin-ready.sh --path /absolute/path/to/this/package
   ```

   Then break the stage on purpose and check that plugin-ready fails.
7. **Document** for adopters in `.har/stages/<TOOL>.md` (copied into their repo).
8. **Distribute:** npm, `github:org/repo`, a path, or a PR into upstream HAR so it
   appears in `har env add-plugin --list`.

Do **not** change HAR core for a normal plugin. Do **not** invent MCP tools. A plugin
only produces evidence: its stage, `nextSteps` and `sessionNotes` never commit, push,
comment on a PR or ticket, call a model API, or ask the agent to.

---

## Definition of done

- [ ] `npm run check-manifest` passes
- [ ] HAR's plugin-ready pipeline passes on the plugin (`.github/workflows/plugin-ready.yml` is green)
- [ ] The stage fails when you break it on purpose
- [ ] Every `HARNESS_*` key the plugin reads is in `settings`
- [ ] README states the install command, requirements (binaries, tokens) and `--with-ci`
- [ ] No stack-specific agent tool API: only stages

## Related

- [README.md](./README.md) — package overview
- [docs/AUTHORING.md](./docs/AUTHORING.md) — detailed rename / manifest / publish
- [HAR plugins guide](https://harproject.dev/docs/guides/plugins/)
- [Custom stages](https://harproject.dev/docs/guides/stages/) — when a plugin is overkill
