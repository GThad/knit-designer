import Type from "typebox";
import { CLOSED, slug } from "./common.ts";
import { expression, stitchTimes } from "./expressions.ts";

/**
 * One entry in a row's stitch list.
 *
 * @returns A new union schema of the stitch entry definitions.
 */
export const stitchEntry = () =>
	Type.Union([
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
		{ operation: slug(), yarn: Type.Optional(slug()) },
		CLOSED,
	),
	stitchRepeat: Type.Object(
		{ repeat: Type.Array(stitchEntry()), times: stitchTimes() },
		CLOSED,
	),
	placeMarker: Type.Object({ pm: Type.Ref("definition") }, CLOSED),
	slipMarker: Type.Object({ sm: slug() }, CLOSED),
	removeMarker: Type.Object({ rm: slug() }, CLOSED),
	clip: Type.Object({ clip: Type.Ref("definition") }, CLOSED),
	hold: Type.Object(
		{ hold: Type.Ref("definition"), stitches: stitchTimes() },
		CLOSED,
	),
	resume: Type.Object({ resume: slug() }, CLOSED),
	pickUp: Type.Object(
		{
			pickUp: Type.Ref("edgeStretch"),
			with: Type.Ref("operationEntry"),
			stitches: expression(),
		},
		CLOSED,
	),
	catch: Type.Object({ catch: slug() }, CLOSED),
};
