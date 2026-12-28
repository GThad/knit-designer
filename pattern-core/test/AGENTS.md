# pattern-core Test Conventions

## Example Files

- An example file is a realistic pattern: one a knitter would make, at a real size, in real
  yarn. Cover a feature of the format with generated data, not with an example file made for it.
- Its stitch and row counts match its gauge and the finished size its description gives, and
  its description says what it is to a knitter, not what a test checks.
- Name it for what it is, its fabric and its yarn weight: `scarf-seed-aran`,
  `gauge-swatch-2x2-rib-fingering`.
- Check its counts by hand before relying on them as expected results.

## Property-Based Tests

- Properties use `it.prop` from `@fast-check/vitest`, in the same files and `describe`s as example
  tests, and follow the same conventions, except that the given is an arbitrary.
- Arbitraries are test data: they live in `unit/data/`, named for what they generate in plural
  CONSTANT_CASE (`PATTERNS`, `SLUGS`). Functions that make arbitraries are camelCase
  (`withUnknownProperty`). Expected results are written in the test, from the generated input.
- For a unit that accepts or rejects input, the valid-input `it` is a property over valid inputs.
- Each way a document can break the pattern format's rules is a property: a valid pattern changed
  in one place, and the one issue `read` reports for that change.
- Properties try 50 inputs per run, set by `fc.configureGlobal` in `unit/setup.ts`.
- Realistic inputs a property should always try, such as the example files, and inputs that once
  broke it, go in its `examples` parameter, not a test of their own. Examples replace generated
  inputs, so raise `numRuns` by their number.
- A failing property prints its seed and counterexample; pass that `{ seed, path }` as the
  property's parameters to replay it.
