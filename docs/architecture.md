<!-- Converted from the Knitting pattern format spec artifact (docs/spec.html). spec.html is the source; regenerate rather than hand-edit. -->

# Architecture

How the app is built, organized by design area. What the app does for people (capabilities, behaviour and UX) is decided in the Requirements tab; sections here point to the requirement areas they implement. Each section states its decisions, each with the reason for it, then anything still open. Supporting work, such as experiments and measurements, lives in the addenda at the end and is linked from the decisions it supports. Each section is marked — *Decided*, — *Draft* or — *Not started*.

## At a glance

| Section | Status | In one line |
|---|---|---|
| 1. Foundations | Decided | An Electron app built on a pure TypeScript pattern library. |
| 2. Repository and packages | Decided | One repository: the pattern-core library, the desktop app and the marketing website, which also holds the help pages. |
| 3. The pattern-core library | Decided | The single authority on what a pattern is and means: format, file encoding, versions, validation, resolution with source maps, diagnostics, standard edits and the operation catalog. |
| 4. Processes | Decided | Main process for OS access, a narrow preload bridge, a sandboxed React renderer and background workers. |
| 5. Technology stack | Decided | Electron Forge with Vite, React, Zustand with Immer, dockview, Three.js, TypeBox, electron-store, Vitest and Playwright, Biome, Astro. |
| 6. Windows and documents | Decided | A single app instance, one renderer per pattern window, and OS integration for recent files, titles and file associations. |
| 7. Undo history storage | Decided | Shared-structure snapshots, with hand-written immutable updates as the escape hatch. |
| 8. Saving | Decided | Serialized in a worker, written safely, with external changes detected by file metadata and a content hash. |
| 9. Settings | Decided | One schema, owned by the main process, stored with electron-store behind a thin wrapper. |
| 10. Versioning and migrations | Decided | Every saved structure carries an integer version, upgraded on load by small migration steps in order; files from newer versions are refused. |
| 11. Diagnostics | Decided | electron-log for logs, a small event recorder writing JSON Lines with running aggregates, local crash dumps, and a dashboard window. |
| 12. Data flow and computation | Draft | Store, then workers, then views. Worker details wait for a prototype to measure. |
| 13. 3D rendering | Draft | Three.js is decided. Geometry is built on the GPU from per-stitch centerlines, to be proved by an early prototype. |
| 14. Open topics | Not started | Invalid states, the chart and 3D views, and tools. |
| 15. Deferred topics | — | Technical topics postponed on purpose, and until when. |

## 1. Foundations — *Decided*

Implements Requirements area 2 (scope and platforms).

- **Built with Electron.** *Why: Electron lets one web-technology codebase ship on all three desktop platforms.*
- **A pure TypeScript library owns the pattern format and everything derived from it.** It has no dependency on the DOM or Node, and the app is built on top of it. *Why: It can be tested without a UI and runs in background workers. It can also be reused later by command-line tools, scripts or AI agents.*

## 2. Repository and packages — *Decided*

- **One repository with workspaces.** Apps are things that ship; packages are libraries they share. *Why: The library, app and website change together in one commit and share types, but stay separable.*

| Path | Contents | Depends on |
|---|---|---|
| `packages/pattern-core` | Everything about what a pattern is and means (section 3). Pure TypeScript. | Immer |
| `apps/desktop` | The Electron app: main process, preload, React renderer, workers, editing tools, and the views: their display derivations (chart layout, 3D geometry data) and their renderers. | `pattern-core`, React, Three.js |
| `apps/website` | The marketing site as static pages, plus the help pages. Not a hosted copy of the app. | Nothing at first; later possibly `pattern-core` for live demos |
| `tooling/*` | Shared configuration: TypeScript settings and lint rules. | Nothing |

- **Help is written once, as Markdown in `apps/website`.** It is published on the website and bundled into the desktop app at build time. *Why: One source for help, with no separate docs package. Offline help (Requirements area 7) comes from the bundled copy.*

## 3. The pattern-core library — *Decided*

- **The single authority on what a pattern is and means.** Pure TypeScript with no DOM, no Node, no I/O, no clocks and no randomness. Every function is deterministic and synchronous. The `engine.js` prototype is its starting point. *Why: It runs unchanged in workers, tests, and later command-line tools or AI agents.*
- **Format.** TypeBox types and the JSON Schema for the current version, and checks on the document's shape. *Why: One definition gives both types and validation.*
- **File encoding.** `parse(text)` and `serialize(pattern)`, including the agreed layout (pretty-printed, stable key order). *Why: Every tool writes identical files, and if the file format ever stops being JSON, only this layer changes.*
- **Versions.** Migrations and the generic step-runner (section 10). *Why: The library owns the format, so it owns its history.*
- **Meaning.** Checks beyond shape: references resolve, expressions evaluate with units and explicit rounding, stitch counts agree, markers exist where needed, and repeats fit. *Why: These rules define a valid pattern, so they belong with the format.*
- **Resolution.** For one piece and one size: evaluate counts and formulas, expand repeats and simulate the needles row by row. The output is a resolved model: every row and stitch with its operation and yarn, markers, the loop graph, and edges, seams and pick-ups. It is the shared input to the chart and 3D views. *Why: Both views need the same resolved facts. Computing them once in one place keeps the views consistent.*
- **Source map.** Every resolved stitch and row records where in the document it came from: piece, segment, row entry and repeat iteration. *Why: Editing through the chart needs to land each change on the right JSON entry, and only the resolver knows the mapping.*
- **Diagnostics.** Errors and warnings, each with a severity, the rule that produced it, a path into the document, the sizes it occurs in (or none, when it doesn't depend on size) and, where one exists, a resolved position (row, stitch). Validation rules and modes (sets of rules) are defined in the library (Requirements area 15). *Why: Views can point at the exact place a problem comes from, and every client gets the same rules.*
- **Resolution never fails outright.** A pattern that doesn't validate still resolves as far as it can, returning results with diagnostics, never an exception. Warnings never stop resolution: every piece and segment still resolves, using defined recovery behaviour where counts don't line up. An error blocks only what depends on it (Requirements area 15). The `engine.js` prototype treats every problem as fatal, so this is new work. *Why: Patterns naturally pass through invalid states while being built. The per-view rules belong to the invalid-states topic (section 14).*
- **A good set of standard edits.** Pure functions taking `(pattern, parameters)` and returning a new pattern: insert a row, change a stitch, add a size, rename a yarn and the like. Not every possible edit: an app-specific edit composes library edits or adds its own logic in the app. *Why: Edits are rules about the format (inserting a row must keep counts and markers consistent), testable without a UI and reusable by scripts later. The app's tools stay thin: gestures and parameter panels.*
- **Immer is its one runtime dependency.** Edits return immutable snapshots that share structure, as undo history requires (section 7). Hand-written immutable updates remain the escape hatch for slow edits. *Why: Matches the history decision with the least code.*
- **The operation catalog.** The standard operations (k, p, k2tog, …) with their motions, ready for tools to insert into a pattern's `operations`. *Why: Every client gets the same definitions.*
- **Designed for caching, without knowing about caches.** Resolution runs per piece and per size, as a pure function of only what that piece uses, so the app's workers can cache by reference. *Why: An edit to one piece recomputes only that piece.*
- **Internal for now, designed as if public.** A small, documented surface. Publishing (for example on npm for other tools or AI agents) is deferred. *Why: Keeps the option open at no cost.*
- **No separate views package.** Display derivations (chart layout, 3D geometry data, later instructions) live in the desktop app, as pure modules that can run in workers. *Why: They are specific to this app, not reusable by other clients for now.*

**Not owned by pattern-core:** files and the OS (main process); workers, threading and caching, undo history and settings (app); display derivations and pixels (app); grading (now in scope; where its logic lives is open, see Requirements area 18).

## 4. Processes — *Decided*

*Diagram (Process and package diagram), as an outline; see spec.html for the drawing:*

- **Electron app**
- **Main process (Node)**
  - Windows and menus
  - Open and save dialogs
  - Read and write files (auto-save)
  - Recent files, settings
- **Preload**
  - Narrow, typed IPC bridge
- **Renderer (React, sandboxed)**
- **Document store**
  - Pattern JSON (source of truth)
  - Edits as commands
  - Undo history (snapshots)
- **Views**
  - Chart and editing tools
  - JSON, instructions
  - 3D viewport
- **Workers (background threads)**
  - pattern-core: validate, simulate each size, derive loop graph and edges
  - Derived products: chart layout, instructions, 3D yarn geometry
  - Cached per piece and size; only what an edit touched is recomputed
  - Results transferred back as plain data and typed arrays

- **Main process: everything with operating-system access.** Windows, native menus, file dialogs, reading and writing pattern files, recent files and settings. *Why: Electron's standard split, and the only process allowed to touch the file system.*
- **Preload: a small, typed bridge.** Exposes only the operations the UI needs (files, settings, window actions) through Electron's context bridge. *Why: Keeps the UI's access to the system narrow and explicit.*
- **Renderer: the React UI, sandboxed.** Node integration off, context isolation and sandboxing on, and a strict content security policy. One renderer per pattern window. *Why: Electron's security baseline. All of a pattern's state lives in one renderer, so nothing needs syncing between processes.*
- **Workers: web workers inside the renderer.** They run the engine and all derivations, and serialize the pattern for saving. *Why: Typing in a field or dragging a tool never waits on computation.*

Security details (the exact IPC surface, message validation, the content security policy) are deferred until implementation starts (section 15).

## 5. Technology stack — *Decided*

Confirmed for now. Two choices are to be revisited in their deep dives: the WebGPU renderer's WebGL 2 fallback (3D) and Canvas 2D (chart).

| Area | Choice | Alternative considered | Why |
|---|---|---|---|
| Language | TypeScript, strict mode, everywhere | — | One language across the library, app, workers and website. |
| Workspaces | pnpm workspaces; add Turborepo when builds need caching and ordering | Nx; Bun workspaces | Minimal and standard for a handful of packages. |
| Electron build and packaging | Electron Forge with its Vite plugin | electron-builder | Officially maintained by the Electron project; Vite gives fast reloads. electron-builder's updater is more mature, if needed later. |
| UI | React with Vite | — | Your experience; Vite is the standard React bundler. |
| Document state and undo | Zustand store holding immutable snapshots made with Immer (section 7) | Redux Toolkit | Small API; Immer gives shared-structure snapshots with ordinary-looking edit code. |
| Docked panels | dockview | FlexLayout, rc-dock | Zero-dependency docking with React bindings, floating groups and layout save and restore. |
| 3D | Three.js with its WebGPU renderer (falling back to WebGL 2), through React Three Fiber | Plain Three.js without React bindings | Modern GPU access with a safety net; React Three Fiber fits a React app. |
| Chart rendering | Canvas 2D, drawing only visible cells | SVG; WebGL | Garment charts can have tens of thousands of cells, too many for SVG. |
| Workers | Web workers with Comlink for typed calls | Raw postMessage | Typed request and response without boilerplate. |
| Schemas | TypeBox: TypeScript types and JSON Schema from one definition, for the pattern format and for settings | Zod | A published schema helps other tools and AI agents; one source of truth for types. |
| Settings storage | electron-store, behind a thin wrapper (section 9) | Hand-written store | The common Electron choice; handles file location, safe writes and change events. |
| Testing | Vitest for units; Playwright for the Electron app end to end | Jest | Native to Vite; Playwright drives Electron. |
| Lint and format | Biome | ESLint with Prettier | One fast tool for both. |
| Website | Astro, static output; Starlight for help pages | Next.js static export | Content-first static sites with almost no JavaScript; Starlight is built for docs. |
| CI | GitHub Actions on macOS, Windows and Linux runners | — | Native builds need each operating system. |

## 6. Windows and documents — *Decided*

Implements Requirements area 3 (windows, files and documents).

- **One app process.** A single-instance lock sends files opened from the OS to the running app: through the `second-instance` event on Windows and Linux, and the `open-file` event on macOS, queued until the app is ready. *Why: Standard Electron practice; every window shares one main process.*
- **Already-open files are found by real path.** Files are compared by their real path on disk, so different routes to the same file still count as one. *Why: Opening a file that is already open must focus its window.*
- **One renderer per pattern window.** All of a window's panels live in that renderer. *Why: It keeps a pattern's state in one process.*
- **Open: panels popped out into their own window.** A requirement (Requirements area 3). dockview supports pop-out windows, but in Electron a pop-out may run in its own renderer, so popped-out panels may need the pattern state shared across processes. To settle before building the shell. *Why: It challenges the one-renderer-per-window decision above.*
- **Recent files.** Kept by the app in `state.json`. Also registered with the OS (`app.addRecentDocument`) for the macOS Dock menu and Windows Jump Lists. *Why: Standard behaviour on each platform.*
- **Window title and placement.** On macOS the window represents the file (`setRepresentedFilename`). Window size and position are remembered in `state.json`. *Why: Platform convention.*
- **File association.** Each installer registers the extension: the Info.plist document types on macOS, the installer's file-type entries on Windows, and a MIME type in the `.desktop` file on Linux. *Why: Double-clicking a pattern opens the app.*

## 7. Undo history storage — *Decided*

Implements Requirements area 4 (undo and redo), which holds the model and behaviour.

- **Stored as shared-structure snapshots.** Each step keeps the pattern state after it. Unchanged parts are shared between states, so undo and redo just point at a stored state. Edits are written as Immer recipes. *Why: Measured as the best overall: instant undo and redo, small memory for local edits, and little code. Undo returns the original objects, so rendering caches are reused. See [Addendum 1](#addendum-1).*
- **Escape hatch: hand-written immutable updates.** When one edit is too slow through Immer, it gets a hand-written immutable update that is still a normal snapshot step. *Why: A hand-written rename took about 30 ms against 272 ms through the generic recorder, with no change to the history model. See [Addendum 2](#addendum-2).*
- **Not used: patches, command steps with hand-written undo, replay, CRDTs.** These can be revisited if a need appears. *Why: Each was slower, larger, or more code for our edits. See [Addendum 1](#addendum-1) and [Addendum 2](#addendum-2).*

## 8. Saving — *Decided*

Implements Requirements area 5 (saving).

- **Change detection by reference.** With immutable snapshots, checking whether the pattern changed since the last save is a single reference comparison. *Why: Auto-save only writes when something changed, at no cost.*
- **Saving never blocks the UI.** A worker that already holds the pattern serializes it, and the main process writes the file. Only one save runs at a time. *Why: Large patterns take noticeable time to serialize.*
- **Safe writes.** Write to a temporary file in the same folder, then rename it over the original. *Why: A crash mid-save never leaves a half-written file.*
- **External changes detected by metadata, then content.** By modification time and size, then a content hash. *Why: Some tools touch a file without changing it; the hash avoids false alarms.*
- **Existence check before writing.** If the file is missing at save time, nothing is written. The existence check prevents the safe-write step from quietly recreating the file at its old path. *Why: Moved, renamed or deleted files go to the choose-a-location flow instead.*
- **Default patterns folder from the OS.** `app.getPath("documents")`, plus "Knitting Patterns". *Why: Electron reports the right documents folder on each platform.*
- **Pretty-printed JSON.** 2-space indent, stable key order, trailing newline. *Why: Readable and diffs cleanly in git. Pattern files are small enough.*

## 9. Settings — *Decided*

Implements Requirements area 6 (settings), which also lists the settings known so far.

- **Standard Electron practice.** `settings.json` in the per-user app-data folder (`app.getPath("userData")`). It holds only values the user changed; defaults live in code. *Why: Improved defaults reach everyone who never changed them.*
- **The main process owns settings.** It loads them at startup and is the only writer. Windows read settings and request changes through the preload bridge, and every change is sent to all open windows. *Why: One source of truth across all pattern windows.*
- **One schema defines every setting.** Declared once with TypeBox: key, type, default, limits, category, label and description. The settings window and validation are both generated from it. *Why: Adding a setting is one schema entry, with no new UI code.*
- **electron-store behind a thin wrapper.** electron-store (ESM-only, Electron 30 or later) handles the file location, safe writes and change events. The wrapper keeps three rules. Defaults are not passed to electron-store. Each value is validated on its own on read, so one bad value falls back to its default instead of failing the whole file. Our own versioned migration steps run at load (section 10). *Why: The common Electron library, adapted to our rules. Its built-in migrations are officially unsupported.*
- **Robust loading.** Unknown keys are ignored, and invalid values fall back to their defaults and are logged. A file that is corrupt or has a missing or invalid version is not loaded: it is set aside, an error is shown, and the app runs with default settings. Versions follow section 10. *Why: A bad settings file should never stop the app from starting.*
- **Settings are separate from app state.** Window positions, panel layouts, recent files, the last folder used, and per-pattern state keyed by the file's real path (such as the validation mode; kept for the most recently opened patterns, 100 by default) go in `state.json` and never appear in the settings window. *Why: Settings are deliberate choices; state is remembered automatically.*

## 10. Versioning and migrations — *Decided*

- **One approach for every saved structure.** Pattern files, `settings.json`, `state.json` and any future saved structure. Each is versioned independently. *Why: It is the same problem each time; one approach means one set of rules to learn and test.*
- **An integer version field.** It only ever increases and is separate from the app's own version number. The pattern format already has `"version"` at the top level. *Why: The standard approach; simple to compare and to migrate step by step.*
- **Bump on every format change.** This includes purely additive changes. A step that changes nothing except the number is fine. *Why: Validation is strict, so an older app would reject a new field anyway.*
- **Ordered migration steps.** Small pure functions, each taking version *n* to *n+1*. On load, every step from the file's version up to the current one runs, then the result is validated against the current schema. Steps work on plain JSON, with no frozen copies of old TypeScript types. *Why: Each step is small and testable on its own, and old shapes never need current types.*
- **Migrations must be safe and complete.** Every step keeps all of a pattern's meaning. A change that can't be migrated automatically is a design problem to fix in the data structure, not something to guess at. *Why: Users should never lose information by opening a file.*
- **Tested with a saved example per version.** `v1.json`, `v2.json` and so on. Each must migrate to a valid current pattern with the expected result. *Why: Proves every upgrade path, including the oldest.*
- **Everything that loads goes through it.** Open, Import, and app start-up for settings and state. Pattern upgrades are invisible, and the file is only rewritten after the first real edit (section 8). *Why: One path, no special cases.*
- **Where the code lives.** The pattern migrations, and the small generic helper that runs a chain of steps, live in `pattern-core`. The app reuses that helper for settings and state, with no new package. *Why: `pattern-core` owns the format, and the app already depends on it.*
- **No downgrades.** No saving in an older format. *Why: Not needed; it would double the migration work.*
- **First release is version 1.** The current version 11 reflects design iterations only; development versions get no migrations. *Why: No one has real files yet, so there is nothing to migrate.*

**Newer or missing versions**

| Structure | From a newer app version | Missing or invalid version |
|---|---|---|
| Pattern file | Refused, with a message to update the app. | An error: not a pattern the app can open. |
| `settings.json` | What is understood is used. Unknown keys are kept when writing and the version is never lowered, so upgrading again loses nothing. | An error is shown, the file is set aside, and default settings are used. |
| `state.json` | Discarded; the app starts fresh. | Discarded; the app starts fresh. |
| Library-owned data (for example dockview's layout inside `state.json`) | Not migrated. If it fails to load, it is reset to the default. A failure points to a problem in our state design. |  |

Refusing newer files keeps things simple. Auto-update, part of the deferred distribution topic, is the practical fix. A format identifier such as a `$schema` URL is deferred too, to avoid depending on the JSON ecosystem while the file format may still change.

## 11. Diagnostics — *Decided*

Implements Requirements area 17 (diagnostics).

- **Logs with electron-log.** The de facto Electron logger: main, renderer and preload processes, written to each platform's standard log folder with size-based rotation. Workers forward their logs through their window, since electron-log's IPC transport is not active in web workers. The size cap comes from settings. *Why: Standard, small, and covers every process we have.*
- **Events with a small module of our own.** A typed catalog of named events. Windows and workers send events to the main process through the preload bridge; the main process appends them as JSON Lines to an events file in the app-data folder, dropping the oldest when the size cap is reached. *Why: No popular framework records events locally and shows a dashboard: electron-log is for logs, OpenTelemetry's file format is still in development with no official JavaScript file exporter, and Aptabase sends events to a server.*
- **Running aggregates, kept separately.** As events arrive, the main process updates a small aggregates file (counts per event and day, timing summaries), versioned like other saved structures (section 10). Dropping raw events never changes the aggregates. *Why: The dashboard's long-term totals survive the size cap.*
- **Local crash dumps.** Electron's crash reporter, with uploading turned off. *Why: Built in; nothing leaves the machine.*
- **A diagnostics window.** A single separate window, like settings, that reads the aggregates and recent events through the preload bridge and charts them. *Why: Same pattern as the settings window.*
- **Open to remote transports later.** Sending events off the machine would be a second transport behind the same event API (for example Aptabase, or OpenTelemetry's protocol). *Why: JSON Lines keeps that option open at no cost now.*

## 12. Data flow and computation — *Draft*

The current outline. The workers topic is deferred until there is a prototype to measure (section 15); the store's internal layout is left to implementation.

1. The document store holds the current pattern as immutable data, and the undo history as snapshots (section 7).
2. Every edit comes from a tool action, gesture or field edit and produces a new pattern state: one history step.
3. Workers receive the changes, validate and simulate each size, then derive the chart layout, instructions and 3D geometry. Results are cached per piece and size, so an edit to one piece recomputes only that piece. How workers learn what changed, now that history uses snapshots rather than patches, is open.
4. Views render the derived results. Validation errors carry locations (piece, segment, row) so views can highlight them.
5. Auto-save serializes the pattern in a worker and the main process writes it (section 8).

## 13. 3D rendering — *Draft*

- **Three.js.** Through React Three Fiber, using the WebGPU renderer with its WebGL 2 fallback. *Why: The most established 3D library for the web, high-level enough to start with, and it doesn't cap performance: raw GPU buffers, instancing and custom shaders are available when needed.*

**Proposed approach, to settle in the 3D deep dive**

- Workers compute a compact centerline per stitch (a handful of points); the GPU turns centerlines into yarn tubes, instead of the CPU building millions of triangles.
- Less detail for stitches far from the camera, and nothing for stitches out of view.
- An edit uploads only the changed stitches' centerlines.
- An early performance prototype with a target, such as a sweater's worth of stitches at a smooth frame rate on a mid-range laptop, before building the full viewport. If Three.js's defaults become the limit, custom shaders and buffers let the yarn go lower level without replacing the library.
- Open: building geometry with GPU compute may not work with the WebGL 2 fallback.

## 14. Open topics — *Not started*

Roughly in dependency order: invalid states shape the library's outputs, and the chart and 3D views build on them. Their functional side is decided in the Requirements tab: stitch-level editing (area 11), chart view (13), 3D view (14) and errors and validation (15).

| Topic | What it needs to decide |
|---|---|
| Invalid intermediate states | How the engine handles patterns that don't validate yet: errors with locations, how much can still be computed and rendered, and what each view shows. |
| Chart view | Canvas rendering, and editing through the chart. This is one of the two hardest problems: the chart shows expanded rows and stitches but the JSON is compact (repeats, per-size counts, formulas). Every derived cell needs a link back to the JSON entry that produced it, and tools must decide whether an edit lands on one stitch, every repeat or all sizes. |
| 3D view | The stitch model, yarn geometry on the GPU, level of detail and the performance prototype (section 13). This is the other hardest problem: a sweater can have hundreds of thousands of stitches, rendered in real time. |
| Tools and toolbar | What a tool is (a mode, a parameter panel, the edits it makes), how gestures are captured, and the first set of tools. |

## 15. Deferred topics

Technical topics only. Capabilities that are out of scope or deferred are listed in the Requirements tab.

| Topic | Deferred until |
|---|---|
| Packaging and distribution (code signing, notarization, installers, downloads, updates) | When there is something to distribute |
| Performance budgets and CI benchmarks | After something works |
| Testing strategy | When implementation starts |
| Workers and derived data: what runs in which worker, sending pattern changes to workers, returning results, caching and cross-piece dependencies, dropping outdated work, what to compute first, and what the UI shows while waiting | Until there is a prototype to measure |
| The detailed pattern-core API surface (function signatures, resolved-model data layout) | When implementation starts; the resolved model's layout may be shaped by the workers and 3D topics |
| The app's data store (Zustand store layout, how tools become history steps, view subscriptions) | Implementation detail; decided when implementation starts |
| Security details (IPC surface, message validation, content security policy) | When implementation starts |
| A format identifier in pattern files (for example a `$schema` URL) | Until the file format is settled; avoids depending on the JSON ecosystem in case the format changes |

<a id="addendum-1"></a>

## Addendum 1. History storage: approaches compared

The comparison behind the undo history decision (section 7). For each approach: how an edit, an undo and a redo work; how memory grows with history; how latency grows with pattern size and history length; and roughly how much code it takes.

### 1.1 How the numbers were measured

- **Code.** Each approach was written by hand in Node 22 (`bench/history.js`, roughly 250 lines). Immer and Yjs could not be installed in the workspace, so B, C and D use a small copy-on-write and patch recorder that behaves like Immer (one patch per changed value, each with its full path; array inserts recorded index by index). Real Immer works through JavaScript proxies and is probably somewhat slower than these figures for large edits. H (Yjs) is described but not measured.
- **Patterns.** Synthetic garments with one stitch entry per stitch, as a fully charted colorwork pattern would be. That is the worst case: patterns that use repeats are far smaller. Small: 12,000 stitches (0.4 MB of JSON). Medium: 100,000 (3.3 MB). Large: 500,000 (16 MB).
- **Edits.** Four kinds, from tiny to whole-pattern: change one stitch; insert a row near the start of a segment, which shifts every later row; recolor every stitch in one piece; rename a yarn used across the whole pattern.
- **Runs.** One process per approach, size and edit, on a 2-core cloud VM. Up to 1,000 edits, then undo all of them, then redo all of them; every run was checked to return exactly to the start and the end. Times are medians. Memory is the heap retained per history step after garbage collection, so it includes the changed parts of the current document. Readings below a few kilobytes are noise.

### 1.2 The approaches

All of them keep a position `i` in a list of steps. An edit made after undoing first cuts the list at `i`, which discards the redo steps.

#### A. Full copies

```
edit(cmd):  next = deepCopy(states[i])      // copy the whole pattern
            cmd.apply(next)                  // change the copy in place
            states = states[0..i] + [next];  i = i + 1
undo():     i = i - 1                        // the before state is already stored
redo():     i = i + 1
current:    states[i]
```

- **Memory:** one full pattern per step, whatever the edit's size. History grows by steps × pattern size: 100 steps on the large pattern is about 4 GB. A first run of 200 steps on the large pattern didn't finish.
- **Latency:** every edit pays for a full copy, so edit time grows with pattern size, from 6 ms (small) to 330 ms (large) even for one stitch. Undo and redo are instant and don't depend on history length.
- **Code:** the least of all, about 30 lines of history code. Edits change the document in place.

#### B. Shared-structure snapshots

```
edit(cmd):  next = produce(states[i], draft => cmd.apply(draft))
            // copies only each changed object and its ancestors;
            // every other object is shared with the previous state
            states = states[0..i] + [next];  i = i + 1
undo():     i = i - 1
redo():     i = i + 1
current:    states[i]
```

- **Memory:** per step, the changed objects plus copies of their ancestors. Each copied array holds references to the siblings it didn't change. One stitch on the large pattern is about 4 KB (the row, the rows array and the parents above it). An edit that touches everything (a yarn rename) costs about as much as a full copy, 19 MB on the large pattern. History grows with the total size of what the edits touched.
- **Latency:** edits grow with what they touch, not with pattern size: one stitch is under 0.01 ms at every size. Undo and redo are instant and don't depend on history length.
- **Code:** about 50 lines of history code plus Immer. Edits are written as if they changed the document in place, with no undo code. Code must never change a stored state directly; Immer freezes states in development to catch this.

#### C. Recorded patches (Immer-style)

```
edit(cmd):  {next, patches, inverse} = produceWithPatches(current, cmd.apply)
            // patches:  e.g. replace pieces/0/segments/1/rows/7/stitches/3/yarn = "c1"
            // inverse:  the same paths with the old values
            current = next
            log = log[0..i] + [{patches, inverse}];  i = i + 1
undo():     i = i - 1;  current = applyPatches(current, log[i].inverse)
redo():     current = applyPatches(current, log[i].patches);  i = i + 1
```

- **Memory:** only the current document plus patches. One stitch is about 3 KB. Each changed value gets a patch object with its full path, so bulk edits store more than B: 262 MB for the yarn rename on the large pattern, against 19 MB for B. Inserting a row records a replace for every later row, because array patches go index by index. That's 128 KB per insert on the large pattern.
- **Latency:** edits cost B's work plus recording, about 3× B for bulk edits (950 ms against 270 ms for the large rename). Undo and redo apply one step's patches, so they scale with that step's size, not with history length: under 0.01 ms for a stitch, 250 ms for the large rename.
- **Code:** about 80 lines plus Immer with patches turned on. No undo code per edit.

#### D. Own reversible operations

```
operations:  set(path, value)         inverse: set(path, old value)
             insert(path, index, v)   inverse: remove(path, index)
             remove(path, index)      inverse: insert(path, index, old value)
             move(path, from, to)     inverse: move(path, to, from)
edit(cmd):  ops = cmd.toOperations(current)   // every edit is expressed in these operations
            {next, inverseOps} = applyOps(current, ops)
            log = log[0..i] + [{ops, inverseOps}];  i = i + 1
undo():     i = i - 1;  current = applyOps(current, log[i].inverseOps)
redo():     current = applyOps(current, log[i].ops);  i = i + 1
```

- **Memory:** like C, except that inserting, removing or moving an item in an array is one operation. A row insert is under 1 KB instead of 128 KB. Bulk edits match C unless we add coarser operations, for example "replace a whole row" or "rename a slug everywhere", which would make them far smaller.
- **Latency:** like C. Undo and redo scale with the step's size, not history length.
- **Code:** the most for history mechanics: roughly 400–800 lines for the operation set, applying operations, inverses and tests. Every edit has to be written in these operations, or we write our own Immer-like recorder that emits them.

#### E. Diff after the edit

```
edit(cmd):  cmd.apply(doc)                // change the live document in place
            d = diff(shadow, doc)         // compare with a copy of the previous state
            apply(shadow, d)              // bring the copy up to date
            log = log[0..i] + [d];  i = i + 1
undo():     i = i - 1;  applyReverse(doc, log[i]);  applyReverse(shadow, log[i])
redo():     apply(doc, log[i]);  apply(shadow, log[i]);  i = i + 1
```

- **Memory:** two full documents at all times (the live one and its copy) plus the diffs. Diffs are about half of C's patches for bulk edits. A simple diff compares arrays index by index, so inserting a row makes every later row look different: 22.5 MB per insert on the large pattern. Smarter array diffs, which look for the longest common sequence, avoid this but cost more time.
- **Latency:** every edit walks the whole document to find what changed, so even one stitch grows with pattern size, to 100 ms on the large pattern. Undo and redo scale with the step's size. If states were immutable as in B, the diff could skip shared parts, but then it would only be a slower C.
- **Code:** about 100 lines plus a diff library (for example jsondiffpatch). Edits change the document freely, with no undo code.

#### F. Commands with hand-written undo

```
command InsertRow { do(doc):   rows.insert(at, row)
                    undo(doc): rows.remove(at) }
command Recolor   { do(doc):   this.old = current yarn of every stitch;  set every yarn
                    undo(doc): put back this.old }
command Rename    { do(doc):   replace "from" with "to" everywhere
                    undo(doc): replace "to" with "from" everywhere }   // safe only because "to" was unused
edit(cmd):  cmd.do(doc);  log = log[0..i] + [cmd];  i = i + 1
undo():     i = i - 1;  log[i].undo(doc)
redo():     log[i].do(doc);  i = i + 1
```

- **Memory:** whatever each command keeps to undo itself, often the smallest of all. A rename keeps two names, so it's about 0 bytes at any size. A recolor has to keep every old yarn, about 0.9 MB on the large pattern.
- **Latency:** each edit, undo and redo costs about as much as the change itself, which is the lowest measured: the large rename in 89 ms, against 270 ms for B and 950 ms for C. None of it depends on history length.
- **Code:** a small framework of about 50 lines, then an undo for every command, often 10–50 lines each plus tests. This grows with every tool we add. Correctness depends on each undo being right, for example the rename above, which only works if the new name was unused.

#### G. Replay from a checkpoint

```
edit(cmd):  current = cmd.apply(current)         // pure: (state, parameters) -> new state
            log = log[0..n] + [cmd];  n = n + 1
            if n % K == 0:  checkpoints[n] = current
undo():     n = n - 1
            s = checkpoints[largest multiple of K that is <= n]
            for j from that checkpoint to n - 1:  s = log[j].apply(s)
            current = s
redo():     current = log[n].apply(current);  n = n + 1
```

- **Memory:** each command's parameters, which are tiny, plus one shared-structure snapshot every K steps. The smallest history overall. Measured figures are mostly the current document's changed parts.
- **Latency:** edits cost about the same as B. Undo has to replay up to K−1 earlier commands, so its cost depends on which commands were made since the last checkpoint. With tiny edits it's fast (worst case 10 ms with K=50). With bulk edits it's slow: undoing a rename on the large pattern took 1 second, and a run of 49 renames could take about 15 seconds. Without checkpoints (G′), undo grows with history length: with tiny edits on the medium pattern, the longest replay took 2 ms after 1,000 steps and 20 ms after 5,000.
- **Code:** about 120 lines plus Immer. Every command must give exactly the same result every time it is replayed: no clocks, random numbers or reading outside state.

#### H. CRDT document (Yjs) — not measured

```
doc  = Y.Doc whose maps and arrays mirror the pattern
undo = new Y.UndoManager(doc's root)
edit(cmd):  doc.transact(() => cmd.applyToY(doc))   // the manager records each transaction
undo():     undo.undo()   // removes what the step inserted, restores what it deleted
redo():     undo.redo()
```

- **Memory:** Yjs keeps bookkeeping for every insert and delete so it can merge and undo. As far as I know, the content deleted by undoable steps is kept for as long as the undo manager might need it. So memory grows with every edit, including undone ones.
- **Latency:** individual operations are cheap. But the renderers want plain JSON, so we'd either convert after each edit (proportional to pattern size) or keep a plain mirror in step with it.
- **Code:** the most overall. A layer of roughly 300–1,000 lines maps the pattern to and from Yjs types, and every edit is written against the Yjs API. It's only worth it if real-time collaboration becomes a goal.

### 1.3 Measured results on the large pattern

**Edit latency (ms, median)**

| Approach | Change one stitch | Insert a row near the start of a segment | Recolor every stitch in one piece | Rename a yarn used across the pattern |
|---|---|---|---|---|
| A. Full copies | 333 | 361 | 331 | 375 |
| B. Shared-structure snapshots | <0.01 | <0.01 | 48.5 | 272 |
| C. Recorded patches | <0.01 | 0.06 | 135 | 945 |
| D. Own reversible operations | <0.01 | <0.01 | 139 | 954 |
| E. Diff after the edit | 99.7 | 188 | 370 | 559 |
| F. Commands with hand-written undo | <0.01 | 0.12 | 2.5 | 88.5 |
| G. Replay (checkpoint every 50) | <0.01 | <0.01 | 60.3 | 339 |
| G′. Replay (no checkpoints) | <0.01 | <0.01 | 56.1 | 350 |
| H. CRDT (Yjs) | not measured | not measured | not measured | not measured |

**Undo latency (ms, median / worst)**

| Approach | Change one stitch | Insert a row near the start of a segment | Recolor every stitch in one piece | Rename a yarn used across the pattern |
|---|---|---|---|---|
| A. Full copies | <0.01 / 0.06 | <0.01 / 0.07 | <0.01 / 0.07 | <0.01 / 0.07 |
| B. Shared-structure snapshots | <0.01 / 0.09 | <0.01 / 0.09 | <0.01 / 0.06 | <0.01 / 0.07 |
| C. Recorded patches | <0.01 / 0.16 | 0.04 / 0.32 | 45.4 / 80.0 | 249 / 424 |
| D. Own reversible operations | <0.01 / 0.23 | <0.01 / 0.60 | 56.2 / 90.0 | 310 / 595 |
| E. Diff after the edit | <0.01 / 0.10 | 24.3 / 26.6 | 22.5 / 33.2 | 79.4 / 148 |
| F. Commands with hand-written undo | <0.01 / 0.11 | <0.01 / 0.16 | 1.2 / 4.8 | 60.4 / 122 |
| G. Replay (checkpoint every 50) | 0.06 / 10.0 | 0.04 / 6.3 | 236 / 546 | 1,015 / 1,555 |
| G′. Replay (no checkpoints) | 1.5 / 21.1 | 0.26 / 8.8 | 165 / 371 | 851 / 1,533 |
| H. CRDT (Yjs) | not measured | not measured | not measured | not measured |

**Memory per history step**

| Approach | Change one stitch | Insert a row near the start of a segment | Recolor every stitch in one piece | Rename a yarn used across the pattern |
|---|---|---|---|---|
| A. Full copies | 42.2 MB | 42.4 MB | 39.9 MB | 33.0 MB |
| B. Shared-structure snapshots | 4.0 KB | 3.1 KB | 4.6 MB | 19.2 MB |
| C. Recorded patches | 2.9 KB | 128.4 KB | 66.6 MB | 262.3 MB |
| D. Own reversible operations | 2.9 KB | ≈0 | 66.6 MB | 262.3 MB |
| E. Diff after the edit | 2.5 KB | 22.5 MB | 31.0 MB | 128.0 MB |
| F. Commands with hand-written undo | ≈0 | 21.9 KB | 896.0 KB | ≈0 |
| G. Replay (checkpoint every 50) | 2.4 KB | ≈0 | 2.3 MB | 3.2 MB |
| G′. Replay (no checkpoints) | 1.9 KB | ≈0 | 2.3 MB | 3.2 MB |
| H. CRDT (Yjs) | not measured | not measured | not measured | not measured |

**Change one stitch: edit latency by pattern size (ms, median)**

| Approach | small (12k stitches, 0.4 MB) | medium (100k stitches, 3.3 MB) | large (500k stitches, 16 MB) |
|---|---|---|---|
| A. Full copies | 5.5 | 75.3 | 333 |
| B. Shared-structure snapshots | <0.01 | <0.01 | <0.01 |
| C. Recorded patches | <0.01 | <0.01 | <0.01 |
| D. Own reversible operations | <0.01 | <0.01 | <0.01 |
| E. Diff after the edit | 3.0 | 36.8 | 99.7 |
| F. Commands with hand-written undo | <0.01 | <0.01 | <0.01 |
| G. Replay (checkpoint every 50) | <0.01 | <0.01 | <0.01 |
| G′. Replay (no checkpoints) | <0.01 | <0.01 | <0.01 |

Redo latency tracks undo for every approach except G, where redo applies one command forward and is about as fast as an edit. Steps per run: 1,000 stitch edits and 300 row inserts (20 of each for A and E), 10 recolors and 6 renames. Raw results for all sizes are in `bench/results2.json`.

### 1.4 How each grows

| Approach | Memory as history grows | Edit latency as the pattern grows | Undo and redo as history grows | Code volume |
|---|---|---|---|---|
| A. Full copies | Steps × pattern size | Grows with pattern size, for every edit | Constant (instant) | Lowest: about 30 lines |
| B. Shared-structure snapshots | Steps × what each edit touched | Grows with what the edit touches | Constant (instant) | Low: about 50 lines plus Immer |
| C. Recorded patches | Steps × patches per edit (paths make bulk edits large; array inserts produce one patch per later item) | About B's cost, up to 3× | Constant in history length; grows with that step's size | Low: about 80 lines plus Immer |
| D. Own reversible operations | Like C, with small array edits; smaller still with coarse operations | Like C | Like C | High: about 400–800 lines |
| E. Diff after the edit | Two full documents, plus diffs per step | Grows with pattern size, for every edit | Like C | Low to medium: about 100 lines plus a diff library |
| F. Commands with hand-written undo | Steps × what each command keeps (from nothing to per-stitch data) | Grows with what the edit touches; lowest measured | Like C | Grows with every command: an undo for each |
| G. Replay | Smallest: parameters, plus a snapshot every K steps | Like B | Undo grows up to K−1 replays, without checkpoints with full history length; redo like an edit | Low: about 120 lines plus Immer; commands must give identical results on replay |
| H. CRDT (Yjs) | Grows with every edit, undone ones included | Cheap per operation, plus converting to plain JSON | Cheap | Highest: a mapping layer of about 300–1,000 lines |

Approaches can be combined. One example: B's snapshots for undo and redo, with C's patches made at the same moment but not stored, used only to tell workers what changed. Memory would then follow B and edit latency would follow C.

<a id="addendum-2"></a>

## Addendum 2. Combining snapshots with command steps

Supports the escape-hatch decision in section 7. The idea: some history steps carry a small hand-written undo instead of keeping snapshots. Such a step must still return a new state rather than changing one in place, because stored states share objects.

```
step = { kind: "snapshot", before, after }        // references to states
     | { kind: "command",  undo(s), redo(s) }     // functions over states + tiny data

edit(cmd):  next = cmd.apply(current)             // always returns a NEW state
            push cmd.step(current, next);  current = next
undo():     step = history[--i]
            current = step.kind == "snapshot" ? step.before : step.undo(current)
redo():     step = history[i++]
            current = step.kind == "snapshot" ? step.after  : step.redo(current)
```

Measured on the large pattern (500,000 stitches) with six yarn renames in a row:

- **Edit speed.** The speed came from writing the update by hand, not from the command step. A hand-written immutable rename took about 30 ms, against 272 ms through the generic recorder, and that is available inside pure snapshots.
- **Memory.** 38 MB instead of 115 MB, but only for runs of command steps. A state can only be dropped when neither neighbouring step needs it, so a single command step between ordinary steps saves nothing.
- **Undo.** Goes from instant to the cost of an edit (20–40 ms). It also builds new objects: after undoing, 0 of 2,000 rows were the same objects as before, so every rendering cache would rebuild.

**Outcome:** not adopted. Hand-written immutable updates are the escape hatch instead. Command steps remain a possible later option for memory, if one specific edit proves both very large and frequently repeated.

The yarn rename is expensive in any approach because every stitch refers to its yarn by slug, so a rename changes every stitch. That is a property of the format, not of history storage.
