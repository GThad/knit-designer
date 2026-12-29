import { DecodeUnsafe } from "typebox/value";
import {
	FORMAT_VERSION,
	MAX_DEPTH,
	PATTERN_SCHEMA,
	PATTERN_VALIDATOR,
} from "../model/schema/pattern.ts";
import type { Pattern } from "../model/schema/types.ts";
import type { ReadResult } from "./model/file.ts";
import { isObject, nestsDeeperThan } from "./utils.ts";

const DECODER = new TextDecoder("utf-8", { fatal: true });

/**
 * Reads a pattern file into a pattern, checking that it is one.
 *
 * @remarks
 * Never throws: anything wrong with the file comes back as one issue. Bytes
 * that aren't UTF-8 JSON, a document that isn't an object and a format
 * version other than {@link FORMAT_VERSION} each have their own; any other
 * document that doesn't match the format, including one without a version,
 * is reported as one `format/shape` issue for the whole file, which doesn't
 * say where or why. That includes a value outside the format's bounds, such
 * as a length of 0 or a label too long, a pattern without sizes, and a
 * document that nests arrays and objects too deeply. A negative zero in the
 * file is read as 0.
 *
 * @param bytes - The file's contents.
 * @returns The pattern, or the issue saying why the file isn't one this
 * library can read.
 */
export function read(bytes: Uint8Array): ReadResult {
	let value: unknown;
	try {
		value = JSON.parse(DECODER.decode(bytes));
	} catch (thrown) {
		// The fatal decoder throws only TypeError, for bytes that aren't UTF-8,
		// and JSON.parse only SyntaxError, for text that isn't JSON. Anything
		// else is a bug here, not a problem with the file.
		if (thrown instanceof TypeError) {
			return {
				ok: false,
				issues: [
					{
						rule: "syntax/encoding",
						message: "The file isn't UTF-8 text.",
						path: "",
					},
				],
			};
		}
		if (thrown instanceof SyntaxError) {
			return {
				ok: false,
				issues: [
					{
						rule: "syntax/json",
						message: thrown.message,
						path: "",
					},
				],
			};
		}
		throw thrown;
	}
	if (!isObject(value)) {
		return {
			ok: false,
			issues: [
				{
					rule: "format/shape",
					message: "A pattern must be a JSON object.",
					path: "",
				},
			],
		};
	}
	// A file without a version is missing a property, like one missing any
	// other, so the shape check below reports it.
	const { version } = value;
	if (Object.hasOwn(value, "version") && version !== FORMAT_VERSION) {
		return {
			ok: false,
			issues: [
				{
					rule: "format/version",
					message: `Only format version ${FORMAT_VERSION} can be read.`,
					path: "/version",
				},
			],
		};
	}
	// The validator and the decoder recurse into the document, so one nested
	// too deep would overflow the stack; it is turned away first.
	if (nestsDeeperThan(value, MAX_DEPTH) || !PATTERN_VALIDATOR.Check(value)) {
		// A document of the wrong shape was damaged or edited by hand, which is
		// rare, so read says only that it isn't a pattern, not where or why.
		return {
			ok: false,
			issues: [
				{
					rule: "format/shape",
					message: "The file isn't a valid pattern.",
					path: "",
				},
			],
		};
	}
	// Decoding applies the schema's normalizations, such as a negative zero in
	// an expression read as 0. DecodeUnsafe skips Decode's own check of the
	// value, which repeats the one above and on some values that don't match
	// throws a TypeError instead of saying so. It returns a value of the same
	// shape, so still a pattern.
	return {
		ok: true,
		pattern: DecodeUnsafe(
			PATTERN_SCHEMA.$defs,
			PATTERN_SCHEMA,
			value,
		) as Pattern,
	};
}
