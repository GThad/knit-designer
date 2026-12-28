import { fc } from "@fast-check/vitest";
import { write } from "../../../../src/index.ts";
import { PATTERNS } from "./patterns.ts";
import { STRINGS } from "./strings.ts";

// Arbitraries of files as bytes: files write writes, and strings saved in
// another encoding than UTF-8, which read can't decode.

const UTF8 = new TextDecoder("utf-8", { fatal: true });

/** Strings to save in another encoding: any string, or a pattern file's. */
const CONTENTS = fc.oneof(
	STRINGS,
	PATTERNS.map((pattern) => new TextDecoder().decode(write(pattern))),
);

function isUtf8(bytes: Uint8Array): boolean {
	try {
		UTF8.decode(bytes);
		return true;
	} catch {
		return false;
	}
}

/** A string as UTF-16, with the byte order mark Windows tools start such a file with. */
function utf16(string: string, littleEndian: boolean): Uint8Array {
	const bytes = new Uint8Array(2 * (string.length + 1));
	const view = new DataView(bytes.buffer);
	view.setUint16(0, 0xfe_ff, littleEndian);
	for (let index = 0; index < string.length; index += 1) {
		view.setUint16(2 * (index + 1), string.charCodeAt(index), littleEndian);
	}
	return bytes;
}

/**
 * Files of strings as UTF-16, either byte order, whose byte order mark
 * (`ff fe` or `fe ff`) is never UTF-8.
 */
const UTF16_FILES = fc
	.tuple(CONTENTS, fc.boolean())
	.map(([string, littleEndian]) => utf16(string, littleEndian));

/**
 * Files of strings as Latin-1 (ISO 8859-1), except where their bytes happen
 * to be UTF-8 too, as ASCII strings' are. Latin-1 gives each of the 256 bytes
 * a character, so any bytes are a Latin-1 string.
 */
const LATIN1_FILES = fc
	.uint8Array({ minLength: 1 })
	.filter((bytes) => !isUtf8(bytes));

/** Files of strings in another encoding than UTF-8. */
const NON_UTF8_FILES: fc.Arbitrary<Uint8Array> = fc.oneof(
	UTF16_FILES,
	LATIN1_FILES,
);

export { NON_UTF8_FILES };

/** Any pattern's file as write writes it, with the default indent. */
export const WRITTEN_FILES = PATTERNS.map((pattern) => write(pattern));
