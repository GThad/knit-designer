import Type from "typebox";
import { CLOSED, LABEL, SLUG } from "./common.ts";

const INSET = Type.Integer({ minimum: 1 });

/**
 * The definitions of finishing: stretches of a piece's edge, seam methods and
 * seams.
 */
export const FINISHING_DEFINITIONS = {
	edgeStretch: Type.Object(
		{
			piece: SLUG,
			edge: Type.Enum(["left", "right", "top", "bottom"]),
			// The removable markers the stretch runs between; null runs from the
			// edge's start or to its end.
			from: Type.Union([SLUG, Type.Null()]),
			to: Type.Union([SLUG, Type.Null()]),
			reversed: Type.Boolean(),
		},
		CLOSED,
	),
	seamMethod: Type.Object(
		{
			slug: SLUG,
			label: LABEL,
			// How the method sews each kind of edge; null where it doesn't.
			rowEnds: Type.Union([
				Type.Object({ under: Type.Literal("bar"), inset: INSET }, CLOSED),
				Type.Null(),
			]),
			stitchEdges: Type.Union([
				Type.Object({ under: Type.Literal("stitch"), inset: INSET }, CLOSED),
				Type.Null(),
			]),
		},
		CLOSED,
	),
	seam: Type.Object(
		{
			seam: Type.Tuple([Type.Ref("edgeStretch"), Type.Ref("edgeStretch")]),
			yarn: SLUG,
			method: SLUG,
		},
		CLOSED,
	),
};
