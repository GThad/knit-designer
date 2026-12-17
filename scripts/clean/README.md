# clean

Removes what the repo's tools generate, for `pnpm clean`: `node_modules/` folders, `.tsbuild/`
folders and `*.tsbuildinfo` files (tsc), `.vite/`, `out/` and `dist/` (Vite and Electron Forge),
and `test-results/`, `playwright-report/` and `coverage/` (Playwright and Vitest).

It only considers files git ignores, and removes an entry only when its own name is one of these.
Tracked files, new files not yet committed, and local ignored files such as `.env`, `.idea/` or
`.claude/settings.local.json` stay. pnpm's caches outside the repository stay too.

`pnpm clean` at the repository root first runs `pnpm purge`, pnpm's built-in command that removes
the installed packages without following Windows junctions into their targets, then this script,
which removes the rest, including the caches tools keep inside `node_modules/`.

pnpm installs missing dependencies before it runs any script (its `verifyDepsBeforeRun` default),
so on a checkout that is already clean, `pnpm clean` installs them first and then removes them
again.
