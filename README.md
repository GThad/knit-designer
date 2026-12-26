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
- `scripts/determine-risk`: finds a PR's files owned in `.github/CODEOWNERS`, for `Determine Automerge Status`.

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
`.github/agent-prompts/code-review.md`: a copy of the code-review plugin's command, adapted to check
against AGENTS.md and to give a result. Claude posts what it finds on the PR, and its `AI Review`
check fails while it reports issues, so the PR is iterated on until a review of its latest commit
passes. A review that doesn't finish fails too; rerun it. It reviews against `main`'s AGENTS.md,
not the PR's, since the PR's head is untrusted. It doesn't affect the PR's risk. PRs from forks and pushes by bots fail it,
as they get no review.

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
Tag only fast tests of the app's core paths (it starts, a pattern
opens, saving works), so the suite stays within a few minutes.

**Merging.** The `Determine Automerge Status` workflow
(`.github/workflows/determine-automerge-status.yml`) decides how each PR merges, by determining its
risk; neither the implementing agent nor the issue's author does. A PR from a fork, or one that
changes a file owned in `.github/CODEOWNERS` (`.github/` itself, the agent docs, tool configuration,
dependencies, Electron main, preload and IPC code, and the pattern format), is high risk. Otherwise
Claude judges the diff and the linked issue by `.github/agent-prompts/determine-risk.md`, which
allows only docs prose, cosmetic changes, new tests, and small fixes and refactors in the renderer
to be low risk. A low-risk PR gets auto-merge, so GitHub merges it once every required check passes;
a high-risk one waits for the maintainer to merge it by hand. The workflow runs on
`pull_request_target`, so it, CODEOWNERS and the prompt come from `main` and a PR can't change how
its own risk is decided. It reports the result as the `automerge-status` commit status, posted by
the gate's GitHub App, whose token also turns auto-merge on or off; the app's Client ID and private
key are the `GATE_APP_CLIENT_ID` and `GATE_APP_PRIVATE_KEY` secrets. Don't turn auto-merge on or off
yourself.

**Coverage.** Each package's `test` script runs Vitest with V8 coverage and prints a table of the
statements, branches, functions and lines of its `src/` that the unit tests run. CI's `Unit Tests`
steps print it to their logs, which GitHub Actions keeps with each run. It reports only and never
fails a check.

**Unit tests.** Each test is an example in three parts: a given (the situation), a when (the one
action under test) and a then (what comes of it).

- The top-level `describe` names the unit under test (`"read"`), a nested `describe` names the
  given (`"text that isn't JSON"`), and `it` names the then, as behavior in the present tense,
  without "should" (`"reports a JSON issue"`). Read together they make a sentence.
- The test's body has the three parts in order, separated by blank lines: build the input, make
  exactly one call to the unit, then assert on just the part of the output the test's name
  promises. Prefer one `toEqual` on that part to many assertions. A test that needs two calls is
  two tests, or one `it.each`.
- Assert with full equality on complete values: the whole issue, the whole parent, the whole
  message. No partial matchers (`expect.objectContaining`, `expect.stringContaining`,
  `expect.any`, `expect.arrayContaining`) and no checks of only a length or a flag where the
  value itself can be compared.
- Write what the then depends on in the test. Test data is hardcoded: constants and literals,
  spread to change a part (`{ ...EMPTY, finishing: [{ ...SEAM, inset: 0 }] }`), not functions
  that build it. Property-based tests are the exception (below). A given shared by every test in a
  `describe` may go at the top of that `describe`.
- Use `it` for one case and `it.each` for a fixed set of cases that must all pass, with the case
  in the test's name (`"can be sewn by %s"`), never a loop inside one test.
- Where a unit accepts or rejects input, write one `it` for the positive case and one `it` for each
  way the input can be wrong. The positive case is a property over valid inputs, with realistic ones
  such as the example files as its examples (below), or an `it.each` where no arbitrary generates
  the inputs. Each negative test asserts on the issue it
  expects, so their assertions differ; repeating the setup between them is fine.
- Test the code's own logic, not a library's. Types aren't tested either: the typecheck checks
  them.
- Inputs that are files, such as example pattern files, are kept as files, in the project's
  `test/unit/data/`. Everything else, including expected results, is TypeScript, so the compiler
  checks it against the types: no expected output in JSON files, and no snapshots.

**Property-based tests.** Where a then holds for every input of a kind, such as "any pattern reads
back as written", the test is a property: [fast-check](https://fast-check.dev/) generates the
inputs, through `it.prop` from `@fast-check/vitest`. Properties sit beside example tests, in the
same files and `describe`s, and follow the same conventions, with two differences:

- The given is an arbitrary, a generator of inputs, instead of hardcoded data. Arbitraries are
  test data, so they live in `test/unit/data/` and are named for what they generate, in capitals
  and plural (`PATTERNS`, `SLUGS`). Functions that make arbitraries are camelCase
  (`withUnknownProperty`). Expected results are written in the test, from the generated input.
- Which documents break the pattern format's rules, and the issues `read` reports for each, are
  tested by properties: a valid pattern changed in one place, such as given a property no object
  of its shape has, and the one issue that change gets.

Each property tries 50 inputs per run, set with `fc.configureGlobal` in each project's Vitest setup
file, so the unit tests stay fast. A failing property prints its seed and the smallest input it
found that fails (the counterexample). Passing `{ seed, path }` as the property's parameters
replays it.

Realistic inputs a property should always try, such as the example files, or inputs that once
broke it, go in its `examples` parameter rather than in a test of their own: fast-check tries them
first, and shrinks one that fails. Examples take the place of generated inputs, so a property with
examples raises its `numRuns` by their number. Example tests stay where a then is about one input
in particular.

**Dependencies.** Versions are caret ranges (`^1.2.3`), except Electron, which is pinned exactly:
a minor Electron release can change Chromium or Node behavior. The committed lockfile fixes what
gets installed. pnpm refuses versions published less than 7 days ago and runs no install scripts;
keep it that way. Upgrades are manual and go in their own PR: `pnpm update` for minor and patch
versions, a deliberate bump for majors. Exceptions are explained where they're made: the docs
site's TypeScript version in `docs/README.md`, and pnpm overrides in `pnpm-workspace.yaml`.

**README and AGENTS.md.** AGENTS.md is a concise copy of this README for coding agents. Change both
in the same PR.
