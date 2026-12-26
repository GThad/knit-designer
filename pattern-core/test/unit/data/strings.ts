import { fc } from "@fast-check/vitest";

// Arbitraries of strings: any string, and strings read decodes but can't
// parse, because they aren't JSON.

/** A string that isn't JSON, and what JSON.parse says is wrong with it. */
interface NonJson {
	readonly string: string;
	/** JSON.parse's message, which read reports as it is. */
	readonly message: string;
}

/** Any string: of printable ASCII, which JSON is mostly written in, or of any code points. */
const STRINGS = fc.oneof(fc.string(), fc.string({ unit: "binary" }));

/** JSON.parse's message for a string, or nothing for JSON. */
const parseError = (string: string): string | undefined => {
	try {
		JSON.parse(string);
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

/** A string as read decodes it: UTF-8's decoder drops a leading byte order mark. */
const decoded = (string: string): string => {
	if (string.startsWith(BOM)) {
		return string.slice(BOM.length);
	}
	return string;
};

/**
 * Any string but JSON, the empty string included, and some with a byte order
 * mark first. Whether it is JSON, and JSON.parse's message, are of the string
 * read decodes, without the mark.
 */
const NON_JSON_STRINGS: fc.Arbitrary<NonJson> = fc
	.tuple(fc.constantFrom("", BOM), STRINGS)
	.map(([mark, string]) => `${mark}${string}`)
	.map((string) => ({ string, message: parseError(decoded(string)) }))
	.filter((parsed): parsed is NonJson => parsed.message !== undefined);

export { NON_JSON_STRINGS, STRINGS };
