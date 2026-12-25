import type { Diagnostic } from "../../model/diagnostic.ts";
import type { Pattern } from "../../model/schema/types.ts";

// The types reading and writing pattern files work with.

/**
 * The result of reading a pattern file: the pattern, or the diagnostics that
 * say why it can't be read.
 */
export type ReadResult =
	| { readonly ok: true; readonly pattern: Pattern }
	| { readonly ok: false; readonly diagnostics: readonly Diagnostic[] };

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
 * The outcome of one stage of reading a file: its value, or the diagnostic
 * that stops reading there.
 *
 * @typeParam Value - What the stage produces.
 */
export type Step<Value> =
	| { readonly ok: true; readonly value: Value }
	| { readonly ok: false; readonly diagnostic: Diagnostic };

/**
 * The parts of a JSON Schema that decide how {@link write} lays out a value.
 * Each is the JSON Schema keyword of the same name.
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
