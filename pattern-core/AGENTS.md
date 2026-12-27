# pattern-core Conventions

## Public Interface

- `typedoc:check` validates the TypeDoc comments of what `src/index.ts` exports: every export and
  member has a doc comment, every type it mentions is exported, and every `{@link}` resolves.
- A type that derives from a private value, such as `Infer` from `typeof DEFINITIONS`, keeps the
  value private: list the value in `typedoc.jsonc`'s `intentionallyNotExported` instead of
  exporting it.
- TypeDoc reads the code with TypeScript 6 (pinned in the root `.pnpmfile.mjs`), as it doesn't
  support 7 yet. Code that only TypeScript 7 understands fails `typedoc:check`.
