import Type from "typebox";

// The format is one set of named definitions, spread over the files in this
// folder and merged in pattern.ts, so that recursive parts (expressions,
// operations and row entries contain themselves) can refer to each other by name
// with `Type.Ref`. Every definition is an object: TypeBox infers precise static
// types through objects, but infers `any` where a union refers back to itself.
// Unions are therefore written inline, as constants such as `EXPRESSION` that
// are unions of references to object definitions.
//
// Every union of objects is discriminated: each variant has a `type`, a
// literal no other variant of the union has, first among its keys. An
// expression can also be a bare number, which `typeof` tells apart.
//
// Property order in each object is the order `write` writes keys in.

/**
 * Schema options that make an object allow no properties beyond those it
 * defines, as every object in the format does.
 */
export const CLOSED = { additionalProperties: false } as const;

// Every value has bounds: the least and most its meaning allows, and a most
// far beyond any real pattern's but small enough for code to handle safely.
// The file as a whole has no size limit.

/** The regular expression every slug matches. */
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

/** The most characters (Unicode code points) a slug has. */
export const MAX_SLUG_LENGTH = 500;

/**
 * A slug: an identifier of lowercase ASCII letters and digits, in groups
 * separated by `-`, of at most {@link MAX_SLUG_LENGTH} characters.
 */
export const SLUG = Type.String({
	pattern: SLUG_REGEX.source,
	maxLength: MAX_SLUG_LENGTH,
});

/** The most entries a list of a pattern's parts or a record has. */
export const MAX_LIST_LENGTH = 1000;

/**
 * The most entries a list of instructions has: a segment's rows, a row's
 * operations and a repeat's entries, which can write out every row or
 * stitch of a large piece.
 */
export const MAX_INSTRUCTION_LIST_LENGTH = 10_000;

/** Schema options for a list of a pattern's parts, such as its sizes or pieces. */
export const LIST = { maxItems: MAX_LIST_LENGTH } as const;

/** Schema options for a list of instructions. */
export const INSTRUCTION_LIST = {
	maxItems: MAX_INSTRUCTION_LIST_LENGTH,
} as const;

/**
 * Schema options for a record keyed by slugs, such as a size's
 * measurements: closed, with at most {@link MAX_LIST_LENGTH} entries. A
 * record's schema checks its keys only against the slug's pattern, so
 * `propertyNames` checks their length too.
 */
export const RECORD = {
	...CLOSED,
	propertyNames: SLUG,
	maxProperties: MAX_LIST_LENGTH,
} as const;

/** The sides of the fabric: the right side (`rs`) and the wrong side (`ws`). */
export const SIDES = ["rs", "ws"] as const;

/** A side of the fabric: one of the {@link SIDES}. */
export const SIDE = Type.Enum(SIDES);

/** The units a length can be in. */
export const LENGTH_UNITS = ["mm", "cm", "in"] as const;

/** The most characters (Unicode code points) a label has. */
export const MAX_LABEL_LENGTH = 2000;

/**
 * A label: any text, for people, of at most {@link MAX_LABEL_LENGTH}
 * characters; empty when there is none.
 */
export const LABEL = Type.String({ maxLength: MAX_LABEL_LENGTH });

/**
 * The least a length can be. A shorter one is no use to a knitter, so is a
 * mistake.
 */
export const MIN_AMOUNT = 0.01;

/**
 * The most a positive amount can be: a length, the stitches or rows of a
 * gauge, or the multiple a value is rounded to.
 */
export const MAX_AMOUNT = 100_000;

/** The definitions every part of the format uses: a named definition and a length. */
export const COMMON_DEFINITIONS = {
	definition: Type.Object(
		{
			/** The slug the rest of the pattern refers to it by. */
			slug: SLUG,
			/** Its name, for people; empty when it has none. */
			label: LABEL,
		},
		CLOSED,
	),
	length: Type.Object(
		{
			/** How many of the unit it is. */
			value: Type.Number({ minimum: MIN_AMOUNT, maximum: MAX_AMOUNT }),
			/** The unit it's written in. */
			unit: Type.Enum(LENGTH_UNITS),
		},
		CLOSED,
	),
};
