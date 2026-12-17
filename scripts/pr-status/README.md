# pr-status

Small scripts that the `pre-merge` pipeline runs to report to the pull request. There's no hosted
CI, so these post the commit statuses the PR shows as checks.

- `pr-template` (`src/check-pr-template.ts`): checks that the PR description fills every section
  of `.github/pull_request_template.md`, and posts the `pr-template` status as success or failure.
- `post-pre-merge` (`src/post-pre-merge.ts`): posts the `pre-merge` status as success. The pipeline
  runs it only after every check passed; when one fails it is skipped and nothing is posted.

Both need a clean working tree, the branch pushed and its PR open, so the status describes a
commit GitHub has. Run them through `pnpm check:pre-merge` from the repository root.
