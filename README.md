# @osfactory/har-plugin

Template for **HAR verification plugins**: installable bundles that add stages
coding agents must pass before they call a change done.

Use this repository as a [GitHub template](https://github.com/os-factory/har-plugin/generate),
publish it to npm, or install it straight from git. Plugins add **stages** to a
repo's `.har/stages.json`; agents run them through `har env verify` and never
learn a new tool.

```bash
# Try the example in any repo with a harness (har onboard or har env init)
har env add-plugin github:os-factory/har-plugin
har env launch 1
har env run-stage 1 example-check
```

**For coding agents:** [AGENTS.md](./AGENTS.md) (what fits a plugin, how to build one) · [CLAUDE.md](./CLAUDE.md)
**Authoring guide:** [docs/AUTHORING.md](./docs/AUTHORING.md)
**HAR docs:** [Plugins](https://harproject.dev/docs/guides/plugins/#publish-your-own-plugin)

Needs a HAR release with manifest `settings`
([os-factory/har#780](https://github.com/os-factory/har/issues/780)). Older HAR installs the
plugin but rejects its `HARNESS_EXAMPLE_*` keys in `harness.env`.

---

## What is a HAR plugin?

| | |
|---|---|
| **Plugin** | Files plus `template.manifest.json`, applied once with `har env add-plugin` |
| **Stage** | What runs on `har env verify` and MCP `har_run_stage` |

A plugin only produces evidence: its stage checks the change and writes what it
found under `.har/artifacts/<stage>/`. It never commits, pushes, comments on a
PR or ticket, or calls a model API. See
[Writing a plugin](https://harproject.dev/docs/guides/plugins/#writing-a-plugin).

## The example

`example-check` passes when every JSON file in the agent's work dir parses with
`jq`. It is small on purpose, but complete: settings, a report, a clear error when
the tool is missing, samples, and CI that runs HAR's own plugin gate on it.

## Make your own

1. **Use this template** (GitHub, *Use this template*) or clone the repo.
   In a repo that already has a harness, `har plugin create <id>` scaffolds the same
   format in `.har/plugins/<id>/`; move it here when you want to publish it.
2. **Rename** the example: see the table in [docs/AUTHORING.md](./docs/AUTHORING.md).
3. **Implement** `.har/stages/<your-stage>.sh` and keep the stage contract.
4. **Declare** every `HARNESS_*` key it reads in the manifest's `settings`.
5. **Write samples** in `samples/`: at least one case that passes, one that fails
   and one where the tool is missing.
6. **Check it:** `npm run check-manifest`, then HAR's plugin-ready pipeline
   (CI runs it on every push; see [Validate](./docs/AUTHORING.md#5-validate)).
7. **Publish** to npm or push to GitHub, and document the install:

   ```bash
   har env add-plugin @your-org/your-plugin
   har env add-plugin github:your-org/your-plugin
   ```

## Package layout

```text
har-plugin/
├── template.manifest.json     # required: what add-plugin applies
├── .har/stages/
│   ├── example-check.sh       # stage script (executable)
│   └── EXAMPLE.md             # copied into the repo as docsPath
├── .github/workflows/
│   ├── example.yml            # optional CI copied with --with-ci
│   └── plugin-ready.yml       # this repo's CI: HAR's plugin gate on the plugin
├── samples/                   # plugin-ready cases and the repo they run in
│   ├── sample.json
│   └── fixture/
├── scripts/check-manifest.mjs # quick manifest checks (npm run check-manifest)
├── docs/AUTHORING.md          # how to customize, validate and publish
├── AGENTS.md / CLAUDE.md      # guide for coding agents
└── package.json               # npm identity; samples/ is not published
```

## Install channels

| Spec | Example |
|---|---|
| Bundled with HAR | `har env add-plugin playwright` (after an upstream PR) |
| npm | `har env add-plugin @osfactory/har-plugin` |
| Git | `har env add-plugin github:os-factory/har-plugin` |
| Local path | `har env add-plugin ./har-plugin` |

The package root must contain `template.manifest.json`. Add `--with-ci` to also
copy the optional CI workflow, and `--force` to reinstall over an older version.

## Related

- [os-factory/har](https://github.com/os-factory/har): the HAR CLI and MCP server
- [Plugins guide](https://harproject.dev/docs/guides/plugins/)
- [Stages guide](https://harproject.dev/docs/guides/stages/): a one-repo check needs no plugin

## License

MIT
