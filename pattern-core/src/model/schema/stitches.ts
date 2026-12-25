import Type from "typebox";
import { OPERATIONS } from "../operations.ts";
import { CLOSED, SLUG } from "./common.ts";
import { EXPRESSION, STITCH_TIMES } from "./expressions.ts";

/**
 * One entry in a row's stitch list.
 */
export const STITCH_ENTRY = Type.Union([
	Type.Ref("operationEntry"),
	Type.Ref("stitchRepeat"),
	Type.Ref("placeMarker"),
	Type.Ref("slipMarker"),
	Type.Ref("removeMarker"),
	Type.Ref("clip"),
	Type.Ref("hold"),
	Type.Ref("resume"),
	Type.Ref("pickUp"),
	Type.Ref("catch"),
]);

/** The definitions of the entries in a row's stitch list. */
export const STITCH_DEFINITIONS = {
	operationEntry: Type.Object(
		// The yarn the operation is worked in; null for one that uses none.
		{ operation: Type.Enum(OPERATIONS), yarn: Type.Union([SLUG, Type.Null()]) },
		CLOSED,
	),
	stitchRepeat: Type.Object(
		{ repeat: Type.Array(STITCH_ENTRY), times: STITCH_TIMES },
		CLOSED,
	),
	placeMarker: Type.Object({ pm: Type.Ref("definition") }, CLOSED),
	slipMarker: Type.Object({ sm: SLUG }, CLOSED),
	removeMarker: Type.Object({ rm: SLUG }, CLOSED),
	clip: Type.Object({ clip: Type.Ref("definition") }, CLOSED),
	hold: Type.Object(
		{ hold: Type.Ref("definition"), stitches: STITCH_TIMES },
		CLOSED,
	),
	resume: Type.Object({ resume: SLUG }, CLOSED),
	pickUp: Type.Object(
		{
			pickUp: Type.Ref("edgeStretch"),
			with: Type.Ref("operationEntry"),
			stitches: EXPRESSION,
		},
		CLOSED,
	),
	catch: Type.Object({ catch: SLUG }, CLOSED),
};
