import type { Diagnostic } from "../../model/diagnostic.ts";
import type { Pattern } from "../../model/schema/types.ts";

// The types reading and writing pattern files work with.

/** The result of reading a pattern file: the pattern, or why it can't be read. */
export type ReadResult =
	| { readonly ok: true; readonly pattern: Pattern }
	| { readonly ok: false; readonly diagnostics: readonly Diagnostic[] };

/** How `write` lays out a pattern file. */
export interface WriteOptions {
	/** Spaces per level of indentation. Defaults to 2. */
	readonly indent?: number;
}

/** A step of reading a file: its value, or the diagnostic that stops it. */
export type Step<Value> =
	| { readonly ok: true; readonly value: Value }
	| { readonly ok: false; readonly diagnostic: Diagnostic };

/** The parts of a JSON Schema that decide how a value is laid out. */
export interface SchemaNode {
	readonly $ref?: string;
	readonly properties?: Readonly<Record<string, SchemaNode>>;
	readonly required?: readonly string[];
	readonly patternProperties?: Readonly<Record<string, SchemaNode>>;
	readonly anyOf?: readonly SchemaNode[];
	readonly items?: SchemaNode | readonly SchemaNode[];
}
