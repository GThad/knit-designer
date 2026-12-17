# AGENTS.md

## What it is

A local desktop app (Electron + TypeScript) for designing hand-knit garments, built around the
owner's own JSON knitting pattern format (format v11; the schema will be revisited once the app's
UX is settled). Design docs and a working prototype are in `docs/`:

- `docs/format-spec.md`: the pattern format. `docs/spec.html` is the original page and the source the Markdown was converted from.
- `docs/requirements.md`: what the app does (decided and draft areas)
- `docs/architecture.md`: how it is built (decided and draft sections)
- `docs/ideas.md`: an unfiltered log of ideas, not committed scope
- `docs/examples/*.json`: example patterns in format v11
- `docs/prototype/`: the design prototype. Port its logic; don't ship it (see its README).

## Workflow

Never commit or push to `main`. Work on a feature branch and open a PR; PRs are squash-merged, and
every commit is signed. The local hooks in `.githooks/` enforce this; never bypass them with
`--no-verify`.
