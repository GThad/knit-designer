# pr-template-check

Checks that a pull request description fills every section of `.github/pull_request_template.md`,
with text beyond the template's placeholder comments.

The `PR Checks` workflow's `PR Template Check` job runs it on every pull request, as
`pnpm pr-template:check --event "$GITHUB_EVENT_PATH"`: it reads the description from the
`pull_request` event's payload, so it needs no token. Run locally from the repository root, `pnpm pr-template:check` reads the current branch's
pull request with `gh`, so the branch needs an open PR.
