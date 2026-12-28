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
			piece: SLUG,
			edge: Type.Enum(EDGES),
			// The removable markers the stretch runs between; null runs from the
			// edge's start or to its end.
			from: Type.Union([SLUG, Type.Null()]),
			to: Type.Union([SLUG, Type.Null()]),
			reversed: Type.Boolean(),
		},
		CLOSED,
	),
	seam: Type.Object(
		{
			seam: Type.Tuple([Type.Ref("edgeStretch"), Type.Ref("edgeStretch")]),
			yarn: SLUG,
			method: Type.Enum(SEAM_METHODS),
			// How far in from each edge the seam is sewn: stitches on a side edge,
			// rows on a cast-on or bound-off edge.
			inset: Type.Integer({ minimum: 1, maximum: MAX_SEAM_INSET }),
		},
		CLOSED,
	),
};
