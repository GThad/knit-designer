# knit-designer

A local desktop app (Electron + TypeScript) for designing hand-knit garments, built around a
JSON knitting pattern format (currently format version 1).

Its public-facing documentation is a [Starlight](https://starlight.astro.build/) website in
[docs/](docs/), with a user guide and a developer guide (concepts and APIs). It isn't deployed yet;
run it locally (see below). Documentation about the codebase itself stays next to the code, in
README files.

## Getting started

You need Node (the version in `.nvmrc`, installed with nvm) and pnpm (through corepack, which
Node no longer ships with since version 25):

```sh
nvm install
npm install -g corepack && corepack enable pnpm
pnpm install                                 # also turns on the git hook
pnpm --filter @knit-designer/desktop start   # run the app
pnpm --filter @knit-designer/docs dev        # serve the docs site at http://localhost:4321
```

On Linux and WSL, Electron needs a few system libraries:
`sudo apt install libnss3 libasound2t64 libxss1`. The e2e tests open a real window, so they need a
display: WSLg provides one; elsewhere, run them under `xvfb-run` (`sudo apt install xvfb`).

## Repository layout

- `pattern-core`: the pattern format and everything derived from it. Pure TypeScript.
- `knit-designer-desktop`: the Electron app (`src/main`, `src/preload`, `src/renderer`, `src/shared`).
- `docs`: the documentation website (Starlight): `src/content/docs/user/` and
  `src/content/docs/developer/` hold the pages of its two sections.
- `scripts/pr-template-check`: the PR description check that `pnpm pr-template:check` and CI run.
- `scripts/determine-risk`: a PR's owned files, hard and soft flags and facts, for `Determine Automerge Status`.

- `scripts/clean`: removes what the tools generate, for `pnpm clean`.
- `.github/workflows/`: the CI workflows, and `.github/actions/setup` the setup steps they share.
- `tsconfig.base.json`: the one shared TypeScript config; each project's tsconfig extends it.
- Each project keeps its tests in its own `test/` folder: `test/unit/`, and `test/e2e/` for the desktop app.
  Unit tests are organized by area, as the project's `src/` is. pattern-core's test data is in
  `pattern-core/test/unit/data/`: its example files (pattern files, in `example-files/`) and
  patterns as domain objects.

## Commands

| Command                  | What it does                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`             | Every check on every project: lint, format and assist checks, typecheck, dead-code check (Knip), unit tests, build     |
| `pnpm test:e2e`          | The e2e tests (run `pnpm build` first)                                                                                 |
| `pnpm test:smoke`        | The smoke tests: the e2e tests tagged `@smoke` (run `pnpm build` first)                                                |
| `pnpm pr-template:check` | Check that the branch's PR description follows the PR template                                                         |
| `pnpm format`            | Apply Biome formatting                                                                                                 |
| `pnpm assist`            | Apply Biome assists (import sorting)                                                                                   |
| `pnpm clean`             | Remove everything the tools generate (`node_modules/`, build and test output), keeping local ignored files like `.env` |

Each project (`pattern-core`, `knit-designer-desktop`, `docs`, each of `scripts/*`, and the root)
has its own `lint`, `format:check`, `assist:check`, `typecheck` and `knip` scripts, plus `test` and
`build` where it has them. They cover only that project's files; the root's cover the config files
at the repository root. Run one with `pnpm --filter <project> run <script>`, or at the root for the
root's. `pnpm format` and `pnpm assist` fix the whole workspace.

## Contributing

Code style isn't documented: Biome (formatting and linting), TypeScript and Knip enforce it, and
`pnpm check` and CI run them. Change their configuration in a PR that says why; each exception in it
carries a comment explaining itself.

**Workflow.** `main` only changes by merging a pull request. Work on a branch named
`<type>/<short-name>`, where type is `feat`, `fix`, `chore`, `docs`, `refactor` or `test`. PRs are
squash-merged, and every commit is signed. A ruleset on GitHub enforces this on `main`: it requires
a pull request, signed commits and a linear history, allows only squash merges, and blocks force
pushes and deleting the branch.

**Commit messages.** Plain, with no type prefixes. A capitalized, imperative subject of 72
characters or fewer, with no trailing period ("Add pattern parser"). Then a blank line and a body
that explains why, wrapped at 72 characters.

**Issues.** New issues start from `.github/ISSUE_TEMPLATE/issue.md`: a Summary, a Proposal, Open
questions and what is Out of scope. Delete the sections that don't apply. (`gh issue
create` doesn't apply the template on its own.)

**Pull requests.** One topic per PR, and every PR addresses a GitHub issue: open one first if
there isn't one, and link it from the description's Issue section. An issue can take several
PRs: the PR that finishes it uses a closing keyword ("Closes #12") so merging closes it, and the
ones before it say "Part of #12". The title follows the commit subject rules and the
description follows `.github/pull_request_template.md`. Together they become the squash commit on
`main`.

**Checks.** GitHub Actions runs the checks on every pull request and every push to `main`, on
GitHub-hosted Linux runners. The `Code Checks` workflow (`.github/workflows/code-checks.yml`), which
can also be run by hand on any branch from the Actions tab, has one job per part of the workspace:
`Repository Root` (the config files at the repository root), `Pattern Core`, `Knit Designer Desktop`,
`Docs` and `Scripts`. Each check is a step that runs that part's pnpm script, and a job's checks run in
parallel, so a check runs the same command locally and in CI, and a failing check doesn't stop the
others. `Knit Designer Desktop` builds the app first, as its smoke tests (see below) need it; if the
build fails, the job's other checks are skipped. `Docs` builds the site after its other checks,
even if one fails, because `astro check` and `astro build` both regenerate `docs/.astro/`. The
`PR Checks` workflow
(`.github/workflows/pr-checks.yml`) checks the PR itself rather than its code: its
`PR Description` job runs `pnpm pr-template:check` each time the description is edited or the
branch is pushed. Jobs are named in Title Case, so a check shows as, for example,
`Code Checks / Knit Designer Desktop`. The ruleset on `main` requires the five part jobs and
`PR Description` to pass, reported by GitHub Actions; branches needn't be up to date with `main`.
Run `pnpm check` before pushing. The pre-commit hook in `.githooks/`, which `pnpm install` turns
on, checks staged files with Biome; don't bypass it with `--no-verify`.

**AI review.** The `AI Review` workflow (`.github/workflows/ai-review.yml`) has Claude review every
push to a PR, posting as `github-actions[bot]`, with the prompt in
`.github/agent-prompts/code-review.md`, checking for bugs and against every AGENTS.md and
CODING_CONVENTIONS.md. Claude posts what it finds on the PR, and its `AI Review` check fails while
it reports issues, so the PR is iterated on until a review of its latest commit passes. A review
that doesn't finish fails too; rerun it. The prompt and rules come from the PR's branch, except the
root AGENTS.md, which the action replaces with `main`'s; a PR that changes them is high risk, as
CODEOWNERS owns them. It doesn't affect the PR's risk otherwise. PRs from forks and pushes by bots
fail it, as they get no review.

**E2E tests.** The `E2E Tests` workflow (`.github/workflows/e2e-tests.yml`) builds the desktop app
and runs the whole e2e suite under `xvfb-run` on every push to `main`, and can be run by hand on any
branch from the Actions tab. Playwright's GitHub reporter annotates failures on the run and prints
each error to the log; nothing is uploaded. It doesn't run on pull requests, so it doesn't gate
merging: run `pnpm build` and `pnpm test:e2e` before merging. Locally, Playwright lists the tests as
they run and writes an HTML report to `knit-designer-desktop/playwright-report/`, which opens when a
test fails.

**Smoke tests.** The e2e tests tagged `@smoke` (Playwright's `{ tag: "@smoke" }`) are the smoke
suite, which runs on every pull request: the `Code Checks` workflow's `Knit Designer Desktop` job
runs them after its build, with `pnpm test:smoke` under `xvfb-run`, as a parallel step beside the
job's other checks, reporting like the `E2E Tests` workflow. As part of that job, they gate merging.
`knit-designer-desktop/test/AGENTS.md` says which tests to tag.

**Merging.** The `Determine Automerge Status` workflow
(`.github/workflows/determine-automerge-status.yml`) decides how each PR merges, by determining its
risk; neither the implementing agent nor the issue's author does. A PR is high risk if it changes
repository tooling (CI, the gate, hooks, scripts, repository settings and configuration, the
templates, agent instructions and prompts, dependencies and tool configuration), if it changes
something public (an exported API, the file format, a README, the docs or the doc comment of an
export) other than by a bug fix with a test, or if its consequences are uncertain or severe and the
existing checks wouldn't catch a mistake. Otherwise it is low risk: tests, test data and the app's
source are judged by what a change to them does, not by where they are. It is decided in three
layers, and a high risk from one is final:

1. **Path rules.** A PR from a fork, or one that changes a file owned in `.github/CODEOWNERS`, is
   high risk. CODEOWNERS owns repository tooling and public-facing files wholesale (`.github/`,
   scripts, agent instructions, configuration and every dotfile at the root, dependencies, READMEs,
   the docs, and `pattern-core/src/index.ts`, the package's entry point), and no source file on its
   own. A directory is owned as a whole and files are released by name. A test in
   `scripts/determine-risk` fails if a configuration file, manifest, workflow, agent instruction
   file, README or root dotfile isn't owned.
2. **Hard flags.** A script (`scripts/determine-risk`) reads the diff, and a binary file that isn't
   an image, a file with more than 20,000 changed lines, or an example pattern file added, removed
   or renamed (every round-trip test reads them, so which exist is the maintainer's call) is high
   risk.
3. **The judge.** Claude judges the PR alone (title, description and diff, not the issue) by
   `.github/agent-prompts/determine-risk.md`. It can read the base branch's checkout, to see the
   tests and callers a diff doesn't show or check a claim such as that a deleted test was
   redundant, and look at the images the PR adds; it can read nothing else on the runner. It is
   given the script's soft flags (a deleted test file, a file too large for a patch, a suppression,
   a skipped test, dynamic code, an API reaching outside the code, an exported name mentioned, the
   file format touched) and facts (areas touched, tests against source lines, the images, which
   files depend on each changed one), and starts a sub-agent for each of six questions: public,
   blast radius, detectability, reversibility, comprehensibility and steering, and another to
   validate each answer against the PR and the checkout. The PR is low risk only if all six
   validated answers are clear. The judge only returns `low` or `high` and a reason.

A low-risk PR gets auto-merge, so GitHub merges it once every required check passes; a high-risk
one waits for the maintainer to merge it by hand. The workflow only determines the risk of a head
commit that has passed `Code Checks`, `AI Review` and `PR Checks`, so the judge isn't run on a
commit that can't merge anyway: it starts on `workflow_run` when one of them completes, and until
all have passed the status is pending. A PR from a fork, which `AI Review` always fails, is decided
at once as high risk. Editing the description withdraws the verdict at once (auto-merge goes off
and the status goes back to pending, cancelling a judge still reading the old description), and
`PR Checks`, which runs again, starts the gate on the new one. The workflow, CODEOWNERS, the script
and the prompt come from `main`, so a PR can't change how its own risk is decided. It reports the result as the `automerge-status`
commit status, posted by the gate's GitHub App, whose token also turns auto-merge on or off; the
app's Client ID and private key are the `GATE_APP_CLIENT_ID` and `GATE_APP_PRIVATE_KEY` secrets.
Don't turn auto-merge on or off yourself.

**Coverage.** Each package's `test` script runs Vitest with V8 coverage and prints a table of the
statements, branches, functions and lines of its `src/` that the unit tests run. CI's `Unit Tests`
steps print it to their logs, which GitHub Actions keeps with each run. It reports only and never
fails a check.

**Writing tests.** See [CODING_CONVENTIONS.md](CODING_CONVENTIONS.md)'s Testing Conventions, and
the `test/AGENTS.md` of pattern-core and the desktop app.

**Dependencies.** Versions are caret ranges (`^1.2.3`), except Electron, which is pinned exactly:
a minor Electron release can change Chromium or Node behavior. The committed lockfile fixes what
gets installed. pnpm refuses versions published less than 7 days ago and runs no install scripts;
keep it that way. Upgrades are manual and go in their own PR: `pnpm update` for minor and patch
versions, a deliberate bump for majors. Exceptions are explained where they're made: the docs
site's TypeScript version in `docs/README.md`, TypeDoc's in `.pnpmfile.mjs`, and pnpm overrides in
`pnpm-workspace.yaml`.

**Documentation for people and for agents.** This README explains the project to people.
AGENTS.md holds only what a coding agent needs and can't learn from the code or the tools: the
repository's structure, setup, commands and contribution conventions. It doesn't repeat this README
or what a tool already enforces. [CODING_CONVENTIONS.md](CODING_CONVENTIONS.md) explains the coding
conventions, with examples, for people and agents alike. Conventions for one directory go in an
AGENTS.md in that directory.
