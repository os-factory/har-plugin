# Authoring a HAR plugin

This package is a **boilerplate**. Fork or clone it, rename the example stage, implement
your check, then distribute so others can run:

```bash
har env add-plugin @your-scope/your-plugin
# or
har env add-plugin github:your-org/your-plugin
# or
har env add-plugin ./path/to/your-plugin
```

HAR copies your files into the target repo and registers stage(s) in `.har/stages.json`.
Agents never call your tool by name — they only run **stages**.

## Mental model

| Concept | Role |
|---|---|
| **Plugin** | Install-time bundle (`template.manifest.json` + files) |
| **Stage** | Runtime check registered in `.har/stages.json` |
| **Profile** | How the environment was scaffolded (`default` / `cli` / `ios`) — independent of your plugin |

Official guide: [Plugins](https://harproject.dev/docs/guides/plugins/#publish-your-own-plugin).  
When to ship a plugin vs a custom stage (with Semgrep / Playwright examples): [AGENTS.md](../AGENTS.md).

## Checklist

### 1. Rename the example

Search/replace across the package:

| Placeholder | Replace with |
|---|---|
| `example` (manifest `id`) | short slug: `cypress`, `maestro`, `load-test` |
| `example-check` (stage id) | what it does, not the brand: `browser-e2e`, `mobile-flows` |
| `EXAMPLE.md` | `YOURTOOL.md` (and update `docsPath` + `files`) |
| `@osfactory/har-plugin` | your npm package name |

Update `package.json` `name`, `repository`, and `files` if you add paths.

### 2. Implement the stage script

Edit `.har/stages/<stage-id>.sh`:

- Keep `set -euo pipefail`, `validate_agent_id`, sourcing `harness.env` + `agent-slot.sh`
- Time with `$(now_ms)` — never GNU-only `date +%s%3N`
- Avoid `mapfile` / `readarray` (macOS bash 3.2)
- Write artifacts under `.har/artifacts/<stage-id>/` in the **main** checkout (resolve artifact dir before treating worktree as `REPO_ROOT`)
- Emit one JSON object on **stdout**; progress on **stderr**
- Propagate the real tool exit code

Reference implementations in the HAR repo: Playwright (npm merge), Gitleaks (external binary), RocketSim (iOS flows).

### 3. Fill `template.manifest.json`

Required fields:

- `id` — plugin slug (must match what you want users to type for bundled installs; for npm/git, HAR reads this from the manifest)
- `stages` — one or more stage objects (`id`, `kind`, `script` or `command`, …)
- `verificationStages` — stage ids to append for `har env verify --full`
- `files` — `{ src, dest, executable? }` copies into the target repo
- `optionalFiles` — e.g. CI workflow with `"skipFlag": "skipCi"`
- `nextSteps` — printed after install
- `docsPath` — must be listed in `files` and live under `.har/`

Optional:

- `merge`: `{ "package.json": "package.fragment.json" }` for npm scripts / `devDependencies`

Prefer `stages: [...]` over legacy `stage` + `stageId`.

### 4. Validate locally

```bash
npm run check-manifest

# In a scratch git repo with a harness:
har env init --profile cli --yes
har env add-plugin /absolute/path/to/this/package --skip-ci
./.har/launch.sh 1
./.har/stages/<stage-id>.sh 1
```

The stage must **pass** (or fail for the right reason) and leave artifacts when relevant.

### 5. Distribute

| Channel | Command for consumers |
|---|---|
| npm | `npm publish` → `har env add-plugin @scope/name` |
| GitHub | push → `har env add-plugin github:org/repo` (pin a tag/commit in docs) |
| Path | `har env add-plugin ./vendored/plugin` |
| Upstream HAR | PR into [os-factory/har](https://github.com/os-factory/har) `src/templates/plugins/<id>/` so it ships in `har env add-plugin --list` |

For TypeScript sources published via git, use a `prepare` script that builds self-contained artifacts (HAR consumers do not run your monorepo tooling). Prefer publishing built files to npm.

### 6. Document for adopters

Rewrite `.har/stages/YOURTOOL.md` (copied into their repo) and keep this package README focused on install + requirements. Link adaptation notes, env vars, and CI/compliance if any.

## Multi-stage plugins

One package may register several stages:

```json
"stages": [
  { "id": "check-a", "kind": "test", "script": "stages/check-a.sh", "requiresAgentId": true },
  { "id": "check-b", "kind": "test", "script": "stages/check-b.sh", "requiresAgentId": true }
],
"verificationStages": ["check-a", "check-b"]
```

List every script in `files` with `"executable": true` where needed.

## Security notes

- Plugin install **copies files** into the consumer repo; stage scripts run in their shell during verify — treat third-party plugins like any CI script you add.
- Prefer pinning npm versions and git commits in your install docs.
- Do not add stack-specific MCP tools; stay on the stage registry.

## Need help?

- HAR docs: https://harproject.dev/docs/guides/plugins/
- Marketplace: https://harproject.dev/plugins/
- Issues: https://github.com/os-factory/har-plugin/issues
- HAR core: https://github.com/os-factory/har
