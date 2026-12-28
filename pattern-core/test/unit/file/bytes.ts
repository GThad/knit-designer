// read and write deal in bytes; the tests mostly reason about the text in them.

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder();

function bytesOf(text: string): Uint8Array {
	return ENCODER.encode(text);
}

function textOf(bytes: Uint8Array): string {
	return DECODER.decode(bytes);
}

/** A value as JSON text, as JSON.stringify writes it but with a negative zero as `-0`, not `0`. */
function jsonOf(value: unknown): string {
	if (Object.is(value, -0)) {
		return "-0";
	}
	if (Array.isArray(value)) {
		return `[${value.map(jsonOf).join(",")}]`;
	}
	if (typeof value === "object" && value !== null) {
		const entries = Object.entries(value).map(
			([key, item]) => `${JSON.stringify(key)}:${jsonOf(item)}`,
		);
		return `{${entries.join(",")}}`;
	}
	return JSON.stringify(value);
}

/** A file of a JSON document, with each negative zero in it written as `-0`. */
function fileOf(document: unknown): Uint8Array {
	return bytesOf(jsonOf(document));
}

export { bytesOf, fileOf, textOf };
