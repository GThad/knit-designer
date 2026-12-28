import { fc } from "@fast-check/vitest";
import {
	type Expression,
	FORMAT_VERSION,
	type Gauge,
	type Operation,
	type OperationTimes,
	type Pattern,
	type RowEntry,
	SEAM_METHODS,
	STITCHES,
} from "../../../src/index.ts";
import {
	LENGTH_UNITS,
	SIDES,
	SLUG_REGEX,
} from "../../../src/model/schema/common.ts";
import {
	GAUGE_QUANTITIES,
	ROUNDING_DIRECTIONS,
} from "../../../src/model/schema/expressions.ts";
import { EDGES } from "../../../src/model/schema/finishing.ts";
import {
	METRIC_NEEDLE_SIZES,
	US_NEEDLE_SIZES,
} from "../../../src/model/schema/pattern.ts";
import { SEGMENT_TYPES } from "../../../src/model/schema/rows.ts";
import { JSON_VALUES } from "./arbitrary-modifiers.ts";
import { type LabelledPattern, labelled, unwrapped } from "./labels.ts";
import { STRINGS } from "./strings.ts";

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
	readonly expression: Expression;
	readonly operationTimes: OperationTimes;
	readonly operation: Operation;
	readonly rowEntry: RowEntry;
	readonly rowTimes: RowTimes;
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
 * stays small enough to read in a failure report.
 */
const ARRAY_CONSTRAINTS = {
	maxLength: 3,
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
const SLUGS = fc.stringMatching(SLUG_REGEX);

const L_SLUGS = labelled("slug", SLUGS);

const L_STRINGS = labelled("text", STRINGS);

const L_FLAGS = labelled("flag", fc.boolean());

/** Any finite number, negative zero included, which write writes as 0. */
const NUMBERS = fc.double({ noNaN: true, noDefaultInfinity: true });

const L_POSITIVE_NUMBERS = labelled(
	"positive number",
	fc.double({
		min: 0,
		minExcluded: true,
		noNaN: true,
		noDefaultInfinity: true,
	}),
);

/** Whole numbers from 1. */
const L_COUNTS = labelled("count", fc.integer({ min: 1 }));

/** Any one of a vocabulary's values. */
function lChoiceOf<Value>(values: readonly Value[]): fc.Arbitrary<Value> {
	return labelled("choice", fc.constantFrom(...values));
}

/** A list of a pattern's, short (`ARRAY_CONSTRAINTS`). */
function lListOf<Value>(items: fc.Arbitrary<Value>): fc.Arbitrary<Value[]> {
	return labelled("list", fc.array(items, ARRAY_CONSTRAINTS));
}

/** A record keyed by slugs, with few keys (`DICTIONARY_CONSTRAINTS`). */
function lRecordOf<Value>(
	entries: fc.Arbitrary<Value>,
): fc.Arbitrary<Record<string, Value>> {
	return labelled(
		"record",
		fc.dictionary(SLUGS, entries, DICTIONARY_CONSTRAINTS),
	);
}

/** An object outside a union, of the properties `model` makes. */
function lObjectOf<Properties>(
	model: {
		readonly [Key in keyof Properties]: fc.Arbitrary<Properties[Key]>;
	},
) {
	return labelled("object", fc.record(model));
}

/** A tuple of two items. */
function lPairOf<Item>(items: fc.Arbitrary<Item>): fc.Arbitrary<[Item, Item]> {
	return labelled("pair", fc.tuple(items, items));
}

const L_DEFINITIONS = lObjectOf({ slug: L_SLUGS, label: L_STRINGS });

const L_LENGTHS = lObjectOf({
	value: L_POSITIVE_NUMBERS,
	unit: lChoiceOf(LENGTH_UNITS),
});

const L_NEEDLES: fc.Arbitrary<Gauge["needle"]> = labelled(
	"needle",
	fc.oneof(
		fc.record({ us: lChoiceOf(US_NEEDLE_SIZES) }),
		fc.record({ metric: lChoiceOf(METRIC_NEEDLE_SIZES) }),
	),
);

const L_STRETCH_ENDS = labelled("stretch end", fc.option(SLUGS));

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

// letrec types its arbitraries only for a type with an index signature.
const { expression: L_EXPRESSIONS, rowEntry: L_ROW_ENTRIES } = fc.letrec<
	Recursive & Record<string, unknown>
>((tie) => ({
	expression: labelled(
		"expression",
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
			fc.record({
				round: tie("expression"),
				to: L_POSITIVE_NUMBERS,
				direction: lChoiceOf(ROUNDING_DIRECTIONS),
			}),
		),
	),
	operationTimes: labelled(
		"times",
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			tie("expression"),
			fc.record({ untilRemaining: tie("expression") }),
			fc.record({ untilMarker: L_SLUGS, before: tie("expression") }),
		),
	),
	operation: labelled(
		"operation",
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			L_WORK_STITCHES,
			fc.record({
				repeat: lListOf(tie("operation")),
				times: tie("operationTimes"),
			}),
			fc.record({ pm: L_DEFINITIONS }),
			fc.record({ sm: L_SLUGS }),
			fc.record({ rm: L_SLUGS }),
			fc.record({ clip: L_DEFINITIONS }),
			fc.record({ hold: L_DEFINITIONS, stitches: tie("operationTimes") }),
			fc.record({ resume: L_SLUGS }),
			fc.record({
				pickUp: L_EDGE_STRETCHES,
				with: L_WORK_STITCHES,
				stitches: tie("expression"),
			}),
			fc.record({ catch: L_SLUGS }),
		),
	),
	rowEntry: labelled(
		"row entry",
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			fc.record({ operations: lListOf(tie("operation")), short: L_FLAGS }),
			fc.record({
				repeat: lListOf(tie("rowEntry")),
				times: tie("rowTimes"),
			}),
			fc.record({ cut: L_SLUGS }),
		),
	),
	rowTimes: labelled(
		"times",
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			tie("expression"),
			fc.record({ untilStitches: tie("expression") }),
		),
	),
}));

/**
 * Any pattern the format allows, with its values labelled, and where in it
 * each value of a kind is.
 */
export const L_PATTERNS: fc.Arbitrary<LabelledPattern> = fc
	.record({
		version: fc.constant(FORMAT_VERSION),
		slug: L_SLUGS,
		label: L_STRINGS,
		description: L_STRINGS,
		sizes: lListOf(
			lObjectOf({
				slug: L_SLUGS,
				label: L_STRINGS,
				measurements: lRecordOf(L_LENGTHS),
			}),
		),
		gauges: lListOf(
			lObjectOf({
				slug: L_SLUGS,
				label: L_STRINGS,
				needle: L_NEEDLES,
				stitches: L_POSITIVE_NUMBERS,
				width: L_LENGTHS,
				rows: L_POSITIVE_NUMBERS,
				height: L_LENGTHS,
			}),
		),
		measurements: lListOf(L_DEFINITIONS),
		formulas: lListOf(
			lObjectOf({ slug: L_SLUGS, label: L_STRINGS, expression: L_EXPRESSIONS }),
		),
		construction: labelled("constant", fc.constant("flat")),
		yarns: lListOf(
			lObjectOf({ slug: L_SLUGS, label: L_STRINGS, color: L_STRINGS }),
		),
		pieces: lListOf(
			lObjectOf({
				slug: L_SLUGS,
				label: L_STRINGS,
				firstRow: lChoiceOf(SIDES),
				segments: lListOf(
					lObjectOf({
						type: lChoiceOf(SEGMENT_TYPES),
						slug: L_SLUGS,
						label: L_STRINGS,
						rows: lListOf(L_ROW_ENTRIES),
					}),
				),
			}),
		),
		finishing: lListOf(
			lObjectOf({
				seam: lPairOf(L_EDGE_STRETCHES),
				yarn: L_SLUGS,
				method: lChoiceOf(SEAM_METHODS),
				inset: L_COUNTS,
			}),
		),
	})
	.map(unwrapped);

/** Any pattern the format allows, with every object's keys in schema order. */
export const PATTERNS: fc.Arbitrary<Pattern> = L_PATTERNS.map(
	({ pattern }) => pattern,
);

/** Format versions other than this library's: any JSON value but it. */
export const OTHER_VERSIONS = JSON_VALUES.filter(
	(value) => value !== FORMAT_VERSION,
);

export { NUMBERS };
