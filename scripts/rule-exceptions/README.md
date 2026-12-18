# rule-exceptions

Lists every place in the workspace where a rule of the checks is switched off, so reviewers can see
what is exempted and why. It reports only: it never fails.

- Inline: Biome's `biome-ignore`, `biome-ignore-all` and `biome-ignore-start` comments, TypeScript's
  `@ts-expect-error`, `@ts-ignore` and `@ts-nocheck`, and the JSDoc tags that hide an export from
  Knip (`@public`, `@internal`, `@beta`, `@alpha`).
- In `biome.json(c)`: paths excluded with `!` in `files.includes`, and, at the top level and in each
  override, a linter, formatter or assist turned off or a rule group or rule set below `error`.
- In each `tsconfig*.json`: a strictness option set below its strictest value.
- In a Knip config or package.json's `knip` field: `ignore*` and `exclude` entries, and `rules`
  below `error`.

Each entry gives its file and line, grouped by package, with the reason written next to it: the
text after a suppression comment, or the comment directly above a config entry (or above the
override holding it).

The `Checks` workflow runs it in the `repository-root` job and the output stays in the run's log.
Run it locally from the repository root with `pnpm rule-exceptions`. It reads the files git tracks
or would track, except `docs/`.
