import Type from "typebox";
import { CLOSED, label, slug } from "./common.ts";

const inset = () => Type.Integer({ minimum: 1 });

/**
 * The definitions of finishing: stretches of a piece's edge, seam methods and
 * seams.
 */
export const FINISHING_DEFINITIONS = {
	edgeStretch: Type.Object(
		{
			piece: slug(),
			edge: Type.Enum(["left", "right", "top", "bottom"]),
			from: Type.Optional(slug()),
			to: Type.Optional(slug()),
			reversed: Type.Optional(Type.Boolean()),
		},
		CLOSED,
	),
	seamMethod: Type.Object(
		{
			slug: slug(),
			label: label(),
			rowEnds: Type.Optional(
				Type.Object({ under: Type.Literal("bar"), inset: inset() }, CLOSED),
			),
			stitchEdges: Type.Optional(
				Type.Object({ under: Type.Literal("stitch"), inset: inset() }, CLOSED),
			),
		},
		CLOSED,
	),
	seam: Type.Object(
		{
			seam: Type.Tuple([Type.Ref("edgeStretch"), Type.Ref("edgeStretch")]),
			yarn: slug(),
			method: slug(),
		},
		CLOSED,
	),
};
