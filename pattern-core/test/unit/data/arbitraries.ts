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

// Arbitraries: generators of test data for property-based tests. PATTERNS
// generates any pattern the format allows, with every object's keys in schema
// order, so each arbitrary below lists its keys in the order the schema does.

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

const slug = fc.stringMatching(SLUG_REGEX);

/** Any string, of any Unicode code points. */
const anyString = fc.string({ unit: "binary" });

/**
 * Any finite number. JSON has no negative zero (`JSON.stringify(-0)` is
 * `"0"`), so it is written and read back as zero, and isn't generated.
 */
const number = fc
	.double({ noNaN: true, noDefaultInfinity: true })
	.filter((value) => !Object.is(value, -0));

const positive = fc.double({
	min: 0,
	minExcluded: true,
	noNaN: true,
	noDefaultInfinity: true,
});

const definition = fc.record({ slug, label: anyString });

const length = fc.record({
	value: positive,
	unit: fc.constantFrom(...LENGTH_UNITS),
});

const needle: fc.Arbitrary<Gauge["needle"]> = fc.oneof(
	fc.record({ us: fc.constantFrom(...US_NEEDLE_SIZES) }),
	fc.record({ metric: fc.constantFrom(...METRIC_NEEDLE_SIZES) }),
);

const edgeStretch = fc.record({
	piece: slug,
	edge: fc.constantFrom(...EDGES),
	from: fc.option(slug),
	to: fc.option(slug),
	reversed: fc.boolean(),
});

const workStitch = fc.record({
	stitch: fc.constantFrom(...STITCHES),
	yarn: slug,
});

// letrec types its arbitraries only for a type with an index signature.
const { expression, rowEntry } = fc.letrec<Recursive & Record<string, unknown>>(
	(tie) => ({
		expression: fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			number,
			fc.record({
				perSize: fc.dictionary(slug, tie("expression"), DICTIONARY_CONSTRAINTS),
			}),
			fc.record({ formula: slug }),
			fc.record({ measurement: slug }),
			fc.record({
				gauge: slug,
				of: fc.constantFrom(...GAUGE_QUANTITIES),
			}),
			fc.record({ add: fc.tuple(tie("expression"), tie("expression")) }),
			fc.record({ subtract: fc.tuple(tie("expression"), tie("expression")) }),
			fc.record({ multiply: fc.tuple(tie("expression"), tie("expression")) }),
			fc.record({ divide: fc.tuple(tie("expression"), tie("expression")) }),
			fc.record({
				round: tie("expression"),
				to: positive,
				direction: fc.constantFrom(...ROUNDING_DIRECTIONS),
			}),
		),
		operationTimes: fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			tie("expression"),
			fc.record({ untilRemaining: tie("expression") }),
			fc.record({ untilMarker: slug, before: tie("expression") }),
		),
		operation: fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			workStitch,
			fc.record({
				repeat: fc.array(tie("operation"), ARRAY_CONSTRAINTS),
				times: tie("operationTimes"),
			}),
			fc.record({ pm: definition }),
			fc.record({ sm: slug }),
			fc.record({ rm: slug }),
			fc.record({ clip: definition }),
			fc.record({ hold: definition, stitches: tie("operationTimes") }),
			fc.record({ resume: slug }),
			fc.record({
				pickUp: edgeStretch,
				with: workStitch,
				stitches: tie("expression"),
			}),
			fc.record({ catch: slug }),
		),
		rowEntry: fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			fc.record({
				operations: fc.array(tie("operation"), ARRAY_CONSTRAINTS),
				short: fc.boolean(),
			}),
			fc.record({
				repeat: fc.array(tie("rowEntry"), ARRAY_CONSTRAINTS),
				times: tie("rowTimes"),
			}),
			fc.record({ cut: slug }),
		),
		rowTimes: fc.oneof(
			RECURSIVE_ONEOF_CONSTRAINTS,
			tie("expression"),
			fc.record({ untilStitches: tie("expression") }),
		),
	}),
);

/** Any pattern the format allows, with every object's keys in schema order. */
export const PATTERNS: fc.Arbitrary<Pattern> = fc.record({
	version: fc.constant(FORMAT_VERSION),
	slug,
	label: anyString,
	description: anyString,
	sizes: fc.array(
		fc.record({
			slug,
			label: anyString,
			measurements: fc.dictionary(slug, length, DICTIONARY_CONSTRAINTS),
		}),
		ARRAY_CONSTRAINTS,
	),
	gauges: fc.array(
		fc.record({
			slug,
			label: anyString,
			needle,
			stitches: positive,
			width: length,
			rows: positive,
			height: length,
		}),
		ARRAY_CONSTRAINTS,
	),
	measurements: fc.array(definition, ARRAY_CONSTRAINTS),
	formulas: fc.array(
		fc.record({ slug, label: anyString, expression }),
		ARRAY_CONSTRAINTS,
	),
	construction: fc.constant("flat"),
	yarns: fc.array(
		fc.record({ slug, label: anyString, color: anyString }),
		ARRAY_CONSTRAINTS,
	),
	pieces: fc.array(
		fc.record({
			slug,
			label: anyString,
			firstRow: fc.constantFrom(...SIDES),
			segments: fc.array(
				fc.record({
					type: fc.constantFrom(...SEGMENT_TYPES),
					slug,
					label: anyString,
					rows: fc.array(rowEntry, ARRAY_CONSTRAINTS),
				}),
				ARRAY_CONSTRAINTS,
			),
		}),
		ARRAY_CONSTRAINTS,
	),
	finishing: fc.array(
		fc.record({
			seam: fc.tuple(edgeStretch, edgeStretch),
			yarn: slug,
			method: fc.constantFrom(...SEAM_METHODS),
			inset: fc.integer({ min: 1 }),
		}),
		ARRAY_CONSTRAINTS,
	),
});
