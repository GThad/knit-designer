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
	INDENTS,
	L_PATTERNS,
	OTHER_VERSIONS,
	PATTERNS,
} from "../data/arbitraries/patterns.ts";
import {
	DEFINITION_LIST_PAIRS,
	earlierSegmentSlugCopies,
	earlierSlugCopies,
	hasSlugCopies,
	otherPieceSegmentSlugCopies,
	topLevelSlugCopiesOntoSegments,
	withSlugCopied,
} from "../data/arbitraries/slugs.ts";
import { SPELLED_PATTERNS } from "../data/arbitraries/spellings.ts";
import { NON_JSON_STRINGS } from "../data/arbitraries/strings.ts";
import { EXAMPLE_FILE_PATTERNS } from "../data/example-files.ts";
import { BOUNDARY_PATTERNS, FORMULA, patternNestedTo } from "../data/values.ts";
import { bytesOf } from "./bytes.ts";
import { normalized } from "./normalized.ts";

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

/**
 * What read returns for a pattern with a slug taken twice, the later
 * definition's at `path`, which is a JSON Pointer or a matcher of one.
 */
function slugTakenTwiceAt(path: unknown) {
	return {
		ok: false,
		issues: [
			{
				rule: "format/duplicate-slug",
				message: "Another definition already has this slug.",
				path,
			},
		],
	} as const;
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
		it.prop([PATTERNS, INDENTS], {
			// Written with the default indent.
			examples: [...EXAMPLE_FILE_PATTERNS, ...BOUNDARY_PATTERNS].map(
				(pattern) => [pattern, 2],
			),
			// Examples take the place of generated inputs, so they come on top of
			// the usual count (fast-check's default is 100).
			numRuns:
				(fc.readConfigureGlobal().numRuns ?? 100) +
				EXAMPLE_FILE_PATTERNS.length +
				BOUNDARY_PATTERNS.length,
		})(
			"reads back any pattern as written, the example files and the patterns at the bounds first",
			(pattern, indent) => {
				const bytes = write(pattern, { indent });

				const result = read(bytes);

				expect(result).toEqual({ ok: true, pattern: normalized(pattern) });
			},
			// Decoding the pattern with every list as long as it can be takes
			// about 2.5 s, so the property takes longer than the default 5 s
			// timeout allows on a slower machine.
			20_000,
		);
	});

	describe("a pattern in any JSON layout and spelling", () => {
		it.prop([SPELLED_PATTERNS])(
			"reads it whatever its whitespace, key order, number spellings, escapes or byte order mark",
			([pattern, text]) => {
				const bytes = bytesOf(text);

				const result = read(bytes);

				expect(result).toEqual({ ok: true, pattern: normalized(pattern) });
			},
			// Spelling and reading patterns with descriptions as long as they can
			// be takes about 1.2 s, and CI runs this file about 4.5 times slower,
			// past the default 5 s timeout.
			20_000,
		);
	});

	describe("a pattern file with a negative zero", () => {
		it.prop([PATTERNS])("reads it as 0", (pattern) => {
			// JSON.stringify writes -0 as 0, so the file's -0 is written in by hand;
			// "expression" is a key only formulas have, and this is the one formula.
			const bytes = bytesOf(
				JSON.stringify({
					...pattern,
					formulas: [{ ...FORMULA, expression: 0 }],
				}).replace('"expression":0', '"expression":-0'),
			);

			const result = read(bytes);

			expect(result).toEqual({
				ok: true,
				pattern: {
					...normalized(pattern),
					formulas: [{ ...FORMULA, expression: 0 }],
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
		it.each([51, 10_000])(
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

	// One property for each pair of the lists whose definitions share slugs,
	// so every pair is tried on every run.
	describe.each(DEFINITION_LIST_PAIRS)(
		"a pattern with a definition in %s whose slug one in %s, after it, has too",
		(earlier, later) => {
			const copies = earlierSlugCopies(earlier, later);
			it.prop([
				PATTERNS.filter(hasSlugCopies(copies)).chain(withSlugCopied(copies)),
			])(
				"reports the slug taken twice, at the later definition",
				({ document, path }) => {
					const bytes = bytesOf(JSON.stringify(document));

					const result = read(bytes);

					expect(result).toEqual(slugTakenTwiceAt(`/${path.join("/")}`));
				},
			);
		},
	);

	describe("a pattern with two segments of one piece of the same slug", () => {
		it.prop([
			PATTERNS.filter(hasSlugCopies(earlierSegmentSlugCopies)).chain(
				withSlugCopied(earlierSegmentSlugCopies),
			),
		])(
			"reports the slug taken twice, at the later segment",
			({ document, path }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect(result).toEqual(slugTakenTwiceAt(`/${path.join("/")}`));
			},
		);
	});

	describe("a pattern with a segment of the same slug as a segment of another piece", () => {
		it.prop([
			PATTERNS.filter(hasSlugCopies(otherPieceSegmentSlugCopies)).chain(
				withSlugCopied(otherPieceSegmentSlugCopies),
			),
		])("reads it", ({ document }) => {
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: true,
				pattern: normalized(document as Pattern),
			});
		});
	});

	describe("a pattern with a segment of the same slug as the pattern or one of its definitions", () => {
		it.prop([
			PATTERNS.filter(hasSlugCopies(topLevelSlugCopiesOntoSegments)).chain(
				withSlugCopied(topLevelSlugCopiesOntoSegments),
			),
		])("reads it", ({ document }) => {
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: true,
				pattern: normalized(document as Pattern),
			});
		});
	});

	describe("a pattern with any value inside it replaced by any JSON value", () => {
		// Replacing the whole pattern or its version can make it of another
		// version, which a test above covers, so the value is any other one. A
		// value replaced by a slug, or by definitions, can take a slug twice,
		// at the replaced value or at a definition after it.
		it.prop([
			PATTERNS.chain(withAnyValue).filter(
				({ path }) =>
					path.length > 1 || (path.length === 1 && path[0] !== "version"),
			),
		])(
			"reads it, or reports the wrong shape for the whole file or a slug taken twice, without throwing",
			({ document }) => {
				const bytes = bytesOf(JSON.stringify(document));

				const result = read(bytes);

				expect([
					[],
					NOT_A_PATTERN.issues,
					slugTakenTwiceAt(expect.any(String)).issues,
				]).toContainEqual(issuesOf(result));
			},
		);
	});
});
