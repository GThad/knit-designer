# pr-template

Checks that the current branch's pull request description fills every section of
`.github/pull_request_template.md`, with text beyond the template's placeholder comments. It reads
the description with `gh`, so the branch needs an open PR.

`pnpm check:pre-merge` runs it as the `pr-template:check` task; run it alone with
`pnpm pr-template:check` from the repository root.
