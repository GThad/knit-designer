import Type from "typebox";
import { STITCHES } from "../stitches.ts";
import { CLOSED, INSTRUCTION_LIST, SLUG } from "./common.ts";
import {
	HELD_STITCHES,
	OPERATION_TIMES,
	POSITIVE_COUNT,
} from "./expressions.ts";

/**
 * An operation: one action in a row, worked in order. Working a stitch is
 * one kind; the others place or move markers, hold or resume stitches, pick
 * up stitches, catch a float, or repeat other operations.
 */
export const OPERATION = Type.Union([
	Type.Ref("workStitch"),
	Type.Ref("operationRepeat"),
	Type.Ref("placeMarker"),
	Type.Ref("slipMarker"),
	Type.Ref("removeMarker"),
	Type.Ref("clip"),
	Type.Ref("hold"),
	Type.Ref("resume"),
	Type.Ref("pickUp"),
	Type.Ref("catch"),
]);

/** The definitions of the operations a row is made of. */
export const OPERATION_DEFINITIONS = {
	workStitch: Type.Object(
		// The stitch, and the yarn it is worked in.
		{ stitch: Type.Enum(STITCHES), yarn: SLUG },
		CLOSED,
	),
	operationRepeat: Type.Object(
		{
			repeat: Type.Array(OPERATION, INSTRUCTION_LIST),
			times: OPERATION_TIMES,
		},
		CLOSED,
	),
	placeMarker: Type.Object({ pm: Type.Ref("definition") }, CLOSED),
	slipMarker: Type.Object({ sm: SLUG }, CLOSED),
	removeMarker: Type.Object({ rm: SLUG }, CLOSED),
	clip: Type.Object({ clip: Type.Ref("definition") }, CLOSED),
	hold: Type.Object(
		{ hold: Type.Ref("definition"), stitches: HELD_STITCHES },
		CLOSED,
	),
	resume: Type.Object({ resume: SLUG }, CLOSED),
	pickUp: Type.Object(
		{
			pickUp: Type.Ref("edgeStretch"),
			with: Type.Ref("workStitch"),
			stitches: POSITIVE_COUNT,
		},
		CLOSED,
	),
	catch: Type.Object({ catch: SLUG }, CLOSED),
};
