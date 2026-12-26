# pattern-core Test Conventions

## Property-Based Tests

- Properties use `it.prop` from `@fast-check/vitest`, in the same files and `describe`s as example
  tests, and follow the same conventions, except that the given is an arbitrary.
- Arbitraries are test data: they live in `unit/data/`, named for what they generate in plural
  CONSTANT_CASE (`PATTERNS`, `SLUGS`). Functions that make arbitraries are camelCase
  (`withUnknownProperty`). Expected results are written in the test, from the generated input.
- For a unit that accepts or rejects input, the valid-input `it` is a property over valid inputs,
  with the example files as its `examples`.
- Each way a document can break the pattern format's rules is a property: a valid pattern changed
  in one place, and the one issue `read` reports for that change.
- Properties try 50 inputs per run, set by `fc.configureGlobal` in `unit/setup.ts`.
- Realistic inputs a property should always try, such as the example files, and inputs that once
  broke it, go in its `examples` parameter, not in a test of their own. Examples take the place of
  generated inputs, so a property with examples raises its `numRuns` by their number.
- A failing property prints its seed and shrunk counterexample; passing that `{ seed, path }` as
  the property's parameters replays it.

## Example Files

- The example files are in `unit/data/example-files/`, in the format's own layout, which `write`
  must reproduce byte for byte.
