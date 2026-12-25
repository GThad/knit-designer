import Type from "typebox";

// The format is one set of named definitions, spread over the files in this
// folder and merged in pattern.ts, so that recursive parts (expressions, stitch
// entries and row entries contain themselves) can refer to each other by name
// with `Type.Ref`. Every definition is an object: TypeBox infers precise static
// types through objects, but infers `any` where a union refers back to itself.
// Unions are therefore written inline, by functions such as `expression()`, as
// unions of references to object definitions.
//
// Property order in each object is the order `write` writes keys in.

/**
 * Schema options that make an object allow no properties beyond those it
 * defines, as every object in the format does.
 */
export const CLOSED = { additionalProperties: false } as const;

/**
 * A slug: an identifier of lowercase ASCII letters and digits, in groups
 * separated by `-`.
 *
 * @returns A new string schema.
 */
export const slug = () => Type.String({ pattern: "^[a-z0-9]+(-[a-z0-9]+)*$" });

/**
 * An optional label: any text, for people.
 *
 * @returns A new optional string schema.
 */
export const label = () => Type.Optional(Type.String());

/** The definitions every part of the format uses: a named definition and a length. */
export const COMMON_DEFINITIONS = {
	definition: Type.Object({ slug: slug(), label: label() }, CLOSED),
	length: Type.Object(
		{
			value: Type.Number({ exclusiveMinimum: 0 }),
			unit: Type.Enum(["mm", "cm", "in"]),
		},
		CLOSED,
	),
};
