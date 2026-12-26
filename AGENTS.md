# AGENTS.md

A local Electron + TypeScript desktop app for designing hand-knit garments, built around a JSON
pattern format.

## Repository Structure

A pnpm workspace of these projects:

```text
pattern-core/            the pattern format and what's derived from it, in pure TypeScript
knit-designer-desktop/   the Electron app: src/main, src/preload, src/renderer, src/shared
docs/                    the Starlight docs site: src/content/docs/user/ and .../developer/
scripts/                 repository tooling: pr-template-check, determine-risk, clean
.github/                 CI workflows, their shared setup action, agent prompts, CODEOWNERS
```

Each project keeps its tests in `test/unit/`, and the desktop app also has `test/e2e/`.
pattern-core's test data, including its example pattern files, is in `pattern-core/test/unit/data/`.

Some directories have an AGENTS.md with conventions for the files under them: read it before
changing files there. They're in `.github/`, `pattern-core/src/model/schema/`, and the `test/` of
pattern-core and the desktop app.

User and developer docs are pages of the docs site. Docs about the code itself are READMEs next to
the code: each project's README covers that project.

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

## Contribution Conventions

- Branches: `<type>/<short-name>`, where type is `feat`, `fix`, `chore`, `docs`, `refactor` or
  `test`.
- Commits: no type prefix. A capitalized, imperative subject of 72 characters or fewer with no
  period, a blank line, then a body that says why.
- Issues: every pull request addresses a GitHub issue; open one first if there isn't one. An issue
  can take several pull requests. Findings you won't act on yet go in an issue too, with their
  measurements.
- Pull requests: one topic each, titled like a commit subject. The description's Issue section
  says "Closes #12" in the one that finishes the issue, and "Part of #12" in the ones before it.
  The title and description become the squash commit on `main`.

## Code Conventions

Read [CODING_CONVENTIONS.md](CODING_CONVENTIONS.md) before writing or changing code or tests. It
starts with a table of contents.
