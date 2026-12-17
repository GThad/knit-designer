# pr-status

Small scripts that report `pnpm check:pre-merge` to the pull request. There's no hosted CI, so
these post the commit statuses the PR shows as checks.

- `pr-template` (`src/check-pr-template.ts`): a task in the `pre-merge` pipeline. Checks that the PR
  description fills every section of `.github/pull_request_template.md`, and posts the
  `pr-template` status as success or failure.
- `report-checks` (`src/report-checks.ts`): runs after the pipeline. Reads the summary pnpm wrote
  for the run and posts one status per check: success, failure, or failure marked skipped when a
  check it depends on failed. It runs outside the pipeline because a task that depends on a failed
  check never runs.

Both need a clean working tree, the branch pushed and its PR open, so the statuses describe a
commit GitHub has. Run them through `pnpm check:pre-merge` from the repository root.
