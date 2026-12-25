# docs

Knit Designer's documentation website, built with [Starlight](https://starlight.astro.build/) on
Astro. It isn't deployed anywhere yet; build and view it locally.

It holds the public-facing documentation, in two sections, each a top-level group in the sidebar:

- **User Guide** (`src/content/docs/user/`): how to use the app.
- **Developer Guide** (`src/content/docs/developer/`): the concepts behind the app, and API
  documentation.

Documentation about the codebase itself, such as how a package is laid out or how to run its tools,
stays next to the code in README files, not here.

## Commands

Run these from the repository root:

| Command                                     | What it does                                                    |
| ------------------------------------------- | --------------------------------------------------------------- |
| `pnpm --filter @knit-designer/docs dev`     | Serve the site at `http://localhost:4321`, reloading on changes |
| `pnpm --filter @knit-designer/docs build`   | Build the static site into `dist/`                              |
| `pnpm --filter @knit-designer/docs preview` | Serve the built site from `dist/`                               |

It also has the usual `lint`, `format:check`, `assist:check`, `typecheck` and `knip` scripts.
`typecheck` runs `astro check`, which checks `.astro`, `.ts` and content files.

## Adding a page

Add a Markdown (`.md`) or MDX (`.mdx`) file under `src/content/docs/user/` or
`src/content/docs/developer/`. Its path is its URL, and the sidebar lists it automatically. Each
page needs a `title` in its frontmatter; `sidebar.order` sets its place in the group. The home page
is `src/content/docs/index.mdx`, and the sidebar is configured in `astro.config.ts`.

A subfolder is a group in the sidebar, such as the Developer Guide's Pattern section
(`src/content/docs/developer/pattern/`). Give a new subfolder its own entry, with a label, in
`astro.config.ts`; without one, Starlight labels the group with the folder's name. The Developer
Guide lists its pages explicitly for the same reason, so add a page placed directly in
`developer/` there too.

## Notes

- `typescript` here is 6.x, not the workspace's 7.x: `@astrojs/check` supports only TypeScript 5
  and 6.
- `tsconfig.json` extends both the workspace's `tsconfig.base.json` and Astro's strict config, and
  turns off declaration emit, which Astro's generated content types don't support.
- `sharp` is Astro's image optimizer. It installs prebuilt binaries, so it needs no install script.
- Astro generates its types into `.astro/`, and the build goes to `dist/`. Git ignores both, and
  `pnpm clean` removes them.
- The build warns that the sitemap needs the `site` option: set `site` in `astro.config.ts` when
  the site is deployed.
