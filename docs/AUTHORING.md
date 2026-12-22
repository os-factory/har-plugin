# Authoring a HAR plugin

This package is a **template**. Make a repository from it, rename the example
stage, implement your check, then distribute it so others can run:

```bash
har env add-plugin @your-scope/your-plugin
har env add-plugin github:your-org/your-plugin
har env add-plugin ./path/to/your-plugin
```

HAR copies your files into the target repo and registers your stages in
`.har/stages.json`. Agents never call your tool by name: they run **stages**.

## Mental model

| Concept | Role |
|---|---|
| **Plugin** | Install-time bundle (`template.manifest.json` + files) |
| **Stage** | Check registered in `.har/stages.json`, run by `har env verify` |
| **Setting** | A `HARNESS_*` key in `.har/harness.env` that tunes your stage, declared in the manifest |

Official guide: [Plugins](https://harproject.dev/docs/guides/plugins/#publish-your-own-plugin).
When to ship a plugin rather than a custom stage: [AGENTS.md](../AGENTS.md).

## Checklist

### 1. Rename the example

| Placeholder | Replace with |
|---|---|
| `example` (manifest `id`) | short slug: `cypress`, `maestro`, `load-test` |
| `example-check` (stage id) | what it proves, not the brand: `browser-e2e`, `mobile-flows` |
| `HARNESS_EXAMPLE_*` | `HARNESS_<ID>_*`, in the script, the manifest's `settings` and the docs |
| `EXAMPLE.md` | `YOURTOOL.md` (update `docsPath` and `files`) |
| `@osfactory/har-plugin` | your npm package name |

Update `package.json` (`name`, `repository`, `files` if you add paths).

### 2. Implement the stage script

Edit `.har/stages/<stage-id>.sh`. HAR's runner calls it with the slot id as `$1`
and exports:

| Variable | What it is |
|---|---|
| `WORK_DIR` | the agent's checkout for the slot: run your check here |
| `ENV_FILE` | the slot's env file (ports, URLs), already sourced |
| `AGENT_ID` | the slot id |
| `HAR_HARNESS_DIR` | the repo's `.har/` folder: write artifacts under it |

`.har/harness.env` is sourced too, so your settings are plain environment
variables. HAR 1.0 retired `.har/agent-slot.sh` and the `.har/*.sh` entry points:
do not source them.

The contract:

- **stdout**: one JSON object (`status`, `stageId`, `kind`, `agent_id`, plus your fields)
- **stderr**: progress for humans
- **exit code**: `0` pass, non-zero fail or error
- **artifacts**: under `.har/artifacts/<stage-id>/`
- portable bash: no `mapfile` / `readarray`, `declare -A` or `${x,,}` (macOS ships
  bash 3.2), no GNU-only `date +%s%3N` (use `node -e 'Date.now()'`, as the example does)
- when the tool is missing, stop with status `error` and say how to install it

**A stage only produces evidence.** It may read the repo, the work dir, git and
the slot env, run local tools and the app in the slot, and read a tracker to get
its inputs. It never commits, pushes or merges, never opens or comments on a PR,
issue or ticket, never calls a language model API itself, and sends data nowhere
but HAR's evidence. If your tool talks to its vendor, say so in the stage docs and
offer a setting that avoids it. Full rules:
[Writing a plugin](https://harproject.dev/docs/guides/plugins/#writing-a-plugin).

### 3. Fill `template.manifest.json`

Required:

- `id`: the plugin slug
- `stages`: one or more stages (`id`, `kind`, `script`, `requiresAgentId`, `artifacts`)
  with a `tier`: `quick` runs on every `har env verify`, `full` only on `--full`
- `verificationStages`: the stage ids that join verify
- `files`: `{ src, dest, executable? }` copied into the target repo
- `nextSteps`: printed once after install (install the tool, the first run, where the report is)
- `docsPath`: the adaptation guide, listed in `files` and under `.har/`

Optional:

- `settings`: every `HARNESS_*` key your files read. A string, or
  `{ "key": "HARNESS_X_MODE", "values": ["a", "b"] }` for a key with fixed values
  (anything else is rejected). `har env launch` refuses an undeclared `HARNESS_*`
  key in `harness.env`, so a setting you forget to declare cannot be used.
- `optionalFiles`: for example a CI workflow with `"skipFlag": "skipCi"`, copied only
  with `--with-ci`
- `sessionNotes`: short instructions shown to the agent at every `har env launch`,
  only for what the stage needs to produce its evidence
- `merge`: `{ "package.json": "package.fragment.json" }` for npm scripts and `devDependencies`

`nextSteps`, `sessionNotes` and stage output may ask the agent only for what the
stage needs. Never ask it to open or paste into a PR, push, commit, complete or
tear down: those rules belong in each team's `AGENTS.md`.

### 4. Write samples

`samples/` holds the cases HAR's plugin-ready pipeline runs. It uses the format of
HAR's bundled plugins (`tests/fixtures/plugin-samples/<id>/` in the HAR repo):

```text
samples/
  fixture/      the starting repo (committed, then harnessed)
  sample.json   profile and cases
```

```json
{ "kind": "fail", "name": "a new file that does not parse fails and is named",
  "setup": "printf '{' > config/broken.json",
  "env": { "HARNESS_EXAMPLE_MODE": "fail" },
  "expect": { "exit": 1, "status": "fail", "match": ["config/broken\\.json"] } }
```

- `kind`: `pass`, `fail` or `tool-missing`. You need at least one of each.
- `setup` / `cleanup`: shell run in the slot's work dir, which is reset after each case.
- `run: "direct"`: run the script with a bare `PATH`, for tool-missing cases.
- `expect.match`: regexes over stdout and stderr. Assert the reason, not only the exit code.

The full reference is in HAR's
[plugin-ready README](https://github.com/os-factory/har/blob/main/.har/lines/plugin-ready/README.md#samples).

### 5. Validate

Quick checks, no HAR needed:

```bash
npm run check-manifest
```

The full gate is HAR's plugin-ready pipeline, the one every bundled plugin passes. It
installs your plugin into throwaway repos built from `samples/fixture/`, runs every
case in a real slot, and checks that `har env verify` passes and fails with it:

```bash
git clone https://github.com/os-factory/har && cd har && npm ci && npm run build
scripts/plugin-ready.sh --path /absolute/path/to/your-plugin
```

`.github/workflows/plugin-ready.yml` runs the same on every push. Add your tool's
install step there.

Before you publish, break the stage on purpose (report `pass` where it should fail)
and check that plugin-ready fails, then run the plugin once on a real project.

### 6. Distribute

| Channel | Command for consumers |
|---|---|
| npm | `npm publish`, then `har env add-plugin @scope/name` |
| GitHub | push, then `har env add-plugin github:org/repo` (pin a tag or commit in your docs) |
| Path | `har env add-plugin ./vendored/plugin` |
| Upstream HAR | a PR into [os-factory/har](https://github.com/os-factory/har), so it ships in `har env add-plugin --list` |

For a path, npm or git install, HAR copies your `settings` into the repo's
`.har/plugins.json` at install time. When a new version adds settings, users
reinstall with `har env add-plugin <spec> --force`.

To ship it with HAR, the plugin only adds its own files there: the bundle in
`src/templates/plugins/<id>/`, your `samples/` in `tests/fixtures/plugin-samples/<id>/`,
and a docs page in `docs/src/content/docs/docs/guides/plugins/<id>.md`. See
"Adding a bundled plugin" in the plugins guide.

For TypeScript sources published via git, use a `prepare` script that builds
self-contained files: HAR does not run your build tooling. Prefer publishing built
files to npm.

### 7. Document for adopters

Rewrite `.har/stages/YOURTOOL.md` (copied into their repo): what the stage checks,
where its evidence lands, every setting, what to do when the tool is missing. Keep
the package README about install and requirements (binaries, tokens, `--with-ci`).

## Multi-stage plugins

One package may register several stages:

```json
"stages": [
  { "id": "check-a", "kind": "test", "script": "stages/check-a.sh", "requiresAgentId": true, "tier": "quick" },
  { "id": "check-b", "kind": "test", "script": "stages/check-b.sh", "requiresAgentId": true, "tier": "full" }
],
"verificationStages": ["check-a", "check-b"]
```

List every script in `files` with `"executable": true`. A sample case picks its
stage with `"stage": "check-b"`.

## Security notes

- Installing a plugin **copies files** into the consumer repo, and its stage scripts
  run in their shell during verify: treat third-party plugins like any CI script.
- Pin npm versions and git commits in your install docs.
- Do not add stack-specific MCP tools: stay on the stage registry.

## Need help?

- HAR docs: https://harproject.dev/docs/guides/plugins/
- Issues: https://github.com/os-factory/har-plugin/issues
- HAR: https://github.com/os-factory/har
