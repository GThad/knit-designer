// read and write deal in bytes; the tests mostly write the text in them.

const ENCODER = new TextEncoder();

export function bytesOf(text: string): Uint8Array {
	return ENCODER.encode(text);
}

/**
 * A value's JSON as UTF-8, indented by `indent` spaces, with a final newline:
 * the layout write promises. `JSON.stringify` writes a negative zero as 0.
 */
export function fileOf(value: unknown, indent = 2): Uint8Array {
	return bytesOf(`${JSON.stringify(value, null, indent)}\n`);
}
