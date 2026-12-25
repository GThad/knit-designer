import Type from "typebox";
import { closed, label, slug } from "./common.ts";
import { rowTimes } from "./expressions.ts";
import { stitchEntry } from "./stitches.ts";

const rowEntry = () =>
	Type.Union([
		Type.Ref("row"),
		Type.Ref("rowRepeat"),
		Type.Ref("join"),
		Type.Ref("cut"),
	]);

/**
 * The definitions of pieces, their segments and the entries in a segment's
 * rows: rows, row repeats, joins and cuts.
 */
export const rowDefinitions = {
	row: Type.Object(
		{
			side: Type.Optional(Type.Enum(["rs", "ws"])),
			stitches: Type.Array(stitchEntry()),
			short: Type.Optional(Type.Boolean()),
		},
		closed,
	),
	rowRepeat: Type.Object(
		{ repeat: Type.Array(rowEntry()), times: rowTimes() },
		closed,
	),
	join: Type.Object({ join: slug() }, closed),
	cut: Type.Object({ cut: slug() }, closed),
	segment: Type.Object(
		{
			type: Type.Enum(["cast_on", "pick_up", "pattern", "bind_off"]),
			slug: Type.Optional(slug()),
			label: label(),
			rows: Type.Array(rowEntry()),
			gauge: Type.Optional(slug()),
		},
		closed,
	),
	piece: Type.Object(
		{
			slug: slug(),
			label: label(),
			first_row: Type.Optional(Type.Enum(["rs", "ws"])),
			segments: Type.Array(Type.Ref("segment")),
		},
		closed,
	),
};
