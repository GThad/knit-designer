# AGENTS.md

<!-- Instructions for coding agents: only what an agent needs and can't learn from the code or
     the tools, with links for the rest. README.md explains the project to people; this file
     doesn't repeat it. See README.md's "Documentation for people and for agents". -->

A local Electron + TypeScript desktop app for designing hand-knit garments, built around a JSON
pattern format (version 1). [README.md](README.md) has the repository layout and how CI works;
each project's README covers that project.

## Commands

- Setup: Node per `.nvmrc` (nvm), pnpm via corepack
  (`npm install -g corepack && corepack enable pnpm`), then `pnpm install`.
- `pnpm check`: every check on every project (lint, format, assist, typecheck, Knip, unit tests,
  build).
- One project: `pnpm --filter <project> run <script>`, with `lint`, `format:check`,
  `assist:check`, `typecheck`, `knip`, and `test` and `build` where the project has them.
- `pnpm format`, `pnpm assist`: fix formatting and import order in the whole workspace.
- `pnpm test:e2e`: the whole e2e suite; `pnpm test:smoke` runs only its `@smoke` tests. Both run
  the last build, so build first: `pnpm -r run build` (`pnpm check` builds too).
- `pnpm pr-template:check`: checks the branch's PR description against the template.
- Run the app: `pnpm --filter @knit-designer/desktop start`. Serve the docs site:
  `pnpm --filter @knit-designer/docs dev`.
- `pnpm clean`: removes `node_modules/` and build and test output.
- Linux and WSL: Electron needs `libnss3 libasound2t64 libxss1`, and the e2e tests need a display
  (WSLg, or `xvfb-run`).

## A change is done when

- `pnpm check` passes, and then `pnpm test:e2e` does: CI runs the whole e2e suite only after
  merging.
- It's in a pull request that addresses one GitHub issue (open one first if there isn't one). The
  description's Issue section says "Closes #12", or "Part of #12" if more PRs follow.
- The description fills every section of `.github/pull_request_template.md`. `gh pr create`
  doesn't apply the template.
- The `AI Review` check passes on the latest push. It fails while it reports issues, so fix them
  and push again; rerun a review that didn't finish.

## Conventions

- Branches: `<type>/<short-name>`, where type is `feat`, `fix`, `chore`, `docs`, `refactor` or
  `test`.
- Commits: no type prefix. A capitalized, imperative subject of 72 characters or fewer with no
  period, a blank line, then a body that says why.
- Pull requests: one topic each, titled like a commit subject. The title and description become
  the squash commit on `main`.
- Tests: read [TESTING.md](TESTING.md) before writing or changing a test.
- Docs: user and developer docs are pages of the Starlight site, in `docs/src/content/docs/user/`
  and `docs/src/content/docs/developer/`. Docs about the code itself are READMEs next to the code.
- A change to how the project works for people goes in README.md, and in this file only if it
  changes a command, what a change needs to be done, or a convention above.
