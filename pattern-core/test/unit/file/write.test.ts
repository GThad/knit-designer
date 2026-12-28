import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	FORMAT_VERSION,
	type Pattern,
	read,
	write,
} from "../../../src/index.ts";
import { INDENTS, PATTERNS } from "../data/arbitraries.ts";
import { withKeysScrambled } from "../data/arbitrary-modifiers.ts";
import { EXAMPLE_FILES, exampleFileBytes } from "../data/example-files.ts";
import { WRITTEN_FILES } from "../data/files.ts";
import { bytesOf, fileOf } from "./bytes.ts";

// The properties compare bytes, not text decoded from them, which would hide
// a byte order mark at the start.

/** The example files' bytes, as inputs to try first. */
const EXAMPLE_FILE_INPUTS: [Uint8Array][] = EXAMPLE_FILES.map((name) => [
	new Uint8Array(exampleFileBytes(name)),
]);

/**
 * A pattern whose one formula is a negative zero, which PATTERNS generates
 * only now and then, as an input to try first.
 */
const NEGATIVE_ZERO_INPUTS: [Pattern][] = [
	[
		{
			version: FORMAT_VERSION,
			slug: "zero",
			label: "",
			description: "",
			sizes: [],
			gauges: [],
			measurements: [],
			formulas: [{ slug: "zero", label: "", expression: -0 }],
			construction: "flat",
			yarns: [],
			pieces: [],
			finishing: [],
		},
	],
];

/** The parameters of a property that tries the negative zero first. */
const NEGATIVE_ZERO_FIRST = {
	examples: NEGATIVE_ZERO_INPUTS,
	// Examples take the place of generated inputs, so they come on top of the
	// usual count (fast-check's default is 100).
	numRuns:
		(fc.readConfigureGlobal().numRuns ?? 100) + NEGATIVE_ZERO_INPUTS.length,
};

describe("write", () => {
	describe("a pattern whose keys are in schema order", () => {
		it.prop([PATTERNS], NEGATIVE_ZERO_FIRST)(
			"writes its JSON as UTF-8, indented by 2 spaces, with a negative zero as 0 and a final newline",
			(pattern) => {
				const bytes = write(pattern);

				expect(bytes).toEqual(fileOf(pattern));
			},
		);

		it.prop([PATTERNS], NEGATIVE_ZERO_FIRST)(
			"leaves the pattern as it was, negative zero included",
			(pattern) => {
				const before = structuredClone(pattern);

				write(pattern);

				expect(pattern).toEqual(before);
			},
		);
	});

	describe("a pattern whose keys are out of order", () => {
		it.prop([PATTERNS.chain(withKeysScrambled)])(
			"writes every object's keys in schema order, and a record's in its own order",
			({ original, document }) => {
				const bytes = write(document);

				expect(bytes).toEqual(fileOf(original));
			},
		);
	});

	describe("an indent", () => {
		it.prop([PATTERNS, INDENTS])(
			"indents each level by that many spaces",
			(pattern, indent) => {
				const bytes = write(pattern, { indent });

				expect(bytes).toEqual(fileOf(pattern, indent));
			},
		);
	});

	describe("a pattern read from a file with record keys that look like whole numbers", () => {
		it.prop([PATTERNS])(
			"writes those keys first, in ascending order, then the rest in the file's order",
			(pattern) => {
				const formula = { slug: "per-size", label: "" };
				// A JavaScript object would put the keys in its own order, so the
				// file's record is written in by hand; "expression" is a key only
				// formulas have, and this is the one formula.
				const file = bytesOf(
					JSON.stringify({
						...pattern,
						formulas: [{ ...formula, expression: 0 }],
					}).replace(
						'"expression":0',
						'"expression":{"perSize":{"m":1,"36":2,"s":3,"2":4}}',
					),
				);
				const result = read(file);
				if (!result.ok) {
					throw new Error("The file can't be read");
				}

				const bytes = write(result.pattern, { indent: 0 });

				expect(bytes).toEqual(
					bytesOf(
						`${JSON.stringify({
							...pattern,
							formulas: [{ ...formula, expression: 0 }],
						}).replace(
							'"expression":0',
							'"expression":{"perSize":{"2":4,"36":2,"m":1,"s":3}}',
						)}\n`,
					),
				);
			},
		);
	});

	describe("a pattern read from a file", () => {
		it.prop([WRITTEN_FILES], {
			examples: EXAMPLE_FILE_INPUTS,
			numRuns:
				(fc.readConfigureGlobal().numRuns ?? 100) + EXAMPLE_FILE_INPUTS.length,
		})(
			"writes back any file it wrote byte for byte, the example files first",
			(file) => {
				const result = read(file);
				if (!result.ok) {
					throw new Error("The file can't be read");
				}

				const written = write(result.pattern);

				expect(written).toEqual(file);
			},
		);
	});
});
