import Type, { type Static } from "typebox";

/** The pattern format version this library reads and writes. */
export const FORMAT_VERSION = 11;

/**
 * The top level of a pattern document. Only the top level is checked for now:
 * the items of each list are not, until features need them.
 *
 * Property order here is the order `serialize` writes keys in.
 */
export const PatternSchema = Type.Object(
	{
		version: Type.Literal(FORMAT_VERSION),
		slug: Type.Optional(Type.String()),
		label: Type.Optional(Type.String()),
		description: Type.Optional(Type.String()),
		sizes: Type.Optional(Type.Array(Type.Unknown())),
		gauges: Type.Optional(Type.Array(Type.Unknown())),
		measurements: Type.Optional(Type.Array(Type.Unknown())),
		formulas: Type.Optional(Type.Array(Type.Unknown())),
		construction: Type.Literal("flat"),
		// biome-ignore lint/style/useNamingConvention: the format spec names this property.
		first_row: Type.Optional(
			Type.Union([Type.Literal("rs"), Type.Literal("ws")]),
		),
		yarns: Type.Array(Type.Unknown()),
		operations: Type.Array(Type.Unknown()),
		pieces: Type.Array(Type.Unknown()),
		// biome-ignore lint/style/useNamingConvention: the format spec names this property.
		seam_methods: Type.Optional(Type.Array(Type.Unknown())),
		finishing: Type.Optional(Type.Array(Type.Unknown())),
	},
	{ additionalProperties: false },
);

/** A pattern document whose top level has the right shape. */
export type Pattern = Static<typeof PatternSchema>;
