# report-ci-status

Runs the `pre-merge` pipeline for `pnpm check:pre-merge`, then posts a GitHub commit status to the
pull request's head commit for each task the pipeline ran: one per project and check, named
`<project> / <check>` (`root` for the workspace root), such as `pattern-core / lint`.

A status is `success` when the check passed, `failure` when it failed, and `error` when pnpm
skipped it because a check it depends on failed. The command exits non-zero if any check didn't pass.

The statuses can't be posted by pipeline tasks: pnpm skips a task when a task it depends on fails,
so only a step after the pipeline sees every result. It reads them from the report pnpm writes for
each run, under `pnpm cache path` (its `summary.json` holds each task's result), and from
`pnpm pipeline --dry-run --json` which projects have each task's script: pnpm reports a missing
script as skipped too.

It posts nothing, and fails, when the branch has no pull request, the pull request's head isn't
the local `HEAD`, or the working tree has uncommitted changes: the statuses would then describe
something other than the commit being merged.
