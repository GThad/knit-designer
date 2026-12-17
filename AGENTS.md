# AGENTS.md

<!-- Concise mirror of README.md, for coding agents. Keep the two in sync: any change to one goes
     into the other in the same PR. Same content, fewer words; nothing that README lacks. -->

## What it is

Local Electron + TypeScript desktop app for designing hand-knit garments around a custom JSON
pattern format (v11). Design docs and the prototype are in `docs/` (format-spec, requirements,
architecture, ideas, examples, prototype). Port the prototype's logic; don't ship it.

## Setup

Node per `.nvmrc` (nvm); pnpm via corepack (`npm install -g corepack && corepack enable pnpm`).
`pnpm install` (also enables hooks). Run the app: `pnpm --filter @knit-designer/desktop start`.
Linux/WSL: Electron needs `libnss3 libasound2t64 libxss1`; e2e tests need a display (WSLg, or
`xvfb-run`).

## Layout

`pattern-core` (pure TS format library), `knit-designer-desktop` (Electron: main, preload,
renderer, shared), `scripts/pr-template`, `scripts/report-ci-status`, `scripts/clean`,
`tsconfig.base.json` (the one shared TS config; each project's tsconfig extends it). Tests per
project in `test/unit/`, `test/e2e/`.

## Commands

`pnpm check:pre-push` (lint, format, assist, typecheck, Knip, unit tests, lockfile, build) ·
`pnpm check:pre-merge` (pre-push checks + e2e tests + PR template check; posts a commit status
per check) · `pnpm -r run test:e2e` (after `pnpm -r run build`) · `pnpm format` · `pnpm assist` ·
`pnpm clean` (removes `node_modules/` and build/test output; keeps local ignored files like `.env`).
Pipelines in `pnpm-workspace.yaml` run each check per project (root: files outside packages).

## Contributing

- Code style is enforced by Biome, TypeScript and Knip, not documented. Fix what they report;
  change their config only in a PR that says why, with a comment on each exception.
- Never commit or push to `main`; branch `<type>/<short-name>`
  (feat|fix|chore|docs|refactor|test), open a PR, squash-merge. Commits are signed. Never use
  `--no-verify`.
- Commits: plain, imperative, capitalized subject ≤72 chars with no period; blank line; body
  saying why.
- PRs: one topic; each addresses a GitHub issue (open one first if needed), linked in the
  description's Issue section with a closing keyword ("Closes #12"); title follows the commit
  subject rules; description fills every section of `.github/pull_request_template.md`
  (`gh pr create` doesn't apply it on its own).
- Before asking to merge: `pnpm check:pre-merge` with a clean tree, pushed branch and open PR;
  it must pass. It posts a commit status per project and check (`pattern-core / lint`,
  `root / pr-template:check`): `success`, `failure`, or `error` if skipped because a check it
  depends on failed. A missing or failed status on the PR's head commit means it didn't pass.
- Pin dependency versions exactly; keep pnpm's one-day release age and no install scripts;
  update dependencies in their own PR.
- Changing README.md or AGENTS.md: update both.
