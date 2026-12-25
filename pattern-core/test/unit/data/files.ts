import { fc } from "@fast-check/vitest";
import { write } from "../../../src/index.ts";
import { PATTERNS } from "./arbitraries.ts";

// Arbitraries of files read can't get as far as a pattern from: text in
// another encoding than UTF-8, and text that isn't JSON.

/** Text that isn't JSON, and what JSON.parse says is wrong with it. */
interface NonJson {
	readonly text: string;
	/** JSON.parse's message, which read reports as it is. */
	readonly message: string;
}

const UTF8 = new TextDecoder("utf-8", { fatal: true });

/** Any text: printable ASCII, which JSON is mostly written in, or any code points. */
const TEXT = fc.oneof(fc.string(), fc.string({ unit: "binary" }));

/** Text to save in another encoding: any text, or a pattern file's text. */
const CONTENT = fc.oneof(
	TEXT,
	PATTERNS.map((pattern) => new TextDecoder().decode(write(pattern))),
);

const isUtf8 = (bytes: Uint8Array): boolean => {
	try {
		UTF8.decode(bytes);
		return true;
	} catch {
		return false;
	}
};

/** Text as UTF-16, with the byte order mark Windows tools start such a file with. */
const utf16 = (text: string, littleEndian: boolean): Uint8Array => {
	const bytes = new Uint8Array(2 * (text.length + 1));
	const view = new DataView(bytes.buffer);
	view.setUint16(0, 0xfe_ff, littleEndian);
	for (let index = 0; index < text.length; index += 1) {
		view.setUint16(2 * (index + 1), text.charCodeAt(index), littleEndian);
	}
	return bytes;
};

/** Any of the 256 characters Latin-1 has, U+0000 to U+00FF. */
const LATIN1_CHARACTER = fc
	.integer({ min: 0, max: 0xff })
	.map((code) => String.fromCharCode(code));

/** Text of code points up to U+00FF as Latin-1 (ISO 8859-1): one byte each. */
const latin1 = (text: string): Uint8Array =>
	Uint8Array.from(text, (character) => character.charCodeAt(0));

/**
 * Files of text in another encoding than UTF-8: UTF-16, either byte order,
 * whose byte order mark (`ff fe` or `fe ff`) is never UTF-8; or Latin-1,
 * except where its bytes happen to be UTF-8 too, as ASCII text's are.
 */
const NON_UTF8_FILES: fc.Arbitrary<Uint8Array> = fc.oneof(
	fc
		.tuple(CONTENT, fc.boolean())
		.map(([text, littleEndian]) => utf16(text, littleEndian)),
	fc
		.string({ unit: LATIN1_CHARACTER, minLength: 1 })
		.map(latin1)
		.filter((bytes) => !isUtf8(bytes)),
);

/** JSON.parse's message for text, or nothing for JSON. */
const parseError = (text: string): string | undefined => {
	try {
		JSON.parse(text);
		return undefined;
	} catch (thrown) {
		if (thrown instanceof SyntaxError) {
			return thrown.message;
		}
		throw thrown;
	}
};

/** The byte order mark, which some tools start a UTF-8 file with. */
const BOM = "\ufeff";

/** Text as read decodes it: UTF-8's decoder drops a leading byte order mark. */
const decoded = (text: string): string => {
	if (text.startsWith(BOM)) {
		return text.slice(BOM.length);
	}
	return text;
};

/**
 * Any text but JSON, the empty string included, and some with a byte order
 * mark first. Whether it is JSON, and JSON.parse's message, are of the text
 * read decodes, without the mark.
 */
const NON_JSON_TEXTS: fc.Arbitrary<NonJson> = fc
	.tuple(fc.constantFrom("", BOM), TEXT)
	.map(([mark, text]) => `${mark}${text}`)
	.map((text) => ({ text, message: parseError(decoded(text)) }))
	.filter((parsed): parsed is NonJson => parsed.message !== undefined);

export { NON_JSON_TEXTS, NON_UTF8_FILES };
