// The types checking works with while walking a pattern.

/** A part of a pattern, and where it is, as a JSON Pointer. */
export interface Located<Value> {
	readonly value: Value;
	readonly path: string;
}
