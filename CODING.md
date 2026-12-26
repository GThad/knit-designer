# Code conventions

How code is written in this repository, in every project. AGENTS.md lists these principles in
brief; this file has the detail. How tests are written is in [TESTING.md](TESTING.md).

## 1. Organize by responsibility, at the narrowest scope

- Directories name what code is for, not kinds of file. No flat folders.
- Code used by one area lives there; shared code in the narrowest common directory (its `utils`).
- Tests mirror the source's areas; shared test data sits beside them.

## 2. Keep what things are apart from what's done with them

- Types and models in their own files (an area's `model/`), not beside the functions using them.
- A vocabulary (which names exist) apart from its interpretations (what each does).

## 3. Design interfaces from the caller's side

- Name by what it does for the caller: `read`/`write`, not `parse`/`serialize`.
- Take and return neutral forms (bytes, not a given encoding); the caller does IO.
- Settings are arguments (an options object with defaults), not module constants.
- Export every type the interface mentions; keep values that types derive from private. (#82
  will check the first part.)

## 4. State every fact explicitly, exactly once

- No optional properties on domain objects: data states its defaults (`""`, `[]`, `false`).
  `null` only where no plain value fits. Nothing inherited from a parent.
- Remove properties nothing reads or that can be inferred (`count` beside `items`).
- A record that's a set records each thing once, even if the process revisits it.
- Define a repeated fragment once, as a named constant.

## 5. Let types and schemas enforce the rules

- Closed vocabularies: list once, derive the type, type tables by it so gaps are compile errors.
- Fixed arity is a tuple (`[number, number]`), not an array.
- Each kind of problem is its own type with a closed list of rules.
- Runtime schemas only at trust boundaries (files, IPC, network, caches), one definition giving
  schema and type; plain types for what the program builds.

## 6. Surface the unexpected; report the expected precisely

- Catch only documented error types; rethrow the rest. No branches for impossible cases.
- Report the mistake actually made, once, where made, actionably; not every way input fails.
  For a union, work out the intended variant and report only its issues.
- Where a known limitation gives valid input a wrong result, report it; don't guess silently.

## 7. Abstract only real logic

- Helpers must hold a calculation, decision, loop or shared rule; never just build an object.
- A zero-argument function returning the same thing is a constant.
- Don't wrap library calls to name a type the library exports.
- Don't split work into helpers that wrap a result for the caller to unwrap at once; inline them.
- Limit complexity, not length: flat and long beats layered.

## 8. Name in the domain's plain words, one meaning per word

- The word a domain person reaches for first; the ecosystem's settled term over jargon
  ("issue", not "diagnostic").
- One word, one meaning; rename until code reads as the domain is described.
- Names fit every case they cover. Follow the domain's standard abbreviations.

## 9. Document behavior at the code, decisions in the docs

- Every export: a terse doc comment on behavior and assumptions, not restating types. (#82 will
  check that every export has one.)
- Remarks only for what the signature doesn't show. Link references.
- Code comments explain the code below them; design decisions and reasons go in project docs.

## 10. Back changes with evidence

- Measure before optimizing; optimize only for a requirement.
- Before updating reference data, prove what the change leaves unchanged (before/after check).
- Know a tool's behavior before tuning it; keep defaults, and explain exceptions where made.

## TypeScript

- CONSTANT_CASE module constants; camelCase `const` arrow functions. (#81 will check these.)
- JSON formats camelCase in keys and defined values; author-written slugs kebab-case.
- Vocabularies: `as const` array, `(typeof NAMES)[number]`, `{ readonly [N in Name]: … }`.
- `readonly` everywhere in models.
- TSDoc: `@param name -`, `@returns`, `@remarks`, `@typeParam`, `@defaultValue`, `{@link}`,
  `@packageDocumentation`. Module overviews use `//`.
