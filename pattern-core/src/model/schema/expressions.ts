import Type from "typebox";
import { closed, slug } from "./common.ts";

/** A count or a length: a number, or an expression that evaluates to one. */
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

/** How many times a stitch repeat runs, or how many stitches to hold. */
export const stitchTimes = () =>
	Type.Union([
		expression(),
		Type.Ref("untilRemaining"),
		Type.Ref("untilMarker"),
	]);

/** How many times a row repeat runs. */
export const rowTimes = () =>
	Type.Union([expression(), Type.Ref("untilStitches")]);

export const expressionDefinitions = {
	perSize: Type.Object({ per_size: Type.Record(slug(), expression()) }, closed),
	formulaReference: Type.Object({ formula: slug() }, closed),
	measurementReference: Type.Object({ measurement: slug() }, closed),
	gaugeReference: Type.Object(
		{ gauge: slug(), of: Type.Enum(["stitches", "rows", "width", "height"]) },
		closed,
	),
	add: Type.Object({ add: Type.Array(expression(), { minItems: 2 }) }, closed),
	subtract: Type.Object(
		{ subtract: Type.Array(expression(), { minItems: 2 }) },
		closed,
	),
	multiply: Type.Object(
		{ multiply: Type.Array(expression(), { minItems: 2 }) },
		closed,
	),
	divide: Type.Object(
		{ divide: Type.Tuple([expression(), expression()]) },
		closed,
	),
	round: Type.Object(
		{
			round: expression(),
			to: Type.Number({ exclusiveMinimum: 0 }),
			direction: Type.Enum(["nearest", "up", "down"]),
		},
		closed,
	),
	untilRemaining: Type.Object({ until_remaining: expression() }, closed),
	untilMarker: Type.Object(
		{ until_marker: slug(), before: Type.Optional(expression()) },
		closed,
	),
	untilStitches: Type.Object({ until_stitches: expression() }, closed),
};
