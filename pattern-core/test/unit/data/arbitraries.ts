import { fc } from "@fast-check/vitest";
import { INDENTS as ALLOWED_INDENTS } from "../../../src/file/model/file.ts";
import {
	type Expression,
	FORMAT_VERSION,
	type Gauge,
	type Indent,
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
import { STRINGS } from "./strings.ts";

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

const SLUGS = fc.stringMatching(SLUG_REGEX);

/** Any finite number, negative zero included, which write writes as 0. */
const NUMBERS = fc.double({ noNaN: true, noDefaultInfinity: true });

const POSITIVE_NUMBERS = fc.double({
	min: 0,
	minExcluded: true,
	noNaN: true,
	noDefaultInfinity: true,
});

const DEFINITIONS = fc.record({ slug: SLUGS, label: STRINGS });

const LENGTHS = fc.record({
	value: POSITIVE_NUMBERS,
	unit: fc.constantFrom(...LENGTH_UNITS),
});

const NEEDLES: fc.Arbitrary<Gauge["needle"]> = fc.oneof(
	fc.record({ us: fc.constantFrom(...US_NEEDLE_SIZES) }),
	fc.record({ metric: fc.constantFrom(...METRIC_NEEDLE_SIZES) }),
);

const EDGE_STRETCHES = fc.record({
	piece: SLUGS,
	edge: fc.constantFrom(...EDGES),
	from: fc.option(SLUGS),
	to: fc.option(SLUGS),
	reversed: fc.boolean(),
});

const WORK_STITCHES = fc.record({
	stitch: fc.constantFrom(...STITCHES),
	yarn: SLUGS,
});

// letrec types its arbitraries only for a type with an index signature.
const { expression: EXPRESSIONS, rowEntry: ROW_ENTRIES } = fc.letrec<
	Recursive & Record<string, unknown>
>((tie) => ({
	expression: fc.oneof(
		RECURSIVE_ONEOF_CONSTRAINTS,
		NUMBERS,
		fc.record({
			perSize: fc.dictionary(SLUGS, tie("expression"), DICTIONARY_CONSTRAINTS),
		}),
		fc.record({ formula: SLUGS }),
		fc.record({ measurement: SLUGS }),
		fc.record({
			gauge: SLUGS,
			of: fc.constantFrom(...GAUGE_QUANTITIES),
		}),
		fc.record({ add: fc.tuple(tie("expression"), tie("expression")) }),
		fc.record({ subtract: fc.tuple(tie("expression"), tie("expression")) }),
		fc.record({ multiply: fc.tuple(tie("expression"), tie("expression")) }),
		fc.record({ divide: fc.tuple(tie("expression"), tie("expression")) }),
		fc.record({
			round: tie("expression"),
			to: POSITIVE_NUMBERS,
			direction: fc.constantFrom(...ROUNDING_DIRECTIONS),
		}),
	),
	// Times, a repeat's or a hold's, contain no times of their own, only
	// expressions, whose union limits the depth, so the times' variants are
	// equally likely at any depth. The same goes for a row repeat's times.
	operationTimes: fc.oneof(
		tie("expression"),
		fc.record({ untilRemaining: tie("expression") }),
		fc.record({ untilMarker: SLUGS, before: tie("expression") }),
	),
	operation: fc.oneof(
		RECURSIVE_ONEOF_CONSTRAINTS,
		WORK_STITCHES,
		fc.record({
			repeat: fc.array(tie("operation"), RECURSIVE_ARRAY_CONSTRAINTS),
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
	rowEntry: fc.oneof(
		RECURSIVE_ONEOF_CONSTRAINTS,
		fc.record({
			operations: fc.array(tie("operation"), RECURSIVE_ARRAY_CONSTRAINTS),
			short: fc.boolean(),
		}),
		fc.record({
			repeat: fc.array(tie("rowEntry"), RECURSIVE_ARRAY_CONSTRAINTS),
			times: tie("rowTimes"),
		}),
		fc.record({ cut: SLUGS }),
	),
	rowTimes: fc.oneof(
		tie("expression"),
		fc.record({ untilStitches: tie("expression") }),
	),
}));

/** Any pattern the format allows, with every object's keys in schema order. */
export const PATTERNS: fc.Arbitrary<Pattern> = fc.record({
	version: fc.constant(FORMAT_VERSION),
	slug: SLUGS,
	label: STRINGS,
	description: STRINGS,
	sizes: fc.array(
		fc.record({
			slug: SLUGS,
			label: STRINGS,
			measurements: fc.dictionary(SLUGS, LENGTHS, DICTIONARY_CONSTRAINTS),
		}),
		ARRAY_CONSTRAINTS,
	),
	gauges: fc.array(
		fc.record({
			slug: SLUGS,
			label: STRINGS,
			needle: NEEDLES,
			stitches: POSITIVE_NUMBERS,
			width: LENGTHS,
			rows: POSITIVE_NUMBERS,
			height: LENGTHS,
		}),
		ARRAY_CONSTRAINTS,
	),
	measurements: fc.array(DEFINITIONS, ARRAY_CONSTRAINTS),
	formulas: fc.array(
		fc.record({ slug: SLUGS, label: STRINGS, expression: EXPRESSIONS }),
		ARRAY_CONSTRAINTS,
	),
	construction: fc.constant("flat"),
	yarns: fc.array(
		fc.record({ slug: SLUGS, label: STRINGS, color: STRINGS }),
		ARRAY_CONSTRAINTS,
	),
	pieces: fc.array(
		fc.record({
			slug: SLUGS,
			label: STRINGS,
			firstRow: fc.constantFrom(...SIDES),
			segments: fc.array(
				fc.record({
					type: fc.constantFrom(...SEGMENT_TYPES),
					slug: SLUGS,
					label: STRINGS,
					rows: fc.array(ROW_ENTRIES, ARRAY_CONSTRAINTS),
				}),
				ARRAY_CONSTRAINTS,
			),
		}),
		ARRAY_CONSTRAINTS,
	),
	finishing: fc.array(
		fc.record({
			seam: fc.tuple(EDGE_STRETCHES, EDGE_STRETCHES),
			yarn: SLUGS,
			method: fc.constantFrom(...SEAM_METHODS),
			inset: fc.integer({ min: 1 }),
		}),
		ARRAY_CONSTRAINTS,
	),
});

/** Any indent write takes: 0 to 10 spaces. */
export const INDENTS: fc.Arbitrary<Indent> = fc.constantFrom(
	...ALLOWED_INDENTS,
);
