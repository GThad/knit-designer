# Coding Conventions

How code is written in every project of this repository.

## Contents

- [Design Principles](#design-principles)
  - [1. Organize by Responsibility, at the Narrowest Scope](#1-organize-by-responsibility-at-the-narrowest-scope)
  - [2. Keep What Things Are Apart From What's Done With Them](#2-keep-what-things-are-apart-from-whats-done-with-them)
  - [3. Design Interfaces From the Caller's Side](#3-design-interfaces-from-the-callers-side)
  - [4. State Every Fact Explicitly, Exactly Once](#4-state-every-fact-explicitly-exactly-once)
  - [5. Let Types and Schemas Enforce the Rules](#5-let-types-and-schemas-enforce-the-rules)
  - [6. Surface the Unexpected; Report the Expected Precisely](#6-surface-the-unexpected-report-the-expected-precisely)
  - [7. Abstract Only Real Logic](#7-abstract-only-real-logic)
  - [8. Name in the Domain's Plain Words, One Meaning per Word](#8-name-in-the-domains-plain-words-one-meaning-per-word)
  - [9. Document Behavior at the Code, Not the Decisions Behind It](#9-document-behavior-at-the-code-not-the-decisions-behind-it)
  - [10. Write Tests a Reader Can Verify at a Glance](#10-write-tests-a-reader-can-verify-at-a-glance)
  - [11. Test Your Own Logic, With the Right Kind of Test](#11-test-your-own-logic-with-the-right-kind-of-test)
  - [12. Back Changes With Evidence](#12-back-changes-with-evidence)
- [TypeScript Conventions](#typescript-conventions)
- [Testing Conventions](#testing-conventions)

## Design Principles

Each principle has bad and good examples, set in the app's domain but not taken from its files.

### 1. Organize by Responsibility, at the Narrowest Scope

Directories name what the code in them is for, not what kind of file it is, and none is a flat
folder of everything. Code used by one area lives in that area; code shared by several lives in the
narrowest directory they have in common, in its `utils`. Tests mirror the source's areas, with
shared test data beside them.

Bad:

```text
src/
  types/          # a kind of file: every area's types in one folder
  helpers/        # a kind of file, and a flat folder of unrelated code
  utils.ts        # only reading files uses it, but it sits at the top
  read.ts
  write.ts
  resolve.ts
```

Good:

```text
src/
  file/           # reading and writing pattern files
    model/        # the types reading and writing work with
    read.ts
    write.ts
    utils.ts      # shared by read.ts and write.ts only, so it lives in file/
  resolve/        # working a pattern out on a model of the needles
test/unit/
  file/           # mirrors src/file/
  resolve/        # mirrors src/resolve/
  data/           # test data the areas share
```

### 2. Keep What Things Are Apart From What's Done With Them

Types and models go in their own files, in an area's `model/`, not beside the functions that use
them. A vocabulary, the list of which names exist, is kept apart from its interpretations, what
each name means to some part of the program.

Bad:

```ts
// read.ts
// The type of an issue sits beside the function that reports it, so a
// caller that only shows issues has to import from the reader.
export interface ReadIssue {
	readonly rule: ReadRule;
	readonly message: string;
}

// The vocabulary and one interpretation in one object: the next
// interpretation (how to draw a stitch) has to be added here too.
export const STITCHES = {
	k: { worked: 1, made: 1 },
	k2tog: { worked: 2, made: 1 },
} as const;
```

Good:

```ts
// model/stitches.ts: the vocabulary, only which stitches exist.
export const STITCHES = ["k", "p", "k2tog", "ssk"] as const;
export type Stitch = (typeof STITCHES)[number];

// resolve/counts.ts: one interpretation, beside the code that needs it.
const STITCHES_WORKED: { readonly [S in Stitch]: number } = {
	k: 1,
	p: 1,
	k2tog: 2,
	ssk: 2,
};
```

### 3. Design Interfaces From the Caller's Side

Name a function by what it does for its caller, not by how it does it. Take and return neutral
forms, such as bytes rather than text in a given encoding, and leave IO to the caller. Settings are
arguments, an options object with defaults, not module constants. Export every type the interface
mentions, so callers can name them, but keep private the values those types derive from.

Bad:

```ts
// Named for the mechanism, and does its own IO: a caller with bytes from
// elsewhere (a drop, a test) can't use it.
export async function parsePatternJson(path: string): Promise<Pattern> {
	return JSON.parse(await readFile(path, "utf8"));
}

// A setting as a module constant: no caller can change it.
const ROWS_PER_PAGE = 40;
export function chart(piece: Piece): Chart { … }

// Exported for its type, so callers can depend on the schema itself too.
export const PATTERN_SCHEMA = Type.Cyclic(DEFINITIONS, "pattern");
```

Good:

```ts
// Named for what it does for the caller; takes bytes and does no IO.
export function read(bytes: Uint8Array): ReadResult { … }

// The caller does the IO.
const result = read(await readFile(path));

// A setting as an argument, with a default.
export interface ChartOptions {
	readonly rowsPerPage: number;
}
const DEFAULT_CHART_OPTIONS: ChartOptions = { rowsPerPage: 40 };
export function chart(piece: Piece, options: Partial<ChartOptions> = {}): Chart { … }

// The type is exported; the schema it comes from stays private.
const PATTERN_SCHEMA = Type.Cyclic(DEFINITIONS, "pattern");
export type Pattern = Static<typeof PATTERN_SCHEMA>;
```

### 4. State Every Fact Explicitly, Exactly Once

Domain objects have no optional properties: data states its defaults (`""`, `[]`, `false`), with
`null` only where no plain value fits, and nothing is inherited from a parent. Remove properties
that nothing reads or that can be inferred from others. A record that is a set records each thing
once, even if the process that builds it comes back to it. A fragment that repeats is defined once,
as a named constant.

Bad:

```ts
interface Segment {
	// Optional: a missing label means "no label", which every reader has to know.
	readonly label?: string;
	// Inherited: when missing, it's the piece's yarn.
	readonly yarn?: string;
	readonly rows: readonly Row[];
	// Inferable from rows, and free to disagree with them.
	readonly rowCount: number;
}

// One entry per time a yarn is worked: a yarn in a repeat is listed again
// on every repeat.
yarnsUsed.push(row.yarn);

// The same fragment written out in every schema.
const ROW = Type.Object({ … }, { additionalProperties: false });
const SEGMENT = Type.Object({ … }, { additionalProperties: false });
```

Good:

```ts
interface Segment {
	// "" when the segment has no label.
	readonly label: string;
	// Stated on every segment, even when it's the same as its piece's.
	readonly yarn: string;
	// The row count is rows.length.
	readonly rows: readonly Row[];
	// null only because no number means "never": the yarn is carried to the end.
	readonly cutAfterRow: number | null;
}

// A set: each yarn once, however often it's worked.
yarnsUsed.add(row.yarn);

// Defined once, used by every schema.
const CLOSED = { additionalProperties: false } as const;
const ROW = Type.Object({ … }, CLOSED);
const SEGMENT = Type.Object({ … }, CLOSED);
```

### 5. Let Types and Schemas Enforce the Rules

A closed vocabulary is listed once, its type derived from the list, and any table over it typed by
it, so a missing entry is a compile error. A fixed number of values is a tuple, not an array. A
union of objects is discriminated: each variant has a tag of its own, and code tells variants apart
by switching on the tag, with a `default` that checks the switch is exhaustive, so a new variant is
a compile error wherever it isn't handled. A union may also hold one primitive, such as a number,
told apart by `typeof` before the switch. Each kind of problem is its own type, with a closed list
of the rules it can break. Runtime schemas are
for trust boundaries only (files, IPC, the network, caches), with one definition giving both the
schema and the type; what the program builds itself has plain types.

Bad:

```ts
// The type is written out separately from the list, and the table is keyed
// by string: a new stitch added to the list but not the table compiles fine.
const STITCHES = ["k", "p", "k2tog"];
type Stitch = "k" | "p" | "k2tog";
const SYMBOLS: Record<string, string> = { k: " ", p: "•" };

// A position is any number of numbers.
readonly position: number[];

// Variants told apart by which key they have: a new variant compiles fine
// unhandled, and falls into whichever branch comes last.
type Operation = { readonly stitch: Stitch } | { readonly repeat: readonly Operation[] };
if ("repeat" in operation) { … } else { … }

// A problem is any string: the caller can't tell one kind from another.
readonly issues: readonly string[];

// Validates what the program just built itself, against a schema.
const piece = buildPiece(segments);
if (!Value.Check(PIECE_SCHEMA, piece)) throw new Error("bad piece");
```

Good:

```ts
// Listed once, the type derived, the table typed by it: leaving out "k2tog"
// is a compile error.
const STITCHES = ["k", "p", "k2tog"] as const;
type Stitch = (typeof STITCHES)[number];
const SYMBOLS: { readonly [S in Stitch]: string } = { k: " ", p: "•", k2tog: "/" };

// Exactly a row and a column.
readonly position: readonly [row: number, column: number];

// Each variant tagged, and a switch on the tag: leaving a variant out is a
// compile error.
type Operation =
	| { readonly type: "work"; readonly stitch: Stitch }
	| { readonly type: "repeat"; readonly operations: readonly Operation[] };
switch (operation.type) {
	case "work": …
	case "repeat": …
	default:
		return operation satisfies never;
}

// Each kind of problem its own type, with a closed list of rules.
const READ_RULES = ["syntax/encoding", "syntax/json", "format/shape"] as const;
interface ReadIssue {
	readonly rule: (typeof READ_RULES)[number];
	readonly message: string;
	readonly path: string;
}

// A schema only where data comes from outside: the file being read.
// The program's own values have plain types and aren't checked again.
const piece: Piece = buildPiece(segments);
```

### 6. Surface the Unexpected; Report the Expected Precisely

Catch only the errors a function is documented to throw, and rethrow the rest, so a bug isn't
reported as bad input. Don't write branches for cases that can't happen. Report the mistake actually
made, once, where it was made, saying how to fix it, not every way the input fails; for a union,
work out which variant was meant and report only its issues. Where a known limitation would give
valid input a wrong result, report it rather than guess.

Bad:

```ts
// Catches everything, so a bug in the code below becomes a "JSON issue".
try {
	value = JSON.parse(text);
	pattern = normalize(value);
} catch {
	return { ok: false, issues: [{ rule: "syntax/json", message: "Invalid JSON", path: "" }] };
}

// An impossible case: the type already says stitch is one of STITCHES.
if (!STITCHES.includes(stitch)) throw new Error("unknown stitch");

// An operation meant as { type: "work", stitch, times } with times: 0 gets an issue for
// every variant of the union it doesn't match, none of them pointing at times:
//   "/rows/3/operations/0: must have property repeat"
//   "/rows/3/operations/0: must have property cut"
//   "/rows/3/operations/0/times: must be >= 1"

// A short row that turns mid-row can't be charted yet; drawing it as a full
// row gives a chart that looks right and is wrong.
```

Good:

```ts
// Only JSON.parse's documented SyntaxError is a JSON issue; anything else is
// rethrown.
try {
	value = JSON.parse(text);
} catch (error) {
	if (!(error instanceof SyntaxError)) throw error;
	return { ok: false, issues: [{ rule: "syntax/json", message: error.message, path: "" }] };
}

// Its type is "work", so it's meant as a stitch operation; only that
// variant's issue is reported, where the mistake is:
//   "/rows/3/operations/0/times: a stitch is worked at least once; got 0"

// The limitation is reported, not hidden:
//   { rule: "chart/short-row", message: "Short rows that turn mid-row can't be charted yet", … }
```

### 7. Abstract Only Real Logic

A helper holds a calculation, a decision, a loop or a rule several places share; one that only
builds an object is written out where it's used. A function with no arguments that always returns
the same value is a constant. Don't wrap a library call to name a type the library already exports,
or wrap a result for the caller to unwrap at once; inline it. Limit complexity, not length: a long,
flat function beats layers of small ones.

Bad:

```ts
// Only builds an object.
function readIssue(rule: ReadRule, message: string, path: string): ReadIssue {
	return { rule, message, path };
}

// No arguments, same value every time.
function emptyPiece(): Piece {
	return { slug: "", label: "", segments: [] };
}

// Names a type TypeBox already exports.
type PatternSchema = ReturnType<typeof Type.Cyclic<typeof DEFINITIONS, "pattern">>;

// Wraps its result for read() to unwrap on the next line.
function decode(bytes: Uint8Array): { ok: true; text: string } | { ok: false; issue: ReadIssue } { … }
const decoded = decode(bytes);
if (!decoded.ok) return { ok: false, issues: [decoded.issue] };
```

Good:

```ts
// The object, written out where it's used.
return { ok: false, issues: [{ rule: "syntax/encoding", message, path: "" }] };

// A constant.
const EMPTY_PIECE: Piece = { slug: "", label: "", segments: [] };

// The library's own type.
const PATTERN_SCHEMA: TCyclic<typeof DEFINITIONS, "pattern"> = Type.Cyclic(DEFINITIONS, "pattern");

// A helper that holds real logic, shared by the resolver and the chart.
function stitchesWorked(row: Row): number {
	return row.operations.reduce((total, { stitch, times }) => total + STITCHES_WORKED[stitch] * times, 0);
}
```

### 8. Name in the Domain's Plain Words, One Meaning per Word

Use the word a knitter would reach for first, and the ecosystem's settled term over jargon
("issue", not "diagnostic"). Each word has one meaning across the code, and a name fits every case
it covers. Follow the domain's standard abbreviations.

Bad:

```ts
// Compiler jargon for what users call issues.
readonly diagnostics: readonly Diagnostic[];

// "row" means a knitted row here and a line of the chart elsewhere.
const rows = chart.lines.map(drawLine);

// Named for one case it covers: picked-up stitches are counted too.
const castOnCount = segment.type === "pickUp" ? pickedUp : castOn;

// Spelled out where knitters abbreviate.
type Stitch = "knit" | "purl" | "knitTwoTogether";
```

Good:

```ts
readonly issues: readonly ReadIssue[];

// A row is always a knitted row; the chart has lines.
const lines = chart.lines.map(drawLine);

// Fits both cases.
const startingStitches = segment.type === "pickUp" ? pickedUp : castOn;

// The Craft Yarn Council's abbreviations.
type Stitch = "k" | "p" | "k2tog";
```

### 9. Document Behavior at the Code, Not the Decisions Behind It

Every export has a short doc comment on its behavior and assumptions, which doesn't restate its
types. Add remarks only for what the signature doesn't show, and link to references. Code comments
explain the code below them, not the design decisions behind it or the reasons for them.

Bad:

```ts
/**
 * Reads.
 *
 * @param bytes - A Uint8Array.
 * @returns A ReadResult.
 */
export function read(bytes: Uint8Array): ReadResult { … }

// We compile the validator at import rather than lazily: we measured both,
// and decided that CSP isn't a concern because the app ships its own page.
const PATTERN_VALIDATOR = Compile(PATTERN_SCHEMA);
```

Good:

```ts
/**
 * Reads a pattern file's bytes into a pattern, or says why it can't.
 *
 * @remarks
 * Never throws for bad input: every problem with the file is an issue in the
 * result. See the {@link https://www.rfc-editor.org/rfc/rfc6901 | JSON Pointer}
 * spec for issues' paths.
 */
export function read(bytes: Uint8Array): ReadResult { … }

// Compiled once, when this module loads.
const PATTERN_VALIDATOR = Compile(PATTERN_SCHEMA);
```

### 10. Write Tests a Reader Can Verify at a Glance

A test has three parts: a given (the situation), a when (the one action under test) and a then
(what comes of it). Everything the then depends on is in the test, so a reader can check it without
running it or opening another file: hardcoded data, one call, and an assertion on the whole
expected value.

Bad:

```ts
describe("read", () => {
	// Doesn't say what the input is, or what should come of it.
	it("should work", () => {
		// Built by a function: the reader has to go and read it to know the input.
		const bytes = encode(makePattern({ withSeam: true }));
		const result = read(bytes);
		// Partial: passes whatever the rest of the issue says.
		expect(result).toEqual(expect.objectContaining({ ok: false }));
		// A second call, testing something else.
		expect(read(encode(EMPTY)).ok).toBe(true);
	});
});
```

Good:

```ts
describe("read", () => {
	describe("text that isn't JSON", () => {
		it("reports a JSON issue", () => {
			const bytes = new TextEncoder().encode("{ rows: [ }");

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "syntax/json",
						message: "Expected property name at 2",
						path: "",
					},
				],
			});
		});
	});
});
```

### 11. Test Your Own Logic, With the Right Kind of Test

Use an example test for a fact about one input, and a property-based test for what holds for
every input of a kind. Test the code around a library, not the library. Don't test types; the
typecheck does.

Work out each expected value without the code under test's logic: by hand for an example, and for
a property, from a claim about what the code does (such as reading back what it wrote), not how it
does it. An expected value computed by a copy of that logic, in the test or in a helper, agrees
with the code whatever the code does, so the test passes even when both are wrong.

Bad:

```ts
// Tests the JSON library: JSON.parse rejects a trailing comma whatever our code does.
it("rejects a trailing comma", () => {
	expect(() => JSON.parse("[1,]")).toThrow();
});

// Tests a type: if this compiles, the typecheck has already said so.
it("has a readonly stitch", () => {
	expectTypeOf<Operation>().toHaveProperty("stitch");
});

// One hand-picked pattern for a claim about every pattern.
it("reads a pattern back as written", () => {
	expect(read(write(SCARF))).toEqual({ ok: true, pattern: SCARF });
});

// Computes the expected value the way stitchesWorked does: a mistake in that logic is in both,
// and the test still passes.
it.prop([ROWS])("counts the stitches a row works", (row) => {
	const expected = row.operations.reduce(
		(sum, { stitch, times }) => sum + STITCHES_WORKED[stitch] * times,
		0,
	);

	const worked = stitchesWorked(row);

	expect(worked).toEqual(expected);
});
```

Good:

```ts
// Our logic around the library: the issue read reports for what JSON.parse rejects.
it("reports a JSON issue", () => { … });

// A claim about every pattern, as a property over generated patterns. It says what read and
// write do together, not how.
it.prop([PATTERNS])("reads a pattern back as written", (pattern) => {
	const bytes = write(pattern);

	const result = read(bytes);

	expect(result).toEqual({ ok: true, pattern });
});

// A fact about one input in particular, as an example, with its expected value worked out by
// hand.
it("works two stitches for a k2tog", () => {
	const row = { operations: [{ stitch: "k2tog", times: 1 }] };

	const worked = stitchesWorked(row);

	expect(worked).toEqual(2);
});
```

### 12. Back Changes With Evidence

Measure before optimizing, and optimize only for a requirement. Before updating reference data,
such as the example files, show with a before-and-after check what the change leaves unchanged.
Know a tool's behavior before tuning it: keep its defaults, and explain each exception where it's
made.

Bad:

```text
Change: "Compile the validator, since compiled code should be faster."
        No measurement, and no requirement it's for.

Change: "Regenerate the example files for the new seam property."
        Every file is rewritten; nothing shows only the seams changed.

Config: "maxLines": 150
        No comment: nobody can tell later whether it's still needed.
```

Good:

```text
Change: "Opening a pattern must take under a second. The interpreted check takes
        about 800 ms on a 26 KB pattern; the compiled validator takes 0.1 ms, after
        0.5 s to compile once."

Change: "Wrote every example file before and after: only the seam objects differ."

Config: // Flat functions with several cases run past the default of 50 lines
        // without being complex; the complexity rule still guards them.
        "maxLines": 150
```

## TypeScript Conventions

- JSON formats use camelCase for keys and the values they define; author-written slugs are
  kebab-case.
- A vocabulary is an `as const` array, its type `(typeof NAMES)[number]`, and tables over it
  `{ readonly [N in Name]: … }`.
- Models, and whatever a function takes or returns, are `readonly` everywhere. Inside, a function
  may keep mutable state, as long as its caller can't see it: it changes nothing it's given and
  returns nothing it goes on changing.
- Doc comments use TSDoc tags: `@param name -`, `@returns`, `@remarks`, `@typeParam`,
  `@defaultValue`, `{@link}` and `@packageDocumentation`. A module's overview is a `//` comment.

Bad:

```ts
/** Segment types. */
export enum SegmentType { // an enum, not a vocabulary array
	CastOn = "cast_on", // snake_case in the format
	BindOff = "bind_off",
}

interface Segment {
	type: SegmentType; // not readonly
	span: [number, number]; // a mutable tuple
	slug: string; // "Left_Sleeve": an author's slug not in kebab-case
}

/**
 * @param segment the segment   (no hyphen after the name)
 * @return its row count        (@return, not @returns)
 */
```

Good:

```ts
// The segments a piece is knitted in, and how many rows each has.

/** The kinds of segment, each worked its own way. */
export const SEGMENT_TYPES = ["castOn", "pickUp", "pattern", "bindOff"] as const;
export type SegmentType = (typeof SEGMENT_TYPES)[number];

const DEFAULT_ROWS_PER_PAGE = 40;

interface Segment {
	readonly type: SegmentType;
	readonly span: readonly [first: number, last: number];
	/** The author's name for the segment, in kebab-case, such as `left-sleeve-cuff`. */
	readonly slug: string;
}

/**
 * How many rows a segment has once its repeats are worked out.
 *
 * @param segment - The segment to count.
 * @returns The number of rows, counting each repeat of a row repeat.
 */
export function rowCount(segment: Segment): number { … }
```

## Testing Conventions

- Unit tests are in each project's `test/unit/`, organized by area as its `src/` is.
- The top-level `describe` names the unit under test, a nested `describe` names the given, and
  `it` names the then, in the present tense without "should". Read together they make a sentence:
  "read, given text that isn't JSON, reports a JSON issue".
- A unit that accepts or rejects input has one `it` for valid input (an `it.each` over valid
  inputs) and one `it` for each way the input can be wrong, each asserting the issue it expects.
- Avoid asymmetric matchers (`expect.objectContaining`, `expect.any` and the like) unless
  necessary.
- Prefer hardcoded examples. Use property-based testing for generated data.
