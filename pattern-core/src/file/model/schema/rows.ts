import Type from "typebox";
import { CLOSED, INSTRUCTION_LIST, LABEL, LIST, SIDE, SLUG } from "./common.ts";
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
			type: Type.Literal("row"),
			/** The row's operations, in the order worked. */
			operations: Type.Array(OPERATION, INSTRUCTION_LIST),
			/** Turned before the end of the needle: a short row. */
			short: Type.Boolean(),
		},
		CLOSED,
	),
	rowRepeat: Type.Object(
		{
			type: Type.Literal("repeat"),
			/** The rows repeated, in order. */
			rows: Type.Array(ROW_ENTRY, INSTRUCTION_LIST),
			/** How many times they're repeated, or what stops them. */
			times: ROW_TIMES,
		},
		CLOSED,
	),
	// A yarn is joined where it is first worked, or first worked after a cut;
	// a yarn that isn't cut is carried until it is worked again. Whether to cut
	// or carry is the designer's choice.
	cut: Type.Object(
		{
			type: Type.Literal("cut"),
			/** The slug of the yarn cut. */
			yarn: SLUG,
		},
		CLOSED,
	),
	segment: Type.Object(
		{
			/** The kind of segment, which decides how its rows are worked. */
			type: Type.Enum(SEGMENT_TYPES),
			/** The segment's slug. */
			slug: SLUG,
			/** The segment's name, for people; empty when it has none. */
			label: LABEL,
			/** The segment's rows, in the order worked. */
			rows: Type.Array(ROW_ENTRY, INSTRUCTION_LIST),
		},
		CLOSED,
	),
	piece: Type.Object(
		{
			/** The piece's slug, which seams and pick-ups refer to it by. */
			slug: SLUG,
			/** The piece's name, for people; empty when it has none. */
			label: LABEL,
			/** The side the piece's first pattern row is worked on. */
			firstRow: SIDE,
			/** The piece's segments, in the order worked. */
			segments: Type.Array(Type.Ref("segment"), LIST),
		},
		CLOSED,
	),
};
