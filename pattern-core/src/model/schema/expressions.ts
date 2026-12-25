import Type from "typebox";
import { CLOSED, slug } from "./common.ts";

/**
 * A count or a length: a number, or an expression that evaluates to one.
 *
 * @returns A new union schema of the expression definitions.
 */
export const expression = () =>
	Type.Union([
		Type.Number(),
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
 * How many times a stitch repeat runs, or how many stitches to hold: an
 * expression, or a condition on the needle.
 *
 * @returns A new union schema.
 */
export const stitchTimes = () =>
	Type.Union([
		expression(),
		Type.Ref("untilRemaining"),
		Type.Ref("untilMarker"),
	]);

/**
 * How many times a row repeat runs: an expression, or until the needle holds
 * a number of stitches.
 *
 * @returns A new union schema.
 */
export const rowTimes = () =>
	Type.Union([expression(), Type.Ref("untilStitches")]);

/** The definitions of expressions and of the conditions that end repeats. */
export const EXPRESSION_DEFINITIONS = {
	perSize: Type.Object({ perSize: Type.Record(slug(), expression()) }, CLOSED),
	formulaReference: Type.Object({ formula: slug() }, CLOSED),
	measurementReference: Type.Object({ measurement: slug() }, CLOSED),
	gaugeReference: Type.Object(
		{ gauge: slug(), of: Type.Enum(["stitches", "rows", "width", "height"]) },
		CLOSED,
	),
	add: Type.Object({ add: Type.Array(expression(), { minItems: 2 }) }, CLOSED),
	subtract: Type.Object(
		{ subtract: Type.Array(expression(), { minItems: 2 }) },
		CLOSED,
	),
	multiply: Type.Object(
		{ multiply: Type.Array(expression(), { minItems: 2 }) },
		CLOSED,
	),
	divide: Type.Object(
		{ divide: Type.Tuple([expression(), expression()]) },
		CLOSED,
	),
	round: Type.Object(
		{
			round: expression(),
			to: Type.Number({ exclusiveMinimum: 0 }),
			direction: Type.Enum(["nearest", "up", "down"]),
		},
		CLOSED,
	),
	untilRemaining: Type.Object({ untilRemaining: expression() }, CLOSED),
	untilMarker: Type.Object(
		{ untilMarker: slug(), before: Type.Optional(expression()) },
		CLOSED,
	),
	untilStitches: Type.Object({ untilStitches: expression() }, CLOSED),
};
