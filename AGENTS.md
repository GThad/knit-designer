# AGENTS.md

A local Electron + TypeScript desktop app for designing hand-knit garments, built around a JSON
pattern format.

## Repository Structure

A pnpm workspace of these projects:

```text
pattern-core/            the pattern format and what's derived from it, in pure TypeScript
knit-designer-desktop/   the Electron app: src/main, src/preload, src/renderer, src/shared
docs/                    the Starlight docs site: src/content/docs/user/ and .../developer/
scripts/                 repository tooling: pr-template-check, determine-risk, clean,
                         biome-plugins
.github/                 CI workflows, their shared setup action, agent prompts, CODEOWNERS
```

Each project keeps its tests in `test/unit/`, the desktop app also has `test/e2e/`, and
pattern-core has benchmarks in `test/bench/`.
pattern-core's test data, including its example pattern files, is in `pattern-core/test/unit/data/`.

`.github/`, `pattern-core/`, `pattern-core/src/file/model/schema/` and the `test/` of pattern-core
and the desktop app have their own AGENTS.md: read it before changing files there.

User and developer docs are pages of the docs site; docs about the code are READMEs next to it.

## Setup

```sh
nvm install                                      # Node, at the version in .nvmrc
npm install -g corepack && corepack enable pnpm  # pnpm; Node no longer ships corepack since 25
pnpm install                                     # dependencies, and turns on the pre-commit hook
pnpm --filter @knit-designer/desktop start       # run the app
pnpm --filter @knit-designer/docs dev            # serve the docs site at http://localhost:4321
```

## Commands

```sh
pnpm check                              # every check on every project
pnpm --filter <project> run <script>    # one check on one project: lint, format:check,
                                        # assist:check, typecheck, knip, typedoc:check, test,
                                        # build
pnpm format                             # apply Biome formatting everywhere
pnpm assist                             # apply Biome assists (import order) everywhere
pnpm -r run build                       # build every project
pnpm test:e2e                           # the whole e2e suite, on the last build
pnpm test:smoke                         # only the e2e tests tagged @smoke, on the last build
pnpm bench                              # every benchmark; not part of pnpm check
pnpm pr-template:check                  # check the branch's PR description against the template
pnpm clean                              # remove node_modules/ and build and test output
```

## Contribution Conventions

- Branches: `<type>/<short-name>`, where type is `feat`, `fix`, `chore`, `docs`, `refactor` or
  `test`.
- Commits: no type prefix. A capitalized, imperative subject of 72 characters or fewer with no
  period, a blank line, then a body that says why.
- Issues: a pull request usually addresses a GitHub issue, opened first if there isn't one, from
  `.github/ISSUE_TEMPLATE/issue.md` (`gh issue create` doesn't apply it), deleting sections that
  don't apply. An issue isn't strictly required: a pull request can go without one, such as when
  the maintainer asks for it directly, and its Issue section then says why there's none. Findings
  you won't act on yet go in an issue, with their measurements.
- Labels: every issue gets exactly one of these.
  - `feature`: something a knitter can see or do in the app or with their pattern files, whether
    new or improved.
  - `internal`: new or changed capability that only code sees, such as pattern-core's API, the
    pattern model or how read reports issues.
  - `bug`: something doesn't work as intended.
  - `refactor`: changes code without changing behavior.
  - `test`: adds or improves tests or test data.
  - `performance`: makes something faster or use less memory.
  - `documentation`: the docs site, READMEs, AGENTS.md or CODING_CONVENTIONS.md.
  - `tooling`: CI, checks, dependencies and package management, scripts, AI workflows and prompts,
    and repository process.
- Pull requests: one topic each, titled like a commit subject. The description's Issue section
  says "Closes #12" in the one that finishes the issue, "Part of #12" in the ones before it, and
  why there's none in one without an issue.
  The title and description become the squash commit on `main`.

## Code Conventions

Read [CODING_CONVENTIONS.md](CODING_CONVENTIONS.md), from its table of contents, before writing or
changing code or tests.

CODING_CONVENTIONS.md holds only the design principles and conventions that apply to every
project. A convention for one project or directory, including how to use its own tools and
scripts, goes in an AGENTS.md in that directory.
