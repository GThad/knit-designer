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
import { MAX_DEPTH } from "../../../src/model/schema/pattern.ts";
import { withBadValue } from "../data/arbitraries/bad-values.ts";
import { NON_UTF8_FILES } from "../data/arbitraries/files.ts";
import { hasNodes, KINDS } from "../data/arbitraries/labels.ts";
import {
	hasRecords,
	withAnyValue,
	withNonSlugKey,
	withoutProperty,
	withUnknownProperty,
} from "../data/arbitraries/modifiers.ts";
import {
	L_PATTERNS,
	OTHER_VERSIONS,
	PATTERNS,
} from "../data/arbitraries/patterns.ts";
import { NON_JSON_STRINGS } from "../data/arbitraries/strings.ts";
import { EXAMPLE_FILES, exampleFilePattern } from "../data/example-files.ts";
import { bytesOf } from "./bytes.ts";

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

/**
 * A pattern with nothing in it but one formula, whose expression is `1`
 * rounded again and again, so that the pattern nests `depth` levels deep:
 * the pattern, its formulas and the formula are the first 3, and each round
 * is one more.
 */
function patternNestedTo(depth: number): Pattern {
	let expression: Pattern["formulas"][number]["expression"] = 1;
	for (let level = 4; level <= depth; level += 1) {
		expression = { round: expression, to: 1, direction: "nearest" };
	}
	return {
		version: FORMAT_VERSION,
		slug: "nested",
		label: "",
		description: "",
		sizes: [],
		gauges: [],
		measurements: [],
		formulas: [{ slug: "nested", label: "", expression }],
		construction: "flat",
		yarns: [],
		pieces: [],
		finishing: [],
	};
}

/**
 * Patterns to try first, written with the default indent: the example files,
 * and one nested as deeply as the format allows.
 */
const EXAMPLE_INPUTS: [Pattern, number][] = [
	...EXAMPLE_FILES.map((name): [Pattern, number] => [
		exampleFilePattern(name),
		2,
	]),
	[patternNestedTo(MAX_DEPTH), 2],
];

/** What read returns for a document that isn't a pattern but for its shape. */
const NOT_A_PATTERN = {
	ok: false,
	issues: [
		{
			rule: "format/shape",
			message: "The file isn't a valid pattern.",
			path: "",
		},
	],
} as const satisfies ReadResult;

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
			examples: EXAMPLE_INPUTS,
			// Examples take the place of generated inputs, so they come on top of
			// the usual count (fast-check's default is 100).
			numRuns:
				(fc.readConfigureGlobal().numRuns ?? 100) + EXAMPLE_INPUTS.length,
		})(
			"reads back any pattern as written, the example files and the most deeply nested first",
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
		it.prop([PATTERNS, OTHER_VERSIONS])(
			"reports the version",
			(pattern, version) => {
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
			},
		);
	});

	describe("a pattern without one of its objects' properties", () => {
		it.prop([PATTERNS.chain(withoutProperty)])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with a property no object of its shape has", () => {
		it.prop([PATTERNS.chain(withUnknownProperty)])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern nested more deeply than the format allows", () => {
		// One level too deep, and deep enough to overflow the stack of code that
		// recurses into it, as checking it against the schema once did.
		it.each([MAX_DEPTH + 1, 10_000])(
			"reports the wrong shape for the whole file, without throwing, at %i levels",
			(depth) => {
				// JSON.stringify, as write recurses into the pattern.
				const bytes = bytesOf(JSON.stringify(patternNestedTo(depth)));

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with a record key that isn't a slug", () => {
		it.prop([PATTERNS.filter(hasRecords).chain(withNonSlugKey)])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	// One property for each kind of value the arbitraries label, so a new
	// kind is tried as soon as it's added.
	describe.each(KINDS)(
		'a pattern with a value of the kind "%s" replaced by one that kind can\'t be',
		(kind) => {
			it.prop([L_PATTERNS.filter(hasNodes(kind)).chain(withBadValue(kind))])(
				"reports the wrong shape for the whole file, at any depth",
				({ document }) => {
					const bytes = bytesOf(JSON.stringify(document));

					const result = read(bytes);

					expect(result).toEqual(NOT_A_PATTERN);
				},
			);
		},
	);

	describe("a pattern with any value inside it replaced by any JSON value", () => {
		// Replacing the whole pattern or its version can make it of another
		// version, which a test above covers, so the value is any other one.
		it.prop([
			PATTERNS.chain(withAnyValue).filter(
				({ path }) =>
					path.length > 1 || (path.length === 1 && path[0] !== "version"),
			),
		])(
			"reads it, or reports the wrong shape for the whole file, without throwing",
			({ document }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect([[], NOT_A_PATTERN.issues]).toContainEqual(issuesOf(result));
			},
		);
	});
});
