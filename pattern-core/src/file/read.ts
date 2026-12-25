import Value from "typebox/value";
import { FORMAT_VERSION, PATTERN_SCHEMA } from "../model/schema/pattern.ts";
import type { ReadResult, Step } from "./model/file.ts";

// A pattern file is UTF-8 JSON underneath, but callers only ever see bytes, so
// the storage format can change without changing them.

const DECODER = new TextDecoder("utf-8", { fatal: true });

const decode = (bytes: Uint8Array): Step<string> => {
	try {
		return { ok: true, value: DECODER.decode(bytes) };
	} catch (thrown) {
		// A fatal decoder throws a TypeError on bytes that aren't UTF-8; anything
		// else is a bug here, not a problem with the file.
		if (thrown instanceof TypeError) {
			return {
				ok: false,
				diagnostic: {
					severity: "error",
					rule: "syntax/encoding",
					message: "The file isn't UTF-8 text.",
					path: "",
				},
			};
		}
		throw thrown;
	}
};

const parseJson = (text: string): Step<unknown> => {
	try {
		return { ok: true, value: JSON.parse(text) };
	} catch (thrown) {
		// JSON.parse throws only SyntaxError, for text that isn't JSON.
		if (thrown instanceof SyntaxError) {
			return {
				ok: false,
				diagnostic: {
					severity: "error",
					rule: "syntax/json",
					message: thrown.message,
					path: "",
				},
			};
		}
		throw thrown;
	}
};

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Reads a pattern file into a pattern, checking that it is one.
 *
 * @remarks
 * Never throws: anything wrong with the file comes back as diagnostics.
 *
 * @param bytes - The file's contents.
 * @returns The pattern, or diagnostics saying why the file isn't one this
 * library can read.
 */
export const read = (bytes: Uint8Array): ReadResult => {
	const text = decode(bytes);
	if (!text.ok) {
		return { ok: false, diagnostics: [text.diagnostic] };
	}
	const json = parseJson(text.value);
	if (!json.ok) {
		return { ok: false, diagnostics: [json.diagnostic] };
	}
	if (!isObject(json.value)) {
		return {
			ok: false,
			diagnostics: [
				{
					severity: "error",
					rule: "format/shape",
					message: "A pattern must be a JSON object.",
					path: "",
				},
			],
		};
	}
	const { version } = json.value;
	if (version !== FORMAT_VERSION) {
		return {
			ok: false,
			diagnostics: [
				{
					severity: "error",
					rule: "format/version",
					message: `Only format version ${FORMAT_VERSION} can be read.`,
					path: "/version",
				},
			],
		};
	}
	if (!Value.Check(PATTERN_SCHEMA, json.value)) {
		return {
			ok: false,
			diagnostics: Value.Errors(PATTERN_SCHEMA, json.value).map(
				(schemaError) => ({
					severity: "error",
					rule: "format/shape",
					message: schemaError.message,
					path: schemaError.instancePath,
				}),
			),
		};
	}
	return { ok: true, pattern: json.value };
};
