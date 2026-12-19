# knit-designer-desktop

The Knit Designer desktop app: an Electron app, built with Electron Forge and Vite, for designing
hand-knit garments. It uses [`pattern-core`](../pattern-core) for the pattern format.

Today it opens one window showing the pattern format version and the app version.

- `src/main`: the Electron main process (Node). Creates the window.
- `src/preload`: the bridge that exposes a small, typed API to the renderer.
- `src/renderer`: the React UI, running sandboxed with no Node access.
- `src/shared`: code used by more than one of the above, such as the IPC channel names.

Run it with `pnpm --filter @knit-designer/desktop start`. Its tests are in `test/unit` and
`test/e2e` (Playwright; run `pnpm build` first). The e2e tests tagged `@smoke` are the smoke suite,
which runs on every pull request: run it with `pnpm test:smoke`.
