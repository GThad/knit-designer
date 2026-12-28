# Workflow Conventions

- Each workflow starts with a header comment saying what it does, when it runs and why. An action
  says the same in its `description`.
- Workflow, job and step `name`s are in Title Case (`Code Checks`, `Check the Description`).
- Pin every action from outside this repository to a full commit SHA, with its version as a
  comment: `actions/checkout@<sha> # v7.0.1`.
- Set `permissions: contents: read` at the top of a workflow, and grant more only to the job that
  needs it.
- Check out with `persist-credentials: false`.
- Give every job a `timeout-minutes`, and run it on a fixed runner image (`ubuntu-24.04`), not
  `ubuntu-latest`.
- Set up Node, pnpm and the dependencies with `./.github/actions/setup`.
- A check step runs the project's pnpm script, so it's the same command locally and in CI.
- A workflow that runs on `pull_request_target` or `workflow_run` never checks out or runs the pull
  request's code.
