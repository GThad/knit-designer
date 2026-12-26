import Value from "typebox/value";
import { FORMAT_VERSION, PATTERN_SCHEMA } from "../model/schema/pattern.ts";
import type { ReadResult } from "./model/file.ts";
import { shapeIssues } from "./shape.ts";
import { isObject } from "./utils.ts";

const DECODER = new TextDecoder("utf-8", { fatal: true });

/**
 * A JSON.parse reviver that reads a negative zero as 0: no count or length
 * in a pattern tells them apart, and {@link write} writes 0.
 */
const zeroed = (_key: string, value: unknown): unknown => {
	if (Object.is(value, -0)) {
		return 0;
	}
	return value;
};

/**
 * Reads a pattern file into a pattern, checking that it is one.
 *
 * @remarks
 * Never throws: anything wrong with the file comes back as issues. A
 * negative zero in the file is read as 0.
 *
 * @param bytes - The file's contents.
 * @returns The pattern, or issues saying why the file isn't one this
 * library can read.
 */
export const read = (bytes: Uint8Array): ReadResult => {
	let value: unknown;
	try {
		value = JSON.parse(DECODER.decode(bytes), zeroed);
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
	const { version } = value;
	if (version !== FORMAT_VERSION) {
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
	if (!Value.Check(PATTERN_SCHEMA, value)) {
		return {
			ok: false,
			issues: shapeIssues(value),
		};
	}
	return { ok: true, pattern: value };
};
