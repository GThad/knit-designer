import Type from "typebox";
import { CLOSED, LABEL, SLUG } from "./common.ts";
import { ROW_TIMES } from "./expressions.ts";
import { STITCH_ENTRY } from "./stitches.ts";

const ROW_ENTRY = Type.Union([
	Type.Ref("row"),
	Type.Ref("rowRepeat"),
	Type.Ref("join"),
	Type.Ref("cut"),
]);

/**
 * The definitions of pieces, their segments and the entries in a segment's
 * rows: rows, row repeats, joins and cuts.
 */
export const ROW_DEFINITIONS = {
	row: Type.Object(
		{
			side: Type.Optional(Type.Enum(["rs", "ws"])),
			stitches: Type.Array(STITCH_ENTRY),
			short: Type.Optional(Type.Boolean()),
		},
		CLOSED,
	),
	rowRepeat: Type.Object(
		{ repeat: Type.Array(ROW_ENTRY), times: ROW_TIMES },
		CLOSED,
	),
	join: Type.Object({ join: SLUG }, CLOSED),
	cut: Type.Object({ cut: SLUG }, CLOSED),
	segment: Type.Object(
		{
			type: Type.Enum(["castOn", "pickUp", "pattern", "bindOff"]),
			slug: Type.Optional(SLUG),
			label: LABEL,
			rows: Type.Array(ROW_ENTRY),
			gauge: Type.Optional(SLUG),
		},
		CLOSED,
	),
	piece: Type.Object(
		{
			slug: SLUG,
			label: LABEL,
			firstRow: Type.Optional(Type.Enum(["rs", "ws"])),
			segments: Type.Array(Type.Ref("segment")),
		},
		CLOSED,
	),
};
