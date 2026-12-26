# AGENTS.md

<!-- Concise mirror of README.md, for coding agents. Keep the two in sync: any change to one goes
     into the other in the same PR. Same content, fewer words; nothing that README lacks. -->

## What it is

Local Electron + TypeScript desktop app for designing hand-knit garments around a custom JSON
pattern format (v1). `docs/` is the public-facing documentation website (Starlight, not deployed
yet): sidebar sections User Guide (`src/content/docs/user/`) and Developer Guide
(`src/content/docs/developer/`: concepts, APIs). Codebase docs stay next to the code as READMEs.

## Setup

Node per `.nvmrc` (nvm); pnpm via corepack (`npm install -g corepack && corepack enable pnpm`).
`pnpm install` (also enables the hook). Run the app: `pnpm --filter @knit-designer/desktop start`.
Docs site: `pnpm --filter @knit-designer/docs dev` (localhost:4321), `build`, `preview`.
Linux/WSL: Electron needs `libnss3 libasound2t64 libxss1`; e2e tests need a display (WSLg, or
`xvfb-run`).

## Layout

`pattern-core` (pure TS format library; test data in `test/unit/data/`: example files in
`example-files/`, domain patterns),
`knit-designer-desktop` (Electron: main, preload, renderer, shared), `docs` (Starlight site),
`scripts/pr-template-check` (PR description check), `scripts/determine-risk` (CODEOWNERS matching
for the risk gate), `scripts/clean`, `.github/workflows/`
(CI; shared setup in `.github/actions/setup`), `tsconfig.base.json` (the one shared TS config; each
project's tsconfig extends it). Tests per project in `test/unit/` (by area, as `src/` is),
`test/e2e/`.

## Commands

`pnpm check` (every project: lint, format, assist, typecheck, Knip, unit tests, build) ·
`pnpm test:e2e` (after build) · `pnpm test:smoke` (e2e tests tagged `@smoke`, after build) ·
`pnpm pr-template:check` (PR description vs template) ·
`pnpm format` · `pnpm assist` (fix the whole workspace) · `pnpm clean` (removes `node_modules/`
and build/test output; keeps local ignored files like `.env`). Each project, root included, has
`lint`, `format:check`, `assist:check`, `typecheck`, `knip` (+ `test`, `build` where present)
covering only its own files: `pnpm --filter <project> run <script>`.

## Contributing

- Code style is enforced by Biome, TypeScript and Knip, not documented. Fix what they report;
  change their config only in a PR that says why, with a comment on each exception.
- Never commit or push to `main` (a GitHub ruleset enforces PR-only, signed, squash-only, linear
  history); branch `<type>/<short-name>` (feat|fix|chore|docs|refactor|test), open a PR,
  squash-merge. Commits are signed. Never use `--no-verify`.
- Commits: plain, imperative, capitalized subject ≤72 chars with no period; blank line; body
  saying why.
- Issues: start from `.github/ISSUE_TEMPLATE/issue.md` (Summary, Proposal, Open questions, Out of
  scope; delete sections that don't apply). `gh issue create` doesn't apply it on its own.
- PRs: one topic; each addresses a GitHub issue (open one first if needed), linked in the
  description's Issue section; an issue may take several PRs: the last one closes it ("Closes
  #12"), earlier ones say "Part of #12"; title follows the commit subject rules; description fills every section of `.github/pull_request_template.md`
  (`gh pr create` doesn't apply it on its own).
- CI (GitHub Actions, Linux): `Code Checks` workflow (`code-checks.yml`, also manual, any branch),
  one job per part (`Repository Root`, `Pattern Core`, `Knit Designer Desktop`, `Docs`, `Scripts`),
  one parallel step per pnpm script; `Docs` builds after its parallel checks (`astro check` and
  `build` both write `.astro/`), even if one fails; `Knit Designer Desktop` builds first, then adds
  `Smoke Tests` (`pnpm test:smoke` under xvfb, `--reporter=github`) to its parallel steps; a failed
  build skips the rest. `PR Checks` workflow (`pr-checks.yml`, checks on the PR, not the code):
  `PR Description` job on description edits and pushes. `E2E Tests` workflow (whole e2e suite, xvfb,
  `--reporter=github`) on pushes to `main` and manual, not on PRs. Job names are Title Case
  (`name:`), e.g. `Code Checks / Knit Designer Desktop`. The `main` ruleset requires the five part
  jobs and `PR Description` from GitHub Actions; branches needn't be up to date.
  Run `pnpm check` before pushing; pre-commit hook runs Biome on staged files.
- `AI Review` workflow: Claude reviews every PR push with `.github/agent-prompts/code-review.md`
  (adapted code-review plugin, checks `main`'s AGENTS.md, not the PR's); its `AI Review` check
  fails while it reports issues, so iterate until it passes. An unfinished review fails too;
  rerun it. Fork PRs and bot pushes fail it.
- Merging: `Determine Automerge Status` workflow (`determine-automerge-status.yml`,
  `pull_request_target`, so its files come from `main`) decides it by determining risk, not the
  agent or the issue. Fork PRs and PRs touching a `.github/CODEOWNERS` file are high risk; otherwise
  Claude judges diff and issue by `.github/agent-prompts/determine-risk.md` (low only for docs
  prose, cosmetic, new tests, small renderer fixes and refactors). Low risk: auto-merge once
  required checks pass. High: the maintainer merges by hand. Result is the `automerge-status` commit
  status from the gate's GitHub App (secrets `GATE_APP_CLIENT_ID`, `GATE_APP_PRIVATE_KEY`). Don't
  turn auto-merge on or off yourself.
- Each package's `test` runs Vitest with V8 coverage and prints the table (CI logs keep it; it
  never fails a check).
- Unit tests are given / when / then: top `describe` = unit, nested `describe` = given, `it` = then
  (present tense, no "should"); body = build input, one call, assert just what the name promises
  (prefer one `toEqual`, on complete values: no `expect.objectContaining`/`stringContaining`/
  `any`/`arrayContaining`, no length-only checks), blank lines between. What the then depends on is
  written in the test (test data hardcoded: constants, literals, spreads; no data-building functions
  except property tests' arbitraries; a given shared by a whole `describe` may sit at its top). `it`
  for one case, `it.each` for a fixed set (case in the name), no loops in a test, no snapshots; only
  file inputs (example files) live as files, all else (expected results too) is TypeScript.
  Accept/reject units: one positive `it` (a property over valid inputs, realistic ones like the
  example files as its `examples`; `it.each` where no arbitrary generates the inputs); one `it` per
  way input can be wrong, each asserting its own issue (duplication between them is fine). Test our
  logic, not a library's. No tests of types; the typecheck does that.
- Property-based tests: where a then holds for every input of a kind, use fast-check's `it.prop`
  (`@fast-check/vitest`), beside example tests in the same files and `describe`s, same conventions.
  Given = an arbitrary, in `test/unit/data/`, named for what it generates, capitals and plural
  (`PATTERNS`, `SLUGS`; functions making arbitraries camelCase, `withUnknownProperty`); expected
  results written in the test from the generated input. Which documents break the format's rules,
  and `read`'s issue for each: properties that change a valid pattern in one place and assert the
  one issue. 50 runs per property (`fc.configureGlobal` in each project's Vitest setup file); a
  failure prints seed and shrunk counterexample, replay with `{ seed, path }` as parameters.
  Realistic inputs (example files) and past failures go in a property's `examples` (tried first,
  shrunk on failure), not their own test; examples replace generated runs, so raise `numRuns` by
  their number. Example tests stay where the then is about one input.
- Smoke suite = e2e tests tagged `{ tag: "@smoke" }`; runs on every PR in `Knit Designer
  Desktop`, so it gates merging. Tag only fast tests of
  core paths (starts, a pattern opens, saving works); keep it within a few minutes.
- Before asking to merge: `pnpm build && pnpm test:e2e` must pass (CI runs the full e2e suite only
  after merge). Locally Playwright writes an HTML report to `playwright-report/`.
- Dependencies are caret ranges, except Electron (pinned exactly); the lockfile is committed. Keep
  pnpm's 7-day release age and no install scripts. Upgrades are manual, in their own PR
  (`pnpm update` for minor/patch, a deliberate bump for majors). Exceptions are explained where
  made (docs' TypeScript 6 in `docs/README.md`; overrides in `pnpm-workspace.yaml`).
- Changing README.md or AGENTS.md: update both.
