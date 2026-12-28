import type { TLocalizedValidationError } from "typebox/error";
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
			/** Why not: every problem found. */
			readonly issues: readonly ReadIssue[];
	  };

/** How {@link write} lays out a pattern file. */
export interface WriteOptions {
	/**
	 * Spaces per level of indentation.
	 *
	 * @defaultValue 2
	 */
	readonly indent?: number;
}

/**
 * The parts of a JSON Schema that decide how {@link write} lays out a value
 * and how {@link read} reports a value that doesn't match. Each is the JSON
 * Schema keyword of the same name.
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
	/** The JSON type a value must have. */
	readonly type?: string;
	/** The values a value must be one of. */
	readonly enum?: readonly unknown[];
}

/** A place TypeBox reports an error at: in the schema, and in the value. */
export interface ErrorPlace {
	/** Where in the schema, as TypeBox's schema path (`#/properties/…`). */
	readonly schemaPath: string;
	/** Where in the value, as a JSON Pointer. */
	readonly instancePath: string;
}

/** TypeBox's errors for a document, looked up by place. */
export interface ErrorIndex {
	/** The document the errors are for. */
	readonly document: unknown;
	/** The errors at each place, keyed by the place as a JSON array. */
	readonly errorsAt: ReadonlyMap<string, readonly TLocalizedValidationError[]>;
	/** For each union's schema path, the instance paths it has its `anyOf` error at. */
	readonly unions: ReadonlyMap<string, readonly string[]>;
	/** The variant chosen of each union, keyed as `errorsAt` is, once it is worked out. */
	readonly chosen: Map<string, string | null>;
}
