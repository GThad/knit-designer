import { fc } from "@fast-check/vitest";
import { write } from "../../../src/index.ts";
import { PATTERNS } from "./arbitraries.ts";
import { TEXT } from "./texts.ts";

// Arbitraries of files as bytes: text saved in another encoding than UTF-8,
// which read can't decode.

const UTF8 = new TextDecoder("utf-8", { fatal: true });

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

export { NON_UTF8_FILES };
