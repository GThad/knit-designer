import Type from "typebox";
import { CLOSED, LABEL, SIDE, SLUG } from "./common.ts";
import { ROW_TIMES } from "./expressions.ts";
import { OPERATION } from "./operations.ts";

const ROW_ENTRY = Type.Union([
	Type.Ref("row"),
	Type.Ref("rowRepeat"),
	Type.Ref("cut"),
]);

/** The kinds of segment, each worked its own way. */
export const SEGMENT_TYPES = [
	"castOn",
	"pickUp",
	"pattern",
	"bindOff",
] as const;

/**
 * The definitions of pieces, their segments and the entries in a segment's
 * rows: rows, row repeats and cuts.
 */
export const ROW_DEFINITIONS = {
	row: Type.Object(
		{
			operations: Type.Array(OPERATION),
			short: Type.Boolean(),
		},
		CLOSED,
	),
	rowRepeat: Type.Object(
		{ repeat: Type.Array(ROW_ENTRY), times: ROW_TIMES },
		CLOSED,
	),
	// A yarn is joined where it is first worked, or first worked after a cut;
	// a yarn that isn't cut is carried until it is worked again. Whether to cut
	// or carry is the designer's choice.
	cut: Type.Object({ cut: SLUG }, CLOSED),
	segment: Type.Object(
		{
			type: Type.Enum(SEGMENT_TYPES),
			slug: SLUG,
			label: LABEL,
			rows: Type.Array(ROW_ENTRY),
		},
		CLOSED,
	),
	piece: Type.Object(
		{
			slug: SLUG,
			label: LABEL,
			firstRow: SIDE,
			segments: Type.Array(Type.Ref("segment")),
		},
		CLOSED,
	),
};
