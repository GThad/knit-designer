import Value from "typebox/value";
import type { Diagnostic } from "../model/diagnostic.ts";
import { FORMAT_VERSION, PatternSchema } from "../model/schema/pattern.ts";
import type { ReadResult, Step } from "./model/file.ts";

// A pattern file is UTF-8 JSON underneath, but callers only ever see bytes, so
// the storage format can change without changing them.

const decoder = new TextDecoder("utf-8", { fatal: true });

const error = (rule: string, message: string, path = ""): Diagnostic => ({
	severity: "error",
	rule,
	message,
	path,
});

const decode = (bytes: Uint8Array): Step<string> => {
	try {
		return { ok: true, value: decoder.decode(bytes) };
	} catch (thrown) {
		// A fatal decoder throws a TypeError on bytes that aren't UTF-8; anything
		// else is a bug here, not a problem with the file.
		if (thrown instanceof TypeError) {
			return {
				ok: false,
				diagnostic: error("syntax/encoding", "The file isn't UTF-8 text."),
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
				diagnostic: error("syntax/json", thrown.message),
			};
		}
		throw thrown;
	}
};

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const failure = (diagnostics: readonly Diagnostic[]): ReadResult => ({
	ok: false,
	diagnostics,
});

/**
 * Reads a pattern file into a pattern, checking that it is one.
 *
 * @remarks
 * Getting the bytes, from disk, the network or anywhere else, is the caller's
 * job. Never throws: anything wrong with the file comes back as diagnostics.
 *
 * @param bytes - The file's contents.
 * @returns The pattern, or diagnostics saying why the file isn't one this
 * library can read.
 */
export const read = (bytes: Uint8Array): ReadResult => {
	const text = decode(bytes);
	if (!text.ok) {
		return failure([text.diagnostic]);
	}
	const json = parseJson(text.value);
	if (!json.ok) {
		return failure([json.diagnostic]);
	}
	if (!isObject(json.value)) {
		return failure([error("format/shape", "A pattern must be a JSON object.")]);
	}
	const { version } = json.value;
	if (version !== FORMAT_VERSION) {
		return failure([
			error(
				"format/version",
				`Only format version ${FORMAT_VERSION} can be read.`,
				"/version",
			),
		]);
	}
	if (!Value.Check(PatternSchema, json.value)) {
		return failure(
			Value.Errors(PatternSchema, json.value).map((schemaError) =>
				error("format/shape", schemaError.message, schemaError.instancePath),
			),
		);
	}
	return { ok: true, pattern: json.value };
};
