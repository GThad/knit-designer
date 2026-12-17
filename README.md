# knit-designer

A local desktop app (Electron + TypeScript) for designing hand-knit garments, built around a
JSON knitting pattern format (currently format version 11).

Design documents and a working prototype are in [docs/](docs/):

- [docs/format-spec.md](docs/format-spec.md): the pattern format
- [docs/requirements.md](docs/requirements.md): what the app does
- [docs/architecture.md](docs/architecture.md): how it is built
- [docs/ideas.md](docs/ideas.md): an unfiltered log of ideas
- [docs/examples/](docs/examples/): example patterns in format v11
- [docs/prototype/](docs/prototype/): the interactive design prototype (reference only)

## Getting started

You need Node (the version in `.nvmrc`, installed with nvm) and pnpm (through corepack, which
Node no longer ships with since version 25):

```sh
nvm install
npm install -g corepack && corepack enable pnpm
pnpm install                                 # also turns on the git hooks
pnpm --filter @knit-designer/desktop start   # run the app
```

On Linux and WSL, Electron needs a few system libraries:
`sudo apt install libnss3 libasound2t64 libxss1`. The e2e tests open a real window, so they need a
display: WSLg provides one; elsewhere, run them under `xvfb-run` (`sudo apt install xvfb`).

## Repository layout

- `pattern-core`: the pattern format and everything derived from it. Pure TypeScript.
- `knit-designer-desktop`: the Electron app (`src/main`, `src/preload`, `src/renderer`, `src/shared`).
- `scripts/pr-template`: the PR description check that `pnpm check:pre-merge` runs.
- `scripts/report-ci-status`: runs the pre-merge checks for `pnpm check:pre-merge` and posts their commit statuses.
- `scripts/clean`: removes what the tools generate, for `pnpm clean`.
- `tsconfig.base.json`: the one shared TypeScript config; each project's tsconfig extends it.
- Each project keeps its tests in its own `test/` folder: `test/unit/`, and `test/e2e/` for the desktop app.

## Commands

| Command                | What it does                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `pnpm check:pre-push`  | Lint, format and assist checks, typecheck, dead-code check (Knip), unit tests, lockfile check, build (the pre-push hook) |
| `pnpm -r run test:e2e` | The e2e tests (run `pnpm -r run build` first)                                                                            |
| `pnpm check:pre-merge` | The pre-push checks, the e2e tests and the PR template check; posts a commit status per check to the PR                  |
| `pnpm format`          | Apply Biome formatting                                                                                                   |
| `pnpm assist`          | Apply Biome assists (import sorting)                                                                                     |
| `pnpm clean`           | Remove everything the tools generate (`node_modules/`, build and test output), keeping local ignored files like `.env`   |

## Contributing

Code style isn't documented: Biome (formatting and linting), TypeScript and Knip enforce it, and
`pnpm check:pre-push` runs them. Change their configuration in a PR that says why; each exception in it
carries a comment explaining itself.

**Workflow.** `main` only changes by merging a pull request. Work on a branch named
`<type>/<short-name>`, where type is `feat`, `fix`, `chore`, `docs`, `refactor` or `test`. PRs are
squash-merged, and every commit is signed. Git hooks in `.githooks/` refuse commits on `main` and
pushes to `main`; `pnpm install` turns them on. Don't bypass them with `--no-verify`.

**Commit messages.** Plain, with no type prefixes. A capitalized, imperative subject of 72
characters or fewer, with no trailing period ("Add pattern parser"). Then a blank line and a body
that explains why, wrapped at 72 characters.

**Pull requests.** One topic per PR, and every PR addresses a GitHub issue: open one first if
there isn't one, and link it from the description's Issue section with a closing keyword
("Closes #12") so merging closes it. The title follows the commit subject rules and the
description follows `.github/pull_request_template.md`. Together they become the squash commit on
`main`.

**Pre-push and pre-merge checks.** There's no hosted CI. The pre-commit hook checks staged files
with Biome, and the pre-push hook runs `pnpm check:pre-push`. Both checks are pnpm pipelines,
defined in `pnpm-workspace.yaml`. Each project runs its own checks on its own files (the root
project checks the files outside the packages). Before merging, run `pnpm check:pre-merge` with a
clean working tree, the branch pushed and its PR open: it adds the e2e tests and checks that the
PR description follows the template. Merge only when it passes.

**Commit statuses.** `pnpm check:pre-merge` posts a GitHub commit status to the PR's head commit
for each check of each project, named `<project> / <check>`, such as `pattern-core / lint` or
`root / pr-template:check`. A status is `success`, `failure`, or `error` when the check was
skipped because a check it depends on failed (`test:e2e` needs `build`). The statuses don't block
merging, but before merging, check on the PR that every status is there and passed on its latest
commit. A missing or failed status means the checks didn't pass on the commit being merged. The
command posts nothing, and fails, when the branch has no PR, the PR's head isn't the local commit,
or the working tree has changes.

**Dependencies.** Versions are pinned exactly, and the lockfile is committed. pnpm refuses
versions published less than a day ago and runs no install scripts; keep it that way. Update
dependencies in their own PR.

**README and AGENTS.md.** AGENTS.md is a concise copy of this README for coding agents. Change both
in the same PR.
