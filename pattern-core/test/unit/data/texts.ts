import { fc } from "@fast-check/vitest";

// Arbitraries of text: any text, and text read decodes but can't parse,
// because it isn't JSON.

/** Text that isn't JSON, and what JSON.parse says is wrong with it. */
interface NonJson {
	readonly text: string;
	/** JSON.parse's message, which read reports as it is. */
	readonly message: string;
}

/** Any text: printable ASCII, which JSON is mostly written in, or any code points. */
const TEXT = fc.oneof(fc.string(), fc.string({ unit: "binary" }));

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

export { NON_JSON_TEXTS, TEXT };
