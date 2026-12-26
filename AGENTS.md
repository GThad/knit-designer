# AGENTS.md

A local Electron + TypeScript desktop app for designing hand-knit garments, built around a JSON
pattern format (version 1).

## Repository structure

A pnpm workspace of these projects:

```text
pattern-core/            the pattern format and what's derived from it, in pure TypeScript
knit-designer-desktop/   the Electron app: src/main, src/preload, src/renderer, src/shared
docs/                    the Starlight docs site: src/content/docs/user/ and .../developer/
scripts/                 repository tooling: pr-template-check, determine-risk, clean
.github/                 CI workflows, their shared setup action, agent prompts, CODEOWNERS
```

Each project keeps its tests in `test/unit/`, organized as its `src/` is, and the desktop app
also has `test/e2e/`. pattern-core's test data, including its example pattern files, is in
`pattern-core/test/unit/data/`. Each project's README covers that project.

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
pnpm check                              # every check on every project: lint, format and assist
                                        # checks, typecheck, Knip, unit tests, build
pnpm --filter <project> run <script>    # one check on one project: lint, format:check,
                                        # assist:check, typecheck, knip, test, build
pnpm format                             # apply Biome formatting to the whole workspace
pnpm assist                             # apply Biome assists (import order) to the whole workspace
pnpm -r run build                       # build every project
pnpm test:e2e                           # the whole e2e suite, on the last build
pnpm test:smoke                         # only the e2e tests tagged @smoke, on the last build
pnpm pr-template:check                  # check the branch's PR description against the template
pnpm clean                              # remove node_modules/ and build and test output
```

## Conventions

- Branches: `<type>/<short-name>`, where type is `feat`, `fix`, `chore`, `docs`, `refactor` or
  `test`.
- Commits: no type prefix. A capitalized, imperative subject of 72 characters or fewer with no
  period, a blank line, then a body that says why.
- Pull requests: one topic each, titled like a commit subject. The title and description become
  the squash commit on `main`.
- Tests: read [TESTING.md](TESTING.md) before writing or changing a test.
- Docs: user and developer docs are pages of the docs site. Docs about the code itself are READMEs
  next to the code. README.md explains the project to people; change this file only when the
  structure, setup, commands or conventions above change.
