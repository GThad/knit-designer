import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { type Pattern, read, write } from "../../../src/index.ts";
import { PATTERNS } from "../data/arbitraries.ts";
import { withKeysScrambled } from "../data/arbitrary-modifiers.ts";
import { EXAMPLE_FILES, exampleFileBytes } from "../data/example-files.ts";
import { WRITTEN_FILES } from "../data/files.ts";
import { textOf } from "./bytes.ts";

/** The example files' bytes, as inputs to try first. */
const EXAMPLE_FILE_INPUTS: [Uint8Array][] = EXAMPLE_FILES.map((name) => [
	new Uint8Array(exampleFileBytes(name)),
]);

/** How long a test that reads every example file may take, in milliseconds. */
const EXAMPLE_FILES_TIMEOUT = 60_000;

describe("write", () => {
	describe("a pattern whose keys are in schema order", () => {
		it.prop([PATTERNS])(
			"writes its JSON, indented by 2 spaces, with a final newline",
			(pattern) => {
				const text = textOf(write(pattern));

				expect(text).toBe(`${JSON.stringify(pattern, null, 2)}\n`);
			},
		);
	});

	describe("a pattern whose keys are out of order", () => {
		it.prop([PATTERNS.chain(withKeysScrambled)])(
			"writes every object's keys in schema order, and a record's in its own order",
			({ original, document }) => {
				const text = textOf(write(document));

				expect(text).toBe(`${JSON.stringify(original, null, 2)}\n`);
			},
		);
	});

	describe("a pattern with a negative zero", () => {
		it.prop([PATTERNS])("writes it as 0", (pattern) => {
			const formula = { slug: "zero", label: "" };
			const negative: Pattern = {
				...pattern,
				formulas: [{ ...formula, expression: -0 }],
			};

			const text = textOf(write(negative));

			expect(text).toBe(
				`${JSON.stringify({ ...pattern, formulas: [{ ...formula, expression: 0 }] }, null, 2)}\n`,
			);
		});
	});

	describe("an indent", () => {
		it.prop([PATTERNS, fc.integer({ min: 0, max: 10 })])(
			"indents each level by that many spaces",
			(pattern, indent) => {
				const text = textOf(write(pattern, { indent }));

				expect(text).toBe(`${JSON.stringify(pattern, null, indent)}\n`);
			},
		);
	});

	describe("a pattern read from a file", () => {
		it.prop([WRITTEN_FILES], {
			examples: EXAMPLE_FILE_INPUTS,
			// Examples take the place of generated inputs, so they come on top of
			// the usual count (fast-check's default is 100).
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
			// The example files are large, and reading them all takes longer than
			// Vitest's default of 5 seconds per test under coverage.
			EXAMPLE_FILES_TIMEOUT,
		);
	});
});
