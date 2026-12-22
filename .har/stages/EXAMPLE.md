# example-check: adaptation guide

HAR copied this file into `.har/stages/EXAMPLE.md` when you ran
`har env add-plugin` for this plugin. Plugin authors: rewrite it for your own
check. It is what an agent reads to adapt your stage to a repo.

## What the stage checks

`example-check` passes when every JSON file in the agent's work dir parses with
[jq](https://jqlang.org/). It checks tracked and new files, and skips what
`.gitignore` ignores. A file that does not parse fails the stage and is named
in the result.

Run it in a slot:

```bash
har env launch 1
har env run-stage 1 example-check
```

`har env verify 1` runs it too: the stage is on the `quick` tier.

## Evidence

- stdout: one JSON result (`status`, `files_checked`, `invalid_count`, `invalid`)
- `.har/artifacts/example-check/report.json`: the same result
- `.har/artifacts/example-check/jq.log`: jq's parse errors

## Settings

Set these in `.har/harness.env`. The plugin declares them in its manifest's
`settings`, so `har env launch` accepts them.

| Setting | Default | What it does |
|---|---|---|
| `HARNESS_EXAMPLE_BIN` | `jq` | The jq to run |
| `HARNESS_EXAMPLE_PATHS` | `.` | Folders to check, space-separated |
| `HARNESS_EXAMPLE_MODE` | `fail` | `report` lists the bad files without failing the stage |

## When jq is missing

The stage stops with status `error` and says how to install jq (`brew install jq`,
`apt-get install jq`), or set `HARNESS_EXAMPLE_BIN` to its path.

## CI (optional)

`har env add-plugin <spec> --with-ci` also copies `.github/workflows/example.yml`,
which runs the same check in GitHub Actions. It is the team's own CI, not a stage.
