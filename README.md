# knit-designer

A local desktop app (Electron + TypeScript) for designing hand-knit garments, built around a
JSON knitting pattern format (currently format version 11).

There's no app code yet. Design documents and a working prototype are in [docs/](docs/):

- [docs/format-spec.md](docs/format-spec.md): the pattern format
- [docs/requirements.md](docs/requirements.md): what the app does
- [docs/architecture.md](docs/architecture.md): how it is built
- [docs/ideas.md](docs/ideas.md): an unfiltered log of ideas
- [docs/examples/](docs/examples/): example patterns in format v11
- [docs/prototype/](docs/prototype/): the interactive design prototype (reference only)

## Workflow

`main` only changes by merging a pull request (squash merge). Work on a feature branch and open a
PR with `gh pr create`. Commits are signed.

GitHub branch protection isn't available on this plan, so git hooks in [.githooks/](.githooks/)
enforce the rule locally: they refuse commits on `main` and pushes to `main`. Turn them on once
per clone:

```sh
git config core.hooksPath .githooks
```
