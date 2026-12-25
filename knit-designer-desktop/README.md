# knit-designer-desktop

The Knit Designer desktop app: an Electron app, built with Electron Forge and Vite, for designing
hand-knit garments. It uses [`pattern-core`](../pattern-core) for the pattern format.

## What it does today

It opens one window for one pattern: the built-in example `vest.json` from
pattern-core's example patterns (`pattern-core/test/unit/data/example-files/`), read-only.

- **Title bar**: drawn by the app. It holds the menu (on Windows and Linux), the workspace tabs
  and the file's name. macOS keeps its native menu bar and traffic lights; Windows and Linux
  overlay their window controls on the bar's right.
- **Menu**: defined once, as data, in `src/shared/menu.ts`, following each platform's
  conventions. The main process makes it the native menu on macOS, and the renderer draws it on
  Windows and Linux, where the main process also handles its shortcuts. Items for features not
  built yet are shown disabled.
- **Workspaces**: layouts of panels, in [dockview](https://dockview.dev). There is one, Example,
  with one panel: a read-only knitting chart of every piece, in a size picked in the panel. Wheel
  to pan (Shift for sideways), Ctrl or Cmd + wheel or a pinch to zoom at the pointer, drag to pan;
  View › Zoom to Fit and Actual Size.
- **Status bar**: how to move around the chart, the zoom, and that the pattern is read-only.

Files can't be opened, saved or edited yet, and a pattern that can't be read only shows a message.

## Layout

- `src/main`: the Electron main process (Node). Opens the window, serves the document and the
  menu, and carries out menu choices.
- `src/preload`: the bridge that exposes a small, typed API (`window.knit`) to the renderer.
- `src/renderer`: the React UI, sandboxed with no Node access. `store.ts` holds the window's state
  (Zustand); `title-bar/`, `workspace/` and `status-bar.tsx` are the window's parts; `chart/` is
  the chart panel: `layout.ts` and `symbols.ts` turn a resolved pattern into chart cells (ported
  from the chart in `docs/spec.html`, since deleted), `scene.ts` places the pieces, `viewport.ts` pans and zooms,
  and `draw.ts` draws what is in view on a canvas.
- `src/shared`: code used by more than one of the above: IPC channels and types, the menu, the
  workspaces, accelerators.

Styles are in `src/renderer/styles/`, linked from `index.html`: the content security policy
allows the app's own stylesheets but not inline styles.

## Running and testing

Run it with `pnpm --filter @knit-designer/desktop start`. Its tests are in `test/unit` and
`test/e2e` (Playwright; run `pnpm build` first). The e2e tests tagged `@smoke` are the smoke suite,
which runs on every pull request: run it with `pnpm test:smoke`. `test/unit/chart-layout.test.ts`
checks the chart of every example in every size against `fixtures/reference-charts.json`,
generated from the chart in `docs/spec.html` (since deleted from `docs/`; git history keeps it).
