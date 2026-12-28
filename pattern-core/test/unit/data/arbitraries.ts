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
// Each value is labelled with its kind (labels.ts), which LABELLED_PATTERNS
// keeps, for tests that change a value of a kind wherever it is.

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
const UNLABELLED_SLUGS = fc.stringMatching(SLUG_REGEX);

const SLUGS = labelled("slug", UNLABELLED_SLUGS);

const TEXTS = labelled("text", STRINGS);

const FLAGS = labelled("flag", fc.boolean());

/** Any finite number, negative zero included, which write writes as 0. */
const NUMBERS = fc.double({ noNaN: true, noDefaultInfinity: true });

const POSITIVE_NUMBERS = labelled(
	"positive number",
	fc.double({
		min: 0,
		minExcluded: true,
		noNaN: true,
		noDefaultInfinity: true,
	}),
);

/** Whole numbers from 1. */
const COUNTS = labelled("count", fc.integer({ min: 1 }));

/** Any one of a vocabulary's values. */
function choiceOf<Value>(values: readonly Value[]): fc.Arbitrary<Value> {
	return labelled("choice", fc.constantFrom(...values));
}

/** A list of a pattern's, short (`ARRAY_CONSTRAINTS`). */
function listOf<Value>(items: fc.Arbitrary<Value>): fc.Arbitrary<Value[]> {
	return labelled("list", fc.array(items, ARRAY_CONSTRAINTS));
}

/** A record keyed by slugs, with few keys (`DICTIONARY_CONSTRAINTS`). */
function recordOf<Value>(
	entries: fc.Arbitrary<Value>,
): fc.Arbitrary<Record<string, Value>> {
	return labelled(
		"record",
		fc.dictionary(UNLABELLED_SLUGS, entries, DICTIONARY_CONSTRAINTS),
	);
}

/** An object outside a union, of the properties `model` makes. */
function objectOf<Properties>(
	model: {
		readonly [Key in keyof Properties]: fc.Arbitrary<Properties[Key]>;
	},
) {
	return labelled("object", fc.record(model));
}

/** A tuple of two items. */
function pairOf<Item>(items: fc.Arbitrary<Item>): fc.Arbitrary<[Item, Item]> {
	return labelled("pair", fc.tuple(items, items));
}

const DEFINITIONS = objectOf({ slug: SLUGS, label: TEXTS });

const LENGTHS = objectOf({
	value: POSITIVE_NUMBERS,
	unit: choiceOf(LENGTH_UNITS),
});

const NEEDLES: fc.Arbitrary<Gauge["needle"]> = labelled(
	"needle",
	fc.oneof(
		fc.record({ us: choiceOf(US_NEEDLE_SIZES) }),
		fc.record({ metric: choiceOf(METRIC_NEEDLE_SIZES) }),
	),
);

const STRETCH_ENDS = labelled("stretch end", fc.option(UNLABELLED_SLUGS));

const EDGE_STRETCHES = objectOf({
	piece: SLUGS,
	edge: choiceOf(EDGES),
	from: STRETCH_ENDS,
	to: STRETCH_ENDS,
	reversed: FLAGS,
});

const WORK_STITCHES = objectOf({
	stitch: choiceOf(STITCHES),
	yarn: SLUGS,
});

// letrec types its arbitraries only for a type with an index signature.
const { expression: EXPRESSIONS, rowEntry: ROW_ENTRIES } = fc.letrec<
	Recursive & Record<string, unknown>
>((tie) => ({
	expression: labelled(
		"expression",
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			NUMBERS,
			fc.record({ perSize: recordOf(tie("expression")) }),
			fc.record({ formula: SLUGS }),
			fc.record({ measurement: SLUGS }),
			fc.record({ gauge: SLUGS, of: choiceOf(GAUGE_QUANTITIES) }),
			fc.record({ add: pairOf(tie("expression")) }),
			fc.record({ subtract: pairOf(tie("expression")) }),
			fc.record({ multiply: pairOf(tie("expression")) }),
			fc.record({ divide: pairOf(tie("expression")) }),
			fc.record({
				round: tie("expression"),
				to: POSITIVE_NUMBERS,
				direction: choiceOf(ROUNDING_DIRECTIONS),
			}),
		),
	),
	operationTimes: labelled(
		"times",
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			tie("expression"),
			fc.record({ untilRemaining: tie("expression") }),
			fc.record({ untilMarker: SLUGS, before: tie("expression") }),
		),
	),
	operation: labelled(
		"operation",
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			WORK_STITCHES,
			fc.record({
				repeat: listOf(tie("operation")),
				times: tie("operationTimes"),
			}),
			fc.record({ pm: DEFINITIONS }),
			fc.record({ sm: SLUGS }),
			fc.record({ rm: SLUGS }),
			fc.record({ clip: DEFINITIONS }),
			fc.record({ hold: DEFINITIONS, stitches: tie("operationTimes") }),
			fc.record({ resume: SLUGS }),
			fc.record({
				pickUp: EDGE_STRETCHES,
				with: WORK_STITCHES,
				stitches: tie("expression"),
			}),
			fc.record({ catch: SLUGS }),
		),
	),
	rowEntry: labelled(
		"row entry",
		fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			fc.record({ operations: listOf(tie("operation")), short: FLAGS }),
			fc.record({
				repeat: listOf(tie("rowEntry")),
				times: tie("rowTimes"),
			}),
			fc.record({ cut: SLUGS }),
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
export const LABELLED_PATTERNS: fc.Arbitrary<LabelledPattern> = fc
	.record({
		version: fc.constant(FORMAT_VERSION),
		slug: SLUGS,
		label: TEXTS,
		description: TEXTS,
		sizes: listOf(
			objectOf({
				slug: SLUGS,
				label: TEXTS,
				measurements: recordOf(LENGTHS),
			}),
		),
		gauges: listOf(
			objectOf({
				slug: SLUGS,
				label: TEXTS,
				needle: NEEDLES,
				stitches: POSITIVE_NUMBERS,
				width: LENGTHS,
				rows: POSITIVE_NUMBERS,
				height: LENGTHS,
			}),
		),
		measurements: listOf(DEFINITIONS),
		formulas: listOf(
			objectOf({ slug: SLUGS, label: TEXTS, expression: EXPRESSIONS }),
		),
		construction: labelled("constant", fc.constant("flat")),
		yarns: listOf(objectOf({ slug: SLUGS, label: TEXTS, color: TEXTS })),
		pieces: listOf(
			objectOf({
				slug: SLUGS,
				label: TEXTS,
				firstRow: choiceOf(SIDES),
				segments: listOf(
					objectOf({
						type: choiceOf(SEGMENT_TYPES),
						slug: SLUGS,
						label: TEXTS,
						rows: listOf(ROW_ENTRIES),
					}),
				),
			}),
		),
		finishing: listOf(
			objectOf({
				seam: pairOf(EDGE_STRETCHES),
				yarn: SLUGS,
				method: choiceOf(SEAM_METHODS),
				inset: COUNTS,
			}),
		),
	})
	.map(unwrapped);

/** Any pattern the format allows, with every object's keys in schema order. */
export const PATTERNS: fc.Arbitrary<Pattern> = LABELLED_PATTERNS.map(
	({ pattern }) => pattern,
);

/** Format versions other than this library's: any JSON value but it. */
export const OTHER_VERSIONS = JSON_VALUES.filter(
	(value) => value !== FORMAT_VERSION,
);

export { NUMBERS };
