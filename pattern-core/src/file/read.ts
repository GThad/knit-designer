import { Settings } from "typebox/system";
import { DecodeUnsafe } from "typebox/value";
import {
	FORMAT_VERSION,
	PATTERN_SCHEMA,
	PATTERN_VALIDATOR,
} from "../model/schema/pattern.ts";
import type { Pattern } from "../model/schema/types.ts";
import type { ReadResult } from "./model/file.ts";
import { shapeIssues } from "./shape.ts";
import { isObject } from "./utils.ts";

const DECODER = new TextDecoder("utf-8", { fatal: true });

// The most errors TypeBox collects for a file that doesn't match the schema.
// Its default of 8 is too few: one wrong value in an example file gives up to
// 155, since TypeBox reports every variant of every union around it. Past
// about 200, the cap barely changes how long collecting takes, as TypeBox
// walks the whole file anyway.
const MAX_ERRORS = 1000;

/**
 * Reads a pattern file into a pattern, checking that it is one.
 *
 * @remarks
 * Never throws: anything wrong with the file comes back as issues, in
 * document order: an issue at an earlier place in the file comes first. A
 * negative zero in the file is read as 0.
 *
 * @param bytes - The file's contents.
 * @returns The pattern, or issues saying why the file isn't one this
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
	// A file without a version is missing a property like any other.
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
	if (!PATTERN_VALIDATOR.Check(value)) {
		// TypeBox's cap is a setting for the whole process, so it is put back
		// as it was for the app's own uses of TypeBox.
		const { maxErrors } = Settings.Get();
		Settings.Set({ maxErrors: MAX_ERRORS });
		try {
			return {
				ok: false,
				issues: shapeIssues(value, PATTERN_VALIDATOR.Errors(value)),
			};
		} finally {
			Settings.Set({ maxErrors });
		}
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
