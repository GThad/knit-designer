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
	JSON_VALUES,
	withAnyValue,
	withNonSlugKey,
	withUnknownProperty,
} from "../data/arbitrary-modifiers.ts";
import { EXAMPLE_FILES, exampleFilePattern } from "../data/example-files.ts";
import { NON_UTF8_FILES } from "../data/files.ts";
import {
	hasPlaces,
	isBounded,
	isEnumerated,
	isInObjectUnion,
	isInSharingUnion,
	isInUnion,
	isSlug,
	isTuple,
} from "../data/schema-places.ts";
import {
	withNonObjectOfNoVariant,
	withNonSlug,
	withNonSlugs,
	withNumberOutOfRange,
	withObjectOfNoVariant,
	withObjectOfSeveralVariants,
	withoutProperty,
	withValueOutsideEnum,
	withWrongConstant,
	withWrongTupleLength,
	withWrongType,
} from "../data/shape-changes.ts";
import { NON_JSON_STRINGS } from "../data/strings.ts";
import { bytesOf, fileOf } from "./bytes.ts";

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

/** Versions other than the format's: any JSON value but it. */
const OTHER_VERSIONS = JSON_VALUES.filter((value) => value !== FORMAT_VERSION);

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
		it.prop([PATTERNS])("reports the missing version", (pattern) => {
			const { version: _, ...unversioned } = pattern;
			const bytes = bytesOf(JSON.stringify(unversioned));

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

	describe("a pattern of another format version and the wrong shape", () => {
		it.prop([
			fc
				.tuple(PATTERNS, OTHER_VERSIONS)
				.chain(([pattern, version]) =>
					withUnknownProperty({ ...pattern, version }),
				),
		])("reports only the version", ({ document }) => {
			const bytes = bytesOf(JSON.stringify(document));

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

	describe("a pattern with a value of the wrong JSON type", () => {
		it.prop([PATTERNS.chain(withWrongType)])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with a value outside its list of values", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isEnumerated)).chain(withValueOutsideEnum),
		])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with a construction other than flat", () => {
		it.prop([PATTERNS.chain(withWrongConstant)])(
			"reports the wrong shape for the whole file",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with a number below its lower bound, -0 included", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isBounded)).chain(withNumberOutOfRange),
		])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with text that isn't a slug where a slug goes", () => {
		it.prop([PATTERNS.chain(withNonSlug)])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with several slugs that aren't slugs", () => {
		it.prop([PATTERNS.filter(hasPlaces(isSlug, 2)).chain(withNonSlugs)])(
			"reports the wrong shape for the whole file, once",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with a tuple of the wrong length", () => {
		it.prop([PATTERNS.filter(hasPlaces(isTuple)).chain(withWrongTupleLength)])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with an object in a union whose keys no variant names", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isInObjectUnion)).chain(withObjectOfNoVariant),
		])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with an object in a union whose one key several variants name", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isInSharingUnion)).chain(
				withObjectOfSeveralVariants,
			),
		])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with a value in a union of a type no variant has", () => {
		it.prop([
			PATTERNS.filter(hasPlaces(isInUnion)).chain(withNonObjectOfNoVariant),
		])(
			"reports the wrong shape for the whole file, at any depth",
			({ document }) => {
				const bytes = fileOf(document);

				const result = read(bytes);

				expect(result).toEqual(NOT_A_PATTERN);
			},
		);
	});

	describe("a pattern with any value inside it replaced by any JSON value", () => {
		// Replacing the whole pattern or its version can make it of another
		// version, which a test above covers, so the value is any other one.
		it.prop([
			PATTERNS.chain(withAnyValue).filter(
				({ path }) => path !== "" && path !== "/version",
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
