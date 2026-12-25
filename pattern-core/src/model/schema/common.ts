import Type from "typebox";

// The format is one set of named definitions, spread over the files in this
// folder and merged in pattern.ts, so that recursive parts (expressions,
// operations and row entries contain themselves) can refer to each other by name
// with `Type.Ref`. Every definition is an object: TypeBox infers precise static
// types through objects, but infers `any` where a union refers back to itself.
// Unions are therefore written inline, as constants such as `EXPRESSION` that
// are unions of references to object definitions.
//
// Property order in each object is the order `write` writes keys in.

/**
 * Schema options that make an object allow no properties beyond those it
 * defines, as every object in the format does.
 */
export const CLOSED = { additionalProperties: false } as const;

/** The regular expression every slug matches. */
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

/** {@link SLUG_REGEX}'s source, as a JSON Schema `pattern`. */
export const SLUG_PATTERN = SLUG_REGEX.source;

/**
 * A slug: an identifier of lowercase ASCII letters and digits, in groups
 * separated by `-`.
 */
export const SLUG = Type.String({ pattern: SLUG_PATTERN });

/** A side of the fabric: the right side (`rs`) or the wrong side (`ws`). */
export const SIDE = Type.Enum(["rs", "ws"]);

/** A label: any text, for people; empty when there is none. */
export const LABEL = Type.String();

/** The definitions every part of the format uses: a named definition and a length. */
export const COMMON_DEFINITIONS = {
	definition: Type.Object({ slug: SLUG, label: LABEL }, CLOSED),
	length: Type.Object(
		{
			value: Type.Number({ exclusiveMinimum: 0 }),
			unit: Type.Enum(["mm", "cm", "in"]),
		},
		CLOSED,
	),
};
