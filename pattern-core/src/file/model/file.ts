import type { Pattern } from "../../model/schema/types.ts";

// The types reading and writing pattern files work with.

/** The rules {@link read} checks a file by, each named `category/rule`. */
export const READ_RULES = [
	// The bytes aren't UTF-8 text.
	"syntax/encoding",
	// The text isn't JSON.
	"syntax/json",
	// The JSON isn't a pattern: it doesn't match the format's schema.
	"format/shape",
	// The file is of a format version this library doesn't read.
	"format/version",
	// Two definitions the pattern refers to by slug have the same one, so a
	// reference to it could mean either: two of the pattern's sizes,
	// measurements, gauges, formulas, yarns and pieces, or the pattern and one
	// of them, or two segments of one piece.
	"format/duplicate-slug",
] as const;

/** One of the {@link READ_RULES}. */
export type ReadRule = (typeof READ_RULES)[number];

/**
 * A reason a file can't be read, pointing at where in the file it is.
 *
 * @remarks
 * Every read issue stops the file being read, so none has a severity.
 */
export interface ReadIssue {
	/** The rule the file breaks. */
	readonly rule: ReadRule;
	/** What is wrong, for people. */
	readonly message: string;
	/** Where it is, as a JSON Pointer into the file's JSON; the empty string is the whole file. */
	readonly path: string;
}

/**
 * The result of reading a pattern file: the pattern, or the issues that
 * say why it can't be read.
 */
export type ReadResult =
	| {
			/** True: the file was read. */
			readonly ok: true;
			/** The pattern the file holds. */
			readonly pattern: Pattern;
	  }
	| {
			/** False: the file can't be read. */
			readonly ok: false;
			/** Why not. */
			readonly issues: readonly ReadIssue[];
	  };

/**
 * The indents {@link write} can lay a file out with: 0 to 10 spaces, as many
 * as `JSON.stringify` allows. 0 writes the file on one line.
 */
// biome-ignore lint/style/noMagicNumbers: each indent is its own value, the number JSON.stringify takes.
export const INDENTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

/** Spaces per level of indentation: a whole number from 0 to 10. */
export type Indent = (typeof INDENTS)[number];

/** How {@link write} lays out a pattern file. */
export interface WriteOptions {
	/**
	 * Spaces per level of indentation.
	 *
	 * @defaultValue 2
	 */
	readonly indent?: Indent;
}

/**
 * The parts of a JSON Schema that decide how {@link write} lays out a
 * value. Each is the JSON Schema keyword of the same name.
 */
export interface SchemaNode {
	/** The name of a definition this node stands for. */
	readonly $ref?: string;
	/** An object's properties, in the order their keys are written. */
	readonly properties?: Readonly<Record<string, SchemaNode>>;
	/** The keys an object must have. */
	readonly required?: readonly string[];
	/** A record's entries, whose keys are data and keep their order. */
	readonly patternProperties?: Readonly<Record<string, SchemaNode>>;
	/** A union's variants. */
	readonly anyOf?: readonly SchemaNode[];
	/** An array's items: one schema for every item, or one per position for a tuple. */
	readonly items?: SchemaNode | readonly SchemaNode[];
}
