// read and write deal in bytes; the tests mostly reason about the text in them.

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder();

export function bytesOf(text: string): Uint8Array {
	return ENCODER.encode(text);
}

export function textOf(bytes: Uint8Array): string {
	return DECODER.decode(bytes);
}
