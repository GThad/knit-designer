import Type from "typebox";
import { SEAM_METHODS } from "../seams.ts";
import { CLOSED, SLUG } from "./common.ts";

/** The most stitches or rows in from an edge a seam can be sewn. */
export const MAX_SEAM_INSET = 1000;

/** A piece's four edges. */
export const EDGES = ["left", "right", "top", "bottom"] as const;

/**
 * The definitions of finishing: stretches of a piece's edge, and seams.
 */
export const FINISHING_DEFINITIONS = {
	edgeStretch: Type.Object(
		{
			/** The slug of the piece whose edge it is. */
			piece: SLUG,
			/** The edge. */
			edge: Type.Enum(EDGES),
			/** The removable marker it runs from; `null` runs from the edge's start. */
			from: Type.Union([SLUG, Type.Null()]),
			/** The removable marker it runs to; `null` runs to the edge's end. */
			to: Type.Union([SLUG, Type.Null()]),
			/**
			 * Runs against the edge's order: right to left along the top or bottom,
			 * down a side.
			 */
			reversed: Type.Boolean(),
		},
		CLOSED,
	),
	seam: Type.Object(
		{
			/** The two edge stretches the seam joins. */
			seam: Type.Tuple([Type.Ref("edgeStretch"), Type.Ref("edgeStretch")]),
			/** The slug of the yarn it is sewn with. */
			yarn: SLUG,
			/** How it is sewn. */
			method: Type.Enum(SEAM_METHODS),
			/**
			 * How far in from each edge it is sewn: stitches on a side edge, rows on
			 * a cast-on or bound-off edge.
			 */
			inset: Type.Integer({ minimum: 1, maximum: MAX_SEAM_INSET }),
		},
		CLOSED,
	),
};
