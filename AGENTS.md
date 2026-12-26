# AGENTS.md

A local Electron + TypeScript desktop app for designing hand-knit garments, built around a JSON
pattern format (version 1).

## Repository Structure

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
`pattern-core/test/unit/data/`. Each project's `test/AGENTS.md` has its test conventions: read it
before writing or changing a test there.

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

Each is explained, with examples, in [CODING_CONVENTIONS.md](CODING_CONVENTIONS.md); read it
before writing code.

1. Organize by responsibility: directories say what code is for, and code lives in the narrowest
   directory that uses it.
2. Keep what things are (types and models, in an area's `model/`) apart from what's done with
   them.
3. Design interfaces from the caller's side: name them by what they do for the caller, take and
   return neutral forms, and take settings as arguments.
4. State every fact explicitly, exactly once: no optional properties on domain objects, and
   nothing stored that can be inferred.
5. Let types and schemas enforce the rules; runtime schemas only at trust boundaries.
6. Surface the unexpected (rethrow it); report each expected mistake once, where it's made.
7. Abstract only real logic: no helpers that only build or wrap a value.
8. Name in the domain's plain words, one meaning per word.
9. Document behavior at the code, in doc comments; design decisions go in the docs.
10. Write tests a reader can verify at a glance: everything the then depends on is in the test.
11. Test your own logic, not a library's, with an example or a property-based test as fits.
12. Back changes with evidence: measure before optimizing.
