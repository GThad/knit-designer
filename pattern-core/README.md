# pattern-core

The library for Knit Designer's JSON pattern format.
It reads and writes pattern files, and will hold everything derived from a pattern.

Today it exports:

- `parse`: reads a pattern file's text into a `Pattern`, returning diagnostics instead of throwing.
- `serialize`: writes a `Pattern` back out in the format's stable layout.
- `FORMAT_VERSION` and the `Pattern` type.

It is pure TypeScript: its `src/` can't use Node or DOM APIs, so it runs anywhere, including the
desktop app's renderer. Import it only through its entry point, `src/index.ts`.

Example patterns in the format are in `test/fixtures/examples/`; the unit tests check that each
one parses and serializes back to exactly the same text.
