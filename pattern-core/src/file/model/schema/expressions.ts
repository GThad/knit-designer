import Type from "typebox";
import { CLOSED, MAX_AMOUNT, RECORD, SLUG } from "./common.ts";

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
 * JSON.stringify writes -0 as 0. The same goes for a count's number, which
 * can be 0; other numbers in the format are positive, so their schema
 * already refuses -0.
 */
const NUMBER = Type.Decode(
	Type.Number({
		minimum: -MAX_EXPRESSION_NUMBER,
		maximum: MAX_EXPRESSION_NUMBER,
	}),
	withoutNegativeZero,
);

/**
 * A count's number: a whole number from `minimum` to
 * {@link MAX_EXPRESSION_NUMBER}, with a negative zero as 0.
 */
function wholeNumberFrom(minimum: number) {
	return Type.Decode(
		Type.Integer({ minimum, maximum: MAX_EXPRESSION_NUMBER }),
		withoutNegativeZero,
	);
}

/**
 * The expressions a count can be besides its number: a `perSize` of counts,
 * whose definition is `perSize`, arithmetic that keeps whole numbers whole,
 * and rounding. Anything else, such as a formula, a gauge or a division, can
 * evaluate to a fraction, so a count holds it only inside a `round`, which
 * says which way to round it.
 */
function countExpressions<PerSize extends string>(perSize: PerSize) {
	return [
		Type.Ref(perSize),
		Type.Ref("countAdd"),
		Type.Ref("countSubtract"),
		Type.Ref("countMultiply"),
		Type.Ref("round"),
	] as const;
}

/**
 * A count that can be 0, such as how many times a repeat runs: a whole
 * number, or an expression that can only evaluate to one. Arithmetic in a
 * count works on counts, so it stays whole; whether it is in range can only
 * be checked once it is evaluated.
 */
const COUNT = Type.Union([
	wholeNumberFrom(0),
	...countExpressions("countPerSize"),
]);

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
 * A count of at least 1, such as how many stitches to pick up: as a
 * {@link COUNT}, but its number, and each size's in a `perSize`, is at
 * least 1.
 */
export const POSITIVE_COUNT = Type.Union([
	wholeNumberFrom(1),
	...countExpressions("positiveCountPerSize"),
]);

/**
 * How many times an operation repeat runs: a count, or a condition on the
 * needle.
 */
export const OPERATION_TIMES = Type.Union([
	COUNT,
	Type.Ref("untilRemaining"),
	Type.Ref("untilMarker"),
]);

/**
 * How many stitches to hold: a count of at least 1, or a condition on the
 * needle.
 */
export const HELD_STITCHES = Type.Union([
	POSITIVE_COUNT,
	Type.Ref("untilRemaining"),
	Type.Ref("untilMarker"),
]);

/**
 * How many times a row repeat runs: a count, or until the needle holds a
 * number of stitches.
 */
export const ROW_TIMES = Type.Union([COUNT, Type.Ref("untilStitches")]);

/** The definitions of expressions and of the conditions that end repeats. */
export const EXPRESSION_DEFINITIONS = {
	perSize: Type.Object(
		{
			type: Type.Literal("perSize"),
			/** Each size's value, by the size's slug. */
			values: Type.Record(SLUG, EXPRESSION, RECORD),
		},
		CLOSED,
	),
	// A perSize in a count's place, whose sizes' values are counts too.
	countPerSize: Type.Object(
		{
			type: Type.Literal("perSize"),
			values: Type.Record(SLUG, COUNT, RECORD),
		},
		CLOSED,
	),
	positiveCountPerSize: Type.Object(
		{
			type: Type.Literal("perSize"),
			values: Type.Record(SLUG, POSITIVE_COUNT, RECORD),
		},
		CLOSED,
	),
	// Arithmetic in a count's place, on counts. Its terms can be 0 even in a
	// count of at least 1, as in 0 + 1.
	countAdd: Type.Object(
		{ type: Type.Literal("add"), terms: Type.Tuple([COUNT, COUNT]) },
		CLOSED,
	),
	countSubtract: Type.Object(
		{ type: Type.Literal("subtract"), terms: Type.Tuple([COUNT, COUNT]) },
		CLOSED,
	),
	countMultiply: Type.Object(
		{ type: Type.Literal("multiply"), terms: Type.Tuple([COUNT, COUNT]) },
		CLOSED,
	),
	formulaReference: Type.Object(
		{
			type: Type.Literal("formula"),
			/** The slug of the formula referred to. */
			slug: SLUG,
		},
		CLOSED,
	),
	measurementReference: Type.Object(
		{
			type: Type.Literal("measurement"),
			/** The slug of the measurement referred to. */
			slug: SLUG,
		},
		CLOSED,
	),
	gaugeReference: Type.Object(
		{
			type: Type.Literal("gauge"),
			/** The slug of the gauge referred to. */
			slug: SLUG,
			/** What it takes from the gauge. */
			of: Type.Enum(GAUGE_QUANTITIES),
		},
		CLOSED,
	),
	// Arithmetic is binary: each takes exactly two terms, so a longer sum or
	// product is a tree of them.
	add: Type.Object(
		{ type: Type.Literal("add"), terms: Type.Tuple([EXPRESSION, EXPRESSION]) },
		CLOSED,
	),
	subtract: Type.Object(
		{
			type: Type.Literal("subtract"),
			terms: Type.Tuple([EXPRESSION, EXPRESSION]),
		},
		CLOSED,
	),
	multiply: Type.Object(
		{
			type: Type.Literal("multiply"),
			terms: Type.Tuple([EXPRESSION, EXPRESSION]),
		},
		CLOSED,
	),
	divide: Type.Object(
		{
			type: Type.Literal("divide"),
			terms: Type.Tuple([EXPRESSION, EXPRESSION]),
		},
		CLOSED,
	),
	round: Type.Object(
		{
			type: Type.Literal("round"),
			/** The expression rounded. */
			expression: EXPRESSION,
			// A whole number: rounding makes a count.
			to: Type.Integer({ minimum: 1, maximum: MAX_AMOUNT }),
			direction: Type.Enum(ROUNDING_DIRECTIONS),
		},
		CLOSED,
	),
	untilRemaining: Type.Object(
		{
			type: Type.Literal("untilRemaining"),
			/** How many stitches are left on the left needle when the repeat stops. */
			stitches: COUNT,
		},
		CLOSED,
	),
	untilMarker: Type.Object(
		{
			type: Type.Literal("untilMarker"),
			/** The slug of the ring marker the repeat works toward. */
			marker: SLUG,
			/** How many stitches are left before the marker when the repeat stops. */
			before: COUNT,
		},
		CLOSED,
	),
	untilStitches: Type.Object(
		{
			type: Type.Literal("untilStitches"),
			/** How many live stitches there are when the repeat stops. */
			stitches: POSITIVE_COUNT,
		},
		CLOSED,
	),
};

export { MAX_EXPRESSION_NUMBER };
