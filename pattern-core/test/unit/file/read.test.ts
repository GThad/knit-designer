import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	FORMAT_VERSION,
	type Pattern,
	type ReadIssue,
	type ReadResult,
	read,
	write,
} from "../../../src/index.ts";
import { PATTERNS } from "../data/arbitraries.ts";
import {
	hasRecords,
	pointer,
	pointsInto,
	withAnyValue,
	withNonSlugKey,
	withoutProperty,
	withUnknownProperty,
} from "../data/arbitrary-modifiers.ts";
import { EXAMPLE_FILES, exampleFilePattern } from "../data/example-files.ts";
import { NON_UTF8_FILES } from "../data/files.ts";
import { NON_JSON_STRINGS } from "../data/strings.ts";
import { bytesOf } from "./bytes.ts";

/** The example files' patterns, written with the default indent, as inputs to try first. */
const EXAMPLE_FILE_INPUTS: [Pattern, number][] = EXAMPLE_FILES.map((name) => [
	exampleFilePattern(name),
	2,
]);

function zeroed(value: unknown): unknown {
	if (Object.is(value, -0)) {
		return 0;
	}
	if (Array.isArray(value)) {
		return value.map(zeroed);
	}
	if (typeof value === "object" && value !== null) {
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [key, zeroed(item)]),
		);
	}
	return value;
}

/**
 * A pattern as write writes it and read reads it: with every negative zero
 * as 0, and otherwise the same, so still a pattern.
 */
function normalized(pattern: Pattern): Pattern {
	return zeroed(pattern) as Pattern;
}

/** The issues read reports: none for a pattern it reads. */
function issuesOf(result: ReadResult): readonly ReadIssue[] {
	if (result.ok) {
		return [];
	}
	return result.issues;
}

describe("read", () => {
	describe("a pattern of the right shape", () => {
		it.prop([PATTERNS, fc.integer({ min: 0, max: 10 })], {
			examples: EXAMPLE_FILE_INPUTS,
			// Examples take the place of generated inputs, so they come on top of
			// the usual count (fast-check's default is 100).
			numRuns:
				(fc.readConfigureGlobal().numRuns ?? 100) + EXAMPLE_FILE_INPUTS.length,
		})(
			"reads back any pattern as written, the example files first",
			(pattern, indent) => {
				const bytes = write(pattern, { indent });

				const result = read(bytes);

				expect(result).toEqual({ ok: true, pattern: normalized(pattern) });
			},
		);
	});

	describe("a pattern file with a negative zero", () => {
		it.prop([PATTERNS])("reads it as 0", (pattern) => {
			const formula = { slug: "zero", label: "" };
			// JSON.stringify writes -0 as 0, so the file's -0 is written in by hand;
			// "expression" is a key only formulas have, and this is the one formula.
			const bytes = bytesOf(
				JSON.stringify({
					...pattern,
					formulas: [{ ...formula, expression: 0 }],
				}).replace('"expression":0', '"expression":-0'),
			);

			const result = read(bytes);

			expect(result).toEqual({
				ok: true,
				pattern: {
					...normalized(pattern),
					formulas: [{ ...formula, expression: 0 }],
				},
			});
		});
	});

	describe("bytes that aren't UTF-8 text", () => {
		it.prop([NON_UTF8_FILES])(
			"reports an encoding issue for the whole file, without throwing",
			(bytes) => {
				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "syntax/encoding",
							message: "The file isn't UTF-8 text.",
							path: "",
						},
					],
				});
			},
		);
	});

	describe("text that isn't JSON", () => {
		it.prop([NON_JSON_STRINGS])(
			"reports a JSON issue for the whole file, in JSON.parse's words, without throwing",
			({ string, message }) => {
				const bytes = bytesOf(string);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [{ rule: "syntax/json", message, path: "" }],
				});
			},
		);
	});

	describe("a document that isn't an object", () => {
		it.prop([
			fc
				.jsonValue()
				.filter(
					(value) =>
						typeof value !== "object" || value === null || Array.isArray(value),
				),
		])("reports the wrong shape for the whole file", (value) => {
			const bytes = bytesOf(JSON.stringify(value));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: "A pattern must be a JSON object.",
						path: "",
					},
				],
			});
		});
	});

	describe("a pattern of another format version", () => {
		it.prop([
			PATTERNS,
			fc.jsonValue().filter((value) => value !== FORMAT_VERSION),
		])("reports the version", (pattern, version) => {
			const bytes = bytesOf(JSON.stringify({ ...pattern, version }));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/version",
						message: `Only format version ${FORMAT_VERSION} can be read.`,
						path: "/version",
					},
				],
			});
		});
	});

	describe("a pattern without a version", () => {
		it.prop([PATTERNS])(
			"reports the missing version like any missing property",
			(pattern) => {
				const { version: _, ...unversioned } = pattern;
				const bytes = bytesOf(JSON.stringify(unversioned));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: 'Missing the property "version".',
							path: "",
						},
					],
				});
			},
		);
	});

	describe("a pattern without one of its properties", () => {
		it.prop([PATTERNS.chain(withoutProperty)])(
			"reports the missing property on the pattern",
			({ document, key }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `Missing the property ${JSON.stringify(key)}.`,
							path: "",
						},
					],
				});
			},
		);
	});

	describe("a pattern with a property no object of its shape has", () => {
		it.prop([PATTERNS.chain(withUnknownProperty)])(
			"reports only that property, at any depth",
			({ document, key, path }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `There's no property ${JSON.stringify(key)} here.`,
							path: pointer(path, key),
						},
					],
				});
			},
		);
	});

	describe("a pattern with a record key that isn't a slug", () => {
		it.prop([PATTERNS.filter(hasRecords).chain(withNonSlugKey)])(
			"reports only that key, at any depth",
			({ document, key, path }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: `The key ${JSON.stringify(key)} isn't a slug: use lowercase letters and digits, in groups joined by "-".`,
							path: pointer(path, key),
						},
					],
				});
			},
		);
	});

	describe("a pattern with an arithmetic operation of more than two operands", () => {
		it.prop([PATTERNS])(
			"reports the operands once, on the operation",
			(pattern) => {
				const bytes = bytesOf(
					JSON.stringify({
						...pattern,
						formulas: [
							{ slug: "sum", label: "", expression: { add: [1, 2, 3, 4] } },
						],
					}),
				);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: "Expected exactly 2 items.",
							path: "/formulas/0/expression/add",
						},
					],
				});
			},
		);
	});

	describe("a pattern with an arithmetic operation of one operand", () => {
		it.prop([PATTERNS])("reports the operands on the operation", (pattern) => {
			const bytes = bytesOf(
				JSON.stringify({
					...pattern,
					formulas: [{ slug: "sum", label: "", expression: { add: [1] } }],
				}),
			);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: "Expected exactly 2 items.",
						path: "/formulas/0/expression/add",
					},
				],
			});
		});
	});

	describe("a pattern with a value that is no variant of its union", () => {
		it.prop([PATTERNS])(
			"reports every variant the value could be",
			(pattern) => {
				const bytes = bytesOf(
					JSON.stringify({
						...pattern,
						formulas: [{ slug: "list", label: "", expression: [1, 2] }],
					}),
				);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message:
								'Expected a number, or an object with "perSize", or an object with "formula", or an object with "measurement", or an object with "gauge" and "of", or an object with "add", or an object with "subtract", or an object with "multiply", or an object with "divide", or an object with "round", "to" and "direction".',
							path: "/formulas/0/expression",
						},
					],
				});
			},
		);
	});

	describe("a pattern with problems in another order than its schema's", () => {
		it.prop([PATTERNS])(
			"reports them in document order, a missing property first",
			(pattern) => {
				const { label: _, ...unlabeled } = pattern;
				// The slug keeps its place near the start; the unknown property
				// comes last.
				const bytes = bytesOf(
					JSON.stringify({ ...unlabeled, slug: "Not A Slug", extra: true }),
				);

				const result = read(bytes);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "format/shape",
							message: 'Missing the property "label".',
							path: "",
						},
						{
							rule: "format/shape",
							message:
								'Expected a slug: lowercase letters and digits, in groups joined by "-".',
							path: "/slug",
						},
						{
							rule: "format/shape",
							message: 'There\'s no property "extra" here.',
							path: "/extra",
						},
					],
				});
			},
		);
	});

	describe("a pattern with any value replaced by any JSON value", () => {
		it.prop([PATTERNS.chain(withAnyValue)])(
			"points every issue into the file, without throwing",
			({ document }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(
					issuesOf(result).filter((issue) => !pointsInto(document, issue.path)),
				).toEqual([]);
			},
		);
	});
});
