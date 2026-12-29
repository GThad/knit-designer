import { fc } from "@fast-check/vitest";
import {
	INDENTS as ALLOWED_INDENTS,
	type Count,
	type Expression,
	FORMAT_VERSION,
	type Indent,
	type Operation,
	type OperationTimes,
	type Pattern,
	type RowEntry,
	SEAM_METHODS,
	STITCHES,
} from "../../../../src/index.ts";
import {
	LENGTH_UNITS,
	MAX_AMOUNT,
	MAX_LABEL_LENGTH,
	MAX_SLUG_LENGTH,
	MIN_AMOUNT,
	SIDES,
	SLUG_REGEX,
} from "../../../../src/model/schema/common.ts";
import {
	GAUGE_QUANTITIES,
	MAX_EXPRESSION_NUMBER,
	ROUNDING_DIRECTIONS,
} from "../../../../src/model/schema/expressions.ts";
import {
	EDGES,
	MAX_SEAM_INSET,
} from "../../../../src/model/schema/finishing.ts";
import {
	MAX_DESCRIPTION_LENGTH,
	METRIC_NEEDLE_SIZES,
	US_NEEDLE_SIZES,
} from "../../../../src/model/schema/pattern.ts";
import { SEGMENT_TYPES } from "../../../../src/model/schema/rows.ts";
import { JSON_VALUES } from "./json.ts";
import {
	type Labelled,
	type LabelledPattern,
	labelled,
	unwrapped,
} from "./labels.ts";
import { withUniqueSlugs } from "./slugs.ts";
import { stringsUpTo } from "./strings.ts";

// Arbitraries: generators of test data for property-based tests. PATTERNS
// generates any pattern the format allows, with every object's keys in schema
// order, so each arbitrary below lists its keys in the order the schema does.
// Each value is labelled with its kind (labels.ts), which L_PATTERNS
// keeps, for tests that change a value of a kind wherever it is. An
// arbitrary that labels its values is named with `L_` (`L_SLUGS`), and a
// function that makes one with `l` (`lListOf`); one without has the plain
// name (`SLUGS`).

type RowTimes = Extract<RowEntry, { repeat: unknown }>["times"];

/** The arbitraries that refer to each other: expressions, operations and row entries contain themselves. */
interface Recursive {
	readonly expression: Labelled<Expression>;
	readonly count: Labelled<Count>;
	readonly positiveCount: Labelled<Count>;
	readonly operationTimes: Labelled<OperationTimes>;
	readonly heldStitches: Labelled<OperationTimes>;
	readonly operation: Labelled<Operation>;
	readonly rowEntry: Labelled<RowEntry>;
	readonly rowTimes: Labelled<RowTimes>;
}

/**
 * The depth identifier every recursive value's `fc.oneof` and `fc.array`
 * share, so they count one depth between them and a pattern's nesting stays
 * shallow.
 */
const DEPTH_IDENTIFIER = "pattern";

/**
 * The constraints of `fc.oneof` for recursive values: the deeper a value is,
 * the more often it is the union's first variant, which doesn't recurse, and
 * from depth 4 always is, so generating a value always ends.
 */
const RECURSIVE_ONEOF_CONSTRAINTS = {
	depthIdentifier: DEPTH_IDENTIFIER,
	depthSize: "small",
	maxDepth: 4,
} as const satisfies fc.OneOfConstraints;

/**
 * The constraints of `fc.array` for a pattern's lists: short, so a pattern
 * stays small enough to read in a failure report, so none is as long as the
 * format allows.
 */
const ARRAY_CONSTRAINTS = {
	maxLength: 3,
} as const satisfies fc.ArrayConstraints;

/**
 * The constraints of `fc.array` for the lists inside recursive values, a
 * repeat's and a row's: short, and counting a depth with the recursive
 * values' `fc.oneof`. Only these count one: the lists a row is in count none,
 * or a row's operations would start at the depth where every `fc.oneof` gives
 * its first variant.
 */
const RECURSIVE_ARRAY_CONSTRAINTS = {
	...ARRAY_CONSTRAINTS,
	depthIdentifier: DEPTH_IDENTIFIER,
} as const satisfies fc.ArrayConstraints;

/**
 * The constraints of `fc.dictionary` for a pattern's records: few keys, and
 * plain objects, as JSON.parse makes them.
 */
const DICTIONARY_CONSTRAINTS = {
	maxKeys: 3,
	noNullPrototype: true,
} as const satisfies fc.DictionaryConstraints;

/**
 * Slugs without a label: a record's keys, which can't hold one, and a
 * stretch's ends, a slug or null, whose own kind says so.
 */
const SLUGS = fc.oneof(
	fc
		.stringMatching(SLUG_REGEX)
		.filter((slug) => slug.length <= MAX_SLUG_LENGTH),
	fc.constant("a".repeat(MAX_SLUG_LENGTH)),
);

const L_SLUGS = labelled(SLUGS, "slug");

/** Labels, and yarns' colors, which are text like them. */
const LABELS = stringsUpTo(MAX_LABEL_LENGTH);

const L_LABELS = labelled(LABELS, "label");

const DESCRIPTIONS = stringsUpTo(MAX_DESCRIPTION_LENGTH);

const L_DESCRIPTIONS = labelled(DESCRIPTIONS, "description");

const FLAGS = fc.boolean();

const L_FLAGS = labelled(FLAGS, "flag");

/**
 * Numbers an expression can be, negative zero included, which write writes
 * as 0.
 */
const NUMBERS = fc.double({
	min: -MAX_EXPRESSION_NUMBER,
	max: MAX_EXPRESSION_NUMBER,
	noNaN: true,
});

/**
 * Whole numbers a count can be, from `min`, negative zero included where 0
 * is, which write writes as 0.
 */
function wholeNumbersFrom(min: number): fc.Arbitrary<number> {
	const wholeNumbers = fc.integer({ min, max: MAX_EXPRESSION_NUMBER });
	if (min > 0) {
		return wholeNumbers;
	}
	return fc.oneof(wholeNumbers, fc.constant(-0));
}

/** Lengths' values. */
const AMOUNTS = fc.double({ min: MIN_AMOUNT, max: MAX_AMOUNT, noNaN: true });

const L_AMOUNTS = labelled(AMOUNTS, "amount");

/** Gauges' stitches and rows. */
const GAUGE_COUNTS = fc.double({ min: 1, max: MAX_AMOUNT, noNaN: true });

const L_GAUGE_COUNTS = labelled(GAUGE_COUNTS, "gauge-count");

/** The multiples `round` rounds to. */
const MULTIPLES = fc.integer({ min: 1, max: MAX_AMOUNT });

const L_MULTIPLES = labelled(MULTIPLES, "multiple");

/** How far in seams are sewn. */
const INSETS = fc.integer({ min: 1, max: MAX_SEAM_INSET });

const L_INSETS = labelled(INSETS, "inset");

/** Any one of a vocabulary's values. */
function lChoiceOf<Value>(values: readonly Value[]) {
	return labelled(fc.constantFrom(...values), "choice");
}

/** A list of a pattern's parts, short (`ARRAY_CONSTRAINTS`). */
function lListOf<Value>(items: fc.Arbitrary<Value>) {
	return labelled(fc.array(items, ARRAY_CONSTRAINTS), "list");
}

/** A list of instructions, short (`ARRAY_CONSTRAINTS`). */
function lInstructionListOf<Value>(items: fc.Arbitrary<Value>) {
	return labelled(fc.array(items, ARRAY_CONSTRAINTS), "instruction-list");
}

/**
 * A list of instructions inside a recursive value, short
 * (`RECURSIVE_ARRAY_CONSTRAINTS`).
 */
function lRecursiveInstructionListOf<Value>(items: fc.Arbitrary<Value>) {
	return labelled(
		fc.array(items, RECURSIVE_ARRAY_CONSTRAINTS),
		"instruction-list",
	);
}

/** A record keyed by slugs, with few keys (`DICTIONARY_CONSTRAINTS`). */
function lRecordOf<Value>(entries: fc.Arbitrary<Value>) {
	return labelled(
		fc.dictionary(SLUGS, entries, DICTIONARY_CONSTRAINTS),
		"record",
	);
}

/** An object outside a union, of the properties `model` makes. */
function lObjectOf<Properties>(
	model: {
		readonly [Key in keyof Properties]: fc.Arbitrary<Properties[Key]>;
	},
) {
	return labelled(fc.record(model), "object");
}

/** A tuple of two items. */
function lPairOf<Item>(items: fc.Arbitrary<Item>) {
	return labelled(fc.tuple(items, items), "pair");
}

/** The one construction the format has. */
const CONSTRUCTIONS = fc.constant("flat");

const L_CONSTRUCTIONS = labelled(CONSTRUCTIONS, "constant");

const L_DEFINITIONS = lObjectOf({ slug: L_SLUGS, label: L_LABELS });

const L_LENGTHS = lObjectOf({
	value: L_AMOUNTS,
	unit: lChoiceOf(LENGTH_UNITS),
});

const L_NEEDLES = labelled(
	fc.oneof(
		fc.record({ us: lChoiceOf(US_NEEDLE_SIZES) }),
		fc.record({ metric: lChoiceOf(METRIC_NEEDLE_SIZES) }),
	),
	"needle",
);

/** A stretch's ends: a marker's slug, or null for the edge's start or end. */
const STRETCH_ENDS = fc.option(SLUGS);

const L_STRETCH_ENDS = labelled(STRETCH_ENDS, "stretch-end");

const L_EDGE_STRETCHES = lObjectOf({
	piece: L_SLUGS,
	edge: lChoiceOf(EDGES),
	from: L_STRETCH_ENDS,
	to: L_STRETCH_ENDS,
	reversed: L_FLAGS,
});

const L_WORK_STITCHES = lObjectOf({
	stitch: lChoiceOf(STITCHES),
	yarn: L_SLUGS,
});

/** Rounding, which an expression and a count alike can be, of any expression. */
function lRounds(tie: fc.LetrecTypedTie<Recursive & Record<string, unknown>>) {
	return fc.record({
		round: tie("expression"),
		to: L_MULTIPLES,
		direction: lChoiceOf(ROUNDING_DIRECTIONS),
	});
}

/**
 * The expressions a count can be besides its number and perSize: arithmetic
 * on counts, and rounding.
 */
function lCountExpressions(
	tie: fc.LetrecTypedTie<Recursive & Record<string, unknown>>,
) {
	return [
		fc.record({ add: lPairOf(tie("count")) }),
		fc.record({ subtract: lPairOf(tie("count")) }),
		fc.record({ multiply: lPairOf(tie("count")) }),
		lRounds(tie),
	] as const;
}

// letrec types its arbitraries only for a type with an index signature.
const { expression: L_EXPRESSIONS, rowEntry: L_ROW_ENTRIES } = fc.letrec<
	Recursive & Record<string, unknown>
>((tie) => ({
	expression: labelled(
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			NUMBERS,
			fc.record({ perSize: lRecordOf(tie("expression")) }),
			fc.record({ formula: L_SLUGS }),
			fc.record({ measurement: L_SLUGS }),
			fc.record({ gauge: L_SLUGS, of: lChoiceOf(GAUGE_QUANTITIES) }),
			fc.record({ add: lPairOf(tie("expression")) }),
			fc.record({ subtract: lPairOf(tie("expression")) }),
			fc.record({ multiply: lPairOf(tie("expression")) }),
			fc.record({ divide: lPairOf(tie("expression")) }),
			lRounds(tie),
		),
		"expression",
	),
	// A count is whole: its number, each size's number in a perSize, and its
	// arithmetic's operands. Any other expression is in it only inside a round.
	count: labelled(
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			wholeNumbersFrom(0),
			fc.record({ perSize: lRecordOf(tie("count")) }),
			...lCountExpressions(tie),
		),
		"count",
	),
	positiveCount: labelled(
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			wholeNumbersFrom(1),
			fc.record({ perSize: lRecordOf(tie("positiveCount")) }),
			...lCountExpressions(tie),
		),
		"positive-count",
	),
	// Times, a repeat's or a hold's, contain no times of their own, only
	// counts, whose union limits the depth, so the times' variants are
	// equally likely at any depth. The same goes for a row repeat's times.
	operationTimes: labelled(
		fc.oneof(
			tie("count"),
			fc.record({ untilRemaining: tie("count") }),
			fc.record({ untilMarker: L_SLUGS, before: tie("count") }),
		),
		"times",
	),
	heldStitches: labelled(
		fc.oneof(
			tie("positiveCount"),
			fc.record({ untilRemaining: tie("count") }),
			fc.record({ untilMarker: L_SLUGS, before: tie("count") }),
		),
		"times",
	),
	operation: labelled(
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			L_WORK_STITCHES,
			fc.record({
				repeat: lRecursiveInstructionListOf(tie("operation")),
				times: tie("operationTimes"),
			}),
			fc.record({ pm: L_DEFINITIONS }),
			fc.record({ sm: L_SLUGS }),
			fc.record({ rm: L_SLUGS }),
			fc.record({ clip: L_DEFINITIONS }),
			fc.record({ hold: L_DEFINITIONS, stitches: tie("heldStitches") }),
			fc.record({ resume: L_SLUGS }),
			fc.record({
				pickUp: L_EDGE_STRETCHES,
				with: L_WORK_STITCHES,
				stitches: tie("positiveCount"),
			}),
			fc.record({ catch: L_SLUGS }),
		),
		"operation",
	),
	rowEntry: labelled(
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			fc.record({
				operations: lRecursiveInstructionListOf(tie("operation")),
				short: L_FLAGS,
			}),
			fc.record({
				repeat: lRecursiveInstructionListOf(tie("rowEntry")),
				times: tie("rowTimes"),
			}),
			fc.record({ cut: L_SLUGS }),
		),
		"row-entry",
	),
	rowTimes: labelled(
		fc.oneof(tie("count"), fc.record({ untilStitches: tie("positiveCount") })),
		"times",
	),
}));

/**
 * Any pattern the format allows, with its values labelled, and where in it
 * each value of a kind is. Its definitions' slugs are unique where the
 * format requires them to be (slugs.ts).
 */
export const L_PATTERNS: fc.Arbitrary<LabelledPattern> = fc
	.record({
		version: fc.constant(FORMAT_VERSION),
		slug: L_SLUGS,
		label: L_LABELS,
		description: L_DESCRIPTIONS,
		sizes: lListOf(
			lObjectOf({
				slug: L_SLUGS,
				label: L_LABELS,
				measurements: lRecordOf(L_LENGTHS),
			}),
		),
		gauges: lListOf(
			lObjectOf({
				slug: L_SLUGS,
				label: L_LABELS,
				needle: L_NEEDLES,
				stitches: L_GAUGE_COUNTS,
				width: L_LENGTHS,
				rows: L_GAUGE_COUNTS,
				height: L_LENGTHS,
			}),
		),
		measurements: lListOf(L_DEFINITIONS),
		formulas: lListOf(
			lObjectOf({ slug: L_SLUGS, label: L_LABELS, expression: L_EXPRESSIONS }),
		),
		construction: L_CONSTRUCTIONS,
		yarns: lListOf(
			lObjectOf({ slug: L_SLUGS, label: L_LABELS, color: L_LABELS }),
		),
		pieces: lListOf(
			lObjectOf({
				slug: L_SLUGS,
				label: L_LABELS,
				firstRow: lChoiceOf(SIDES),
				segments: lListOf(
					lObjectOf({
						type: lChoiceOf(SEGMENT_TYPES),
						slug: L_SLUGS,
						label: L_LABELS,
						rows: lInstructionListOf(L_ROW_ENTRIES),
					}),
				),
			}),
		),
		finishing: lListOf(
			lObjectOf({
				seam: lPairOf(L_EDGE_STRETCHES),
				yarn: L_SLUGS,
				method: lChoiceOf(SEAM_METHODS),
				inset: L_INSETS,
			}),
		),
	})
	.map(unwrapped)
	.map(withUniqueSlugs);

/** Any pattern the format allows, with every object's keys in schema order. */
export const PATTERNS: fc.Arbitrary<Pattern> = L_PATTERNS.map(
	({ pattern }) => pattern,
);

/** Format versions other than this library's: any JSON value but it. */
export const OTHER_VERSIONS = JSON_VALUES.filter(
	(value) => value !== FORMAT_VERSION,
);

/** Any indent write takes: 0 to 10 spaces. */
export const INDENTS: fc.Arbitrary<Indent> = fc.constantFrom(
	...ALLOWED_INDENTS,
);
