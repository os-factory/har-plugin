# Example plugin — adaptation guide

This file is copied into target repos as `.har/stages/EXAMPLE.md` when someone
runs `har env add-plugin` against this package. Rewrite it for your plugin.

## What this stage does

`example-check` is a placeholder. Replace `.har/stages/example-check.sh` with a
real check (framework CLI, scanner, domain script). Keep the HAR stage contract:

- **stdout** — one JSON result object
- **stderr** — progress logs
- **exit code** — `0` pass, non-zero fail
- **artifacts** — under `.har/artifacts/example-check/` in the **main** checkout

## Env and ports

The stage sources `.env.agent.<id>` and `agent-slot.sh`. Prefer variables from the
slot env (`BASE_URL`, API ports, toolchain paths) over hardcoding.

## Tuning

Document env vars, config files, and allowlists your users will need after install.

## Related

- Authoring guide (this package): [docs/AUTHORING.md](https://github.com/os-factory/har-plugin/blob/main/docs/AUTHORING.md)
- HAR plugins guide: https://harproject.dev/docs/guides/plugins/
