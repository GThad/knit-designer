import Type from "typebox";
import { AMOUNT, CLOSED, RECORD, SLUG } from "./common.ts";

/** A number, with a negative zero as 0. */
function withoutNegativeZero(value: number): number {
	if (Object.is(value, -0)) {
		return 0;
	}
	return value;
}

/**
 * The most a number in an expression can be, either side of 0: more than any
 * count or length in a pattern, and far from where arithmetic overflows.
 */
const MAX_EXPRESSION_NUMBER = 1_000_000;

/**
 * A number in an expression, from -{@link MAX_EXPRESSION_NUMBER} to
 * {@link MAX_EXPRESSION_NUMBER}. No count or length tells -0 from 0, so
 * reading decodes a negative zero as 0; writing needs nothing, as
 * JSON.stringify writes -0 as 0. Other numbers in the format are positive, so
 * their schema already refuses -0.
 */
const NUMBER = Type.Decode(
	Type.Number({
		minimum: -MAX_EXPRESSION_NUMBER,
		maximum: MAX_EXPRESSION_NUMBER,
	}),
	withoutNegativeZero,
);

/** What a gauge reference takes from its gauge. */
export const GAUGE_QUANTITIES = [
	"stitches",
	"rows",
	"width",
	"height",
] as const;

/** The ways `round` rounds; `nearest` rounds halves up. */
export const ROUNDING_DIRECTIONS = ["nearest", "up", "down"] as const;

/**
 * A count or a length: a number, or an expression that evaluates to one.
 */
export const EXPRESSION = Type.Union([
	NUMBER,
	Type.Ref("perSize"),
	Type.Ref("formulaReference"),
	Type.Ref("measurementReference"),
	Type.Ref("gaugeReference"),
	Type.Ref("add"),
	Type.Ref("subtract"),
	Type.Ref("multiply"),
	Type.Ref("divide"),
	Type.Ref("round"),
]);

/**
 * How many times an operation repeat runs, or how many stitches to hold: an
 * expression, or a condition on the needle.
 */
export const OPERATION_TIMES = Type.Union([
	EXPRESSION,
	Type.Ref("untilRemaining"),
	Type.Ref("untilMarker"),
]);

/**
 * How many times a row repeat runs: an expression, or until the needle holds
 * a number of stitches.
 */
export const ROW_TIMES = Type.Union([EXPRESSION, Type.Ref("untilStitches")]);

/** The definitions of expressions and of the conditions that end repeats. */
export const EXPRESSION_DEFINITIONS = {
	perSize: Type.Object(
		{ perSize: Type.Record(SLUG, EXPRESSION, RECORD) },
		CLOSED,
	),
	formulaReference: Type.Object({ formula: SLUG }, CLOSED),
	measurementReference: Type.Object({ measurement: SLUG }, CLOSED),
	gaugeReference: Type.Object(
		{ gauge: SLUG, of: Type.Enum(GAUGE_QUANTITIES) },
		CLOSED,
	),
	// Arithmetic is binary: each takes exactly two operands, so a
	// longer sum or product is a tree of them.
	add: Type.Object({ add: Type.Tuple([EXPRESSION, EXPRESSION]) }, CLOSED),
	subtract: Type.Object(
		{ subtract: Type.Tuple([EXPRESSION, EXPRESSION]) },
		CLOSED,
	),
	multiply: Type.Object(
		{ multiply: Type.Tuple([EXPRESSION, EXPRESSION]) },
		CLOSED,
	),
	divide: Type.Object({ divide: Type.Tuple([EXPRESSION, EXPRESSION]) }, CLOSED),
	round: Type.Object(
		{
			round: EXPRESSION,
			to: AMOUNT,
			direction: Type.Enum(ROUNDING_DIRECTIONS),
		},
		CLOSED,
	),
	untilRemaining: Type.Object(
		{
			/** How many stitches are left on the left needle when the repeat stops. */
			untilRemaining: EXPRESSION,
		},
		CLOSED,
	),
	untilMarker: Type.Object(
		{
			/** The slug of the ring marker the repeat works toward. */
			untilMarker: SLUG,
			/** How many stitches are left before the marker when the repeat stops. */
			before: EXPRESSION,
		},
		CLOSED,
	),
	untilStitches: Type.Object(
		{
			/** How many live stitches there are when the repeat stops. */
			untilStitches: EXPRESSION,
		},
		CLOSED,
	),
};

export { MAX_EXPRESSION_NUMBER };
