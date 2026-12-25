import Type from "typebox";
import { closed, slug } from "./common.ts";
import { expression, stitchTimes } from "./expressions.ts";

/** One entry in a row's stitch list. */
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

export const stitchDefinitions = {
	operationEntry: Type.Object(
		{ operation: slug(), yarn: Type.Optional(slug()) },
		closed,
	),
	stitchRepeat: Type.Object(
		{ repeat: Type.Array(stitchEntry()), times: stitchTimes() },
		closed,
	),
	placeMarker: Type.Object({ pm: Type.Ref("definition") }, closed),
	slipMarker: Type.Object({ sm: slug() }, closed),
	removeMarker: Type.Object({ rm: slug() }, closed),
	clip: Type.Object({ clip: Type.Ref("definition") }, closed),
	hold: Type.Object(
		{ hold: Type.Ref("definition"), stitches: stitchTimes() },
		closed,
	),
	resume: Type.Object({ resume: slug() }, closed),
	pickUp: Type.Object(
		{
			pick_up: Type.Ref("edgeStretch"),
			with: Type.Ref("operationEntry"),
			stitches: expression(),
		},
		closed,
	),
	catch: Type.Object({ catch: slug() }, closed),
};
