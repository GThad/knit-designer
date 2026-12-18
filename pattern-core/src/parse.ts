import Value from "typebox/value";
import type { Diagnostic } from "./diagnostics.ts";
import { FORMAT_VERSION, PatternSchema } from "./schema/pattern.ts";
import type { Pattern } from "./schema/types.ts";

type JsonResult =
	| { readonly ok: true; readonly value: unknown }
	| { readonly ok: false; readonly message: string };

const readJson = (text: string): JsonResult => {
	try {
		return { ok: true, value: JSON.parse(text) };
	} catch (error) {
		if (error instanceof Error) {
			return { ok: false, message: error.message };
		}
		return { ok: false, message: String(error) };
	}
};

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const failure = (diagnostics: readonly Diagnostic[]): ParseResult => ({
	ok: false,
	diagnostics,
});

/** The result of reading a pattern file: the pattern, or why it can't be read. */
export type ParseResult =
	| { readonly ok: true; readonly pattern: Pattern }
	| { readonly ok: false; readonly diagnostics: readonly Diagnostic[] };

/**
 * Reads a pattern file. Never throws: anything wrong with the text comes back
 * as diagnostics.
 */
export const parse = (text: string): ParseResult => {
	const json = readJson(text);
	if (!json.ok) {
		return failure([
			{
				severity: "error",
				rule: "syntax/json",
				message: json.message,
				path: "",
			},
		]);
	}
	if (!isObject(json.value)) {
		return failure([
			{
				severity: "error",
				rule: "format/shape",
				message: "A pattern must be a JSON object.",
				path: "",
			},
		]);
	}
	const { version } = json.value;
	if (version !== FORMAT_VERSION) {
		return failure([
			{
				severity: "error",
				rule: "format/version",
				message: `Only format version ${FORMAT_VERSION} can be read.`,
				path: "/version",
			},
		]);
	}
	if (!Value.Check(PatternSchema, json.value)) {
		return failure(
			Value.Errors(PatternSchema, json.value).map((error) => ({
				severity: "error",
				rule: "format/shape",
				message: error.message,
				path: error.instancePath,
			})),
		);
	}
	return { ok: true, pattern: json.value };
};
