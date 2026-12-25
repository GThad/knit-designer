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
			from: Type.Optional(SLUG),
			to: Type.Optional(SLUG),
			reversed: Type.Optional(Type.Boolean()),
		},
		CLOSED,
	),
	seamMethod: Type.Object(
		{
			slug: SLUG,
			label: LABEL,
			rowEnds: Type.Optional(
				Type.Object({ under: Type.Literal("bar"), inset: INSET }, CLOSED),
			),
			stitchEdges: Type.Optional(
				Type.Object({ under: Type.Literal("stitch"), inset: INSET }, CLOSED),
			),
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
