# pattern-core Test Conventions

## Property-Based Tests

- Properties use `it.prop` from `@fast-check/vitest`, in the same files and `describe`s as example
  tests, and follow the same conventions, except that the given is an arbitrary.
- Arbitraries are test data: they live in `unit/data/`, named for what they generate in plural
  CONSTANT_CASE (`PATTERNS`, `SLUGS`). Functions that make arbitraries are camelCase
  (`withUnknownProperty`). Expected results are written in the test, from the generated input.
- For a unit that accepts or rejects input, the valid-input `it` is a property over valid inputs.
- An example test, for one input in particular, uses Vitest's `it`, in a file without properties:
  fast-check's `it` runs even a test with no arbitraries as a property, as many times as one.
- Each way a document can break the pattern format's rules is a property: a valid pattern changed
  in one place, and the one issue `read` reports for that change.
- Properties try 50 inputs per run, set by `fc.configureGlobal` in `unit/setup.ts`.
- Realistic inputs a property should always try, such as the example files, and inputs that once
  broke it, go in its `examples` parameter, not a test of their own. Examples replace generated
  inputs, so raise `numRuns` by their number.
- A failing property prints its seed and counterexample; pass that `{ seed, path }` as the
  property's parameters to replay it.
