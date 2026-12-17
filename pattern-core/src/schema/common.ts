import Type from "typebox";

// The format is one set of named definitions, spread over the files in this
// folder and merged in pattern.ts, so that recursive parts (expressions, stitch
// entries and row entries contain themselves) can refer to each other by name
// with `Type.Ref`. Every definition is an object: TypeBox infers precise static
// types through objects, but infers `any` where a union refers back to itself.
// Unions are therefore written inline, by functions such as `expression()`, as
// unions of references to object definitions.
//
// Property order in each object is the order `serialize` writes keys in.

/** Objects in the format allow no properties beyond those defined. */
export const closed = { additionalProperties: false } as const;

/** Lowercase ASCII letters and digits, in groups separated by `-`. */
export const slug = () => Type.String({ pattern: "^[a-z0-9]+(-[a-z0-9]+)*$" });

/** Any text, for people. */
export const label = () => Type.Optional(Type.String());

export const commonDefinitions = {
	definition: Type.Object({ slug: slug(), label: label() }, closed),
	length: Type.Object(
		{
			value: Type.Number({ exclusiveMinimum: 0 }),
			unit: Type.Enum(["mm", "cm", "in"]),
		},
		closed,
	),
};
