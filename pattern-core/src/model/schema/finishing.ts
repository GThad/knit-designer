import Type from "typebox";
import { closed, label, slug } from "./common.ts";

const inset = () => Type.Integer({ minimum: 1 });

/**
 * The definitions of finishing: stretches of a piece's edge, seam methods and
 * seams.
 */
export const finishingDefinitions = {
	edgeStretch: Type.Object(
		{
			piece: slug(),
			edge: Type.Enum(["left", "right", "top", "bottom"]),
			from: Type.Optional(slug()),
			to: Type.Optional(slug()),
			reversed: Type.Optional(Type.Boolean()),
		},
		closed,
	),
	seamMethod: Type.Object(
		{
			slug: slug(),
			label: label(),
			row_ends: Type.Optional(
				Type.Object({ under: Type.Literal("bar"), inset: inset() }, closed),
			),
			stitch_edges: Type.Optional(
				Type.Object({ under: Type.Literal("stitch"), inset: inset() }, closed),
			),
		},
		closed,
	),
	seam: Type.Object(
		{
			seam: Type.Tuple([Type.Ref("edgeStretch"), Type.Ref("edgeStretch")]),
			yarn: slug(),
			method: slug(),
		},
		closed,
	),
};
