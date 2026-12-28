// read and write deal in bytes; the tests mostly write the text in them.

const ENCODER = new TextEncoder();

export function bytesOf(text: string): Uint8Array {
	return ENCODER.encode(text);
}
