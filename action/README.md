# Vibe Sentinel GitHub Action

Runs the `vibe-sentinel` scanner on your repository, uploads the results to GitHub code scanning as SARIF, writes a job summary, optionally comments on pull requests, and fails the job when findings reach a severity threshold.

This is a composite action: it installs Node 22 and runs a pinned `npx -y @vibe-sentinel/cli@<version>`. Nothing is bundled or committed.

## Usage

```yaml
name: Vibe Sentinel
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read
  security-events: write   # upload SARIF
  pull-requests: write     # only if pr-comment is true

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: hassanprodeveloper/vibe-sentinel/action@v0
        with:
          version: "0.1.0"      # pin the CLI version
          fail-on: high
          baseline: vibe-sentinel-baseline.json
          pr-comment: "true"
```

Replace `hassanprodeveloper/vibe-sentinel` with the repository that hosts this action once it is published.

## Inputs

| Input | Default | Description |
|---|---|---|
| `path` | `.` | Directory to scan. |
| `fail-on` | `high` | Lowest severity that fails the job: `critical`, `high`, `medium`, `low` or `none`. |
| `baseline` | none | Baseline file from `vibe-sentinel scan --write-baseline`. Findings in it do not fail the job and are not uploaded. |
| `config` | none | Config file. Defaults to `vibe-sentinel.config.json` in the scanned directory. |
| `version` | pinned in `action.yml` | Version of `@vibe-sentinel/cli` to run. Pin it. |
| `upload-sarif` | `true` | Upload SARIF to code scanning. |
| `pr-comment` | `false` | Post or update a summary comment on pull requests. |
| `category` | `vibe-sentinel` | Code scanning category. Use distinct values if you run the action more than once. |
| `github-token` | `github.token` | Token used for the PR comment. |

Output: `sarif-file`, the path of the generated SARIF file.

## Notes

- SARIF upload and pull request comments need the permissions shown above. Pull requests from forks get a read-only token, so the upload and the comment will fail there; use `upload-sarif: "false"` for those runs and rely on the job summary.
- Whether code scanning is available for a private repository depends on your GitHub plan. The job summary works everywhere.
- GitHub shows at most 5,000 results per SARIF run.
- The scan step never fails on findings; the final step applies `fail-on`, so results are uploaded before the job is marked failed. A tool error (unreadable path, unparsable SQL statement, invalid config) fails the job with exit code 2.
