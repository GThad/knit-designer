import { fc } from "@fast-check/vitest";
import { write } from "../../../src/index.ts";
import { PATTERNS } from "./arbitraries.ts";
import { STRINGS } from "./strings.ts";

// Arbitraries of files as bytes: files write writes, and strings saved in
// another encoding than UTF-8, which read can't decode.

const UTF8 = new TextDecoder("utf-8", { fatal: true });

/** Strings to save in another encoding: any string, or a pattern file's. */
const CONTENTS = fc.oneof(
	STRINGS,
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

/** A string as UTF-16, with the byte order mark Windows tools start such a file with. */
const utf16 = (string: string, littleEndian: boolean): Uint8Array => {
	const bytes = new Uint8Array(2 * (string.length + 1));
	const view = new DataView(bytes.buffer);
	view.setUint16(0, 0xfe_ff, littleEndian);
	for (let index = 0; index < string.length; index += 1) {
		view.setUint16(2 * (index + 1), string.charCodeAt(index), littleEndian);
	}
	return bytes;
};

/** Any of the 256 characters Latin-1 has, U+0000 to U+00FF. */
const LATIN1_CHARACTERS = fc
	.integer({ min: 0, max: 0xff })
	.map((code) => String.fromCharCode(code));

/** A string of code points up to U+00FF as Latin-1 (ISO 8859-1): one byte each. */
const latin1 = (string: string): Uint8Array =>
	Uint8Array.from(string, (character) => character.charCodeAt(0));

/**
 * Files of strings in another encoding than UTF-8: UTF-16, either byte order,
 * whose byte order mark (`ff fe` or `fe ff`) is never UTF-8; or Latin-1,
 * except where its bytes happen to be UTF-8 too, as ASCII strings' are.
 */
const NON_UTF8_FILES: fc.Arbitrary<Uint8Array> = fc.oneof(
	fc
		.tuple(CONTENTS, fc.boolean())
		.map(([string, littleEndian]) => utf16(string, littleEndian)),
	fc
		.string({ unit: LATIN1_CHARACTERS, minLength: 1 })
		.map(latin1)
		.filter((bytes) => !isUtf8(bytes)),
);

export { NON_UTF8_FILES };

/** Any pattern's file as write writes it, with the default indent. */
export const WRITTEN_FILES = PATTERNS.map((pattern) => write(pattern));
