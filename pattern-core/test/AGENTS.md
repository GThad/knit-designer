# pattern-core Test Conventions

## Unit Tests

The principles behind these are in [CODING_CONVENTIONS.md](../../CODING_CONVENTIONS.md) (principles 10 and 11).

- Unit tests are in `unit/`, organized by area as `src/` is.
- The top-level `describe` names the unit under test, a nested `describe` names the given, and
  `it` names the then, in the present tense without "should". Read together they make a sentence.
- A test's body is three parts, separated by blank lines: build the input, make exactly one call to
  the unit, assert. A test that needs two calls is two tests, or one `it.each`.
- Assert on just the part of the output the test's name promises, with full equality on complete
  values, preferably one `toEqual`. No `expect.objectContaining`, `expect.stringContaining`,
  `expect.any` or `expect.arrayContaining`, and no checks of only a length or a flag where the
  value itself can be compared.
- Test data is hardcoded: constants and literals, spread to change a part
  (`{ ...EMPTY, finishing: [{ ...SEAM, inset: 0 }] }`), not functions that build it. A given shared by every test in a
  `describe` may go at the top of that `describe`.
- `it` for one case, `it.each` for a fixed set of cases, with the case in the test's name
  (`"%s"`). No loops inside a test, and no snapshots.
- A unit that accepts or rejects input has one `it` for valid input (a property over valid inputs, with the example files as its `examples`, or an `it.each` where
  no arbitrary generates the inputs) and one `it` for
  each way the input can be wrong, each asserting the issue it expects.
- Inputs that are files are kept as files, in `unit/data/`. Everything else, expected results
  included, is TypeScript.

## Property-Based Tests

- Properties use `it.prop` from `@fast-check/vitest`, in the same files and `describe`s as example
  tests, and follow the unit-test conventions above, except that the given is an arbitrary.
- Arbitraries are test data: they live in `unit/data/`, named for what they generate in plural
  CONSTANT_CASE (`PATTERNS`, `SLUGS`). Functions that make arbitraries are camelCase
  (`withUnknownProperty`). Expected results are written in the test, from the generated input.
- Each way a document can break the pattern format's rules is a property: a valid pattern changed
  in one place, and the one issue `read` reports for that change.
- Properties try 50 inputs per run, set by `fc.configureGlobal` in `unit/setup.ts`.
- Realistic inputs a property should always try, such as the example files, and inputs that once
  broke it, go in its `examples` parameter, not in a test of their own. Examples take the place of
  generated inputs, so a property with examples raises its `numRuns` by their number.
- A failing property prints its seed and shrunk counterexample; passing that `{ seed, path }` as
  the property's parameters replays it.
- The example files are in `unit/data/example-files/`, in the format's own layout, which `write`
  must reproduce byte for byte.
