import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { type Pattern, read, write } from "../../../src/index.ts";
import { WRITTEN_FILES } from "../data/arbitraries/files.ts";
import { withKeysScrambled } from "../data/arbitraries/modifiers.ts";
import { INDENTS, PATTERNS } from "../data/arbitraries/patterns.ts";
import { EXAMPLE_FILE_BYTES } from "../data/example-files.ts";
import { NEGATIVE_ZERO_PATTERN } from "../data/values.ts";
import { bytesOf } from "./bytes.ts";
import { indentsIn, keysIn, keysOf, levelsIn, textOf } from "./layout.ts";
import { normalized } from "./normalized.ts";

// Each property checks one thing write promises about the file, read from
// its text, rather than comparing the whole file with one built the way write
// builds it.

/** A pattern with a negative zero, in a property's argument shape, as an input to try first. */
const NEGATIVE_ZERO_INPUTS: [Pattern][] = [[NEGATIVE_ZERO_PATTERN]];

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
			"writes JSON that parses back to the pattern, with a negative zero as 0, a negative zero first",
			(pattern) => {
				const bytes = write(pattern);

				expect(JSON.parse(textOf(bytes))).toEqual(normalized(pattern));
			},
		);

		it.prop([PATTERNS])(
			"writes UTF-8 that starts with the pattern's opening brace, with no byte order mark",
			(pattern) => {
				const bytes = write(pattern);

				expect(textOf(bytes).at(0)).toBe("{");
			},
		);

		it.prop([PATTERNS])(
			"ends the file with one newline, after the closing brace",
			(pattern) => {
				const bytes = write(pattern);

				expect(textOf(bytes).slice(-2)).toBe("}\n");
			},
		);

		it.prop([PATTERNS])(
			"writes every object's keys in schema order, and a record's in its own order",
			(pattern) => {
				const bytes = write(pattern);

				expect(keysIn(textOf(bytes))).toEqual(keysOf(pattern));
			},
		);

		it.prop([PATTERNS], NEGATIVE_ZERO_FIRST)(
			"leaves the pattern as it was, a negative zero first",
			(pattern) => {
				const before = structuredClone(pattern);

				write(pattern);

				expect(pattern).toEqual(before);
			},
		);
	});

	describe("a pattern whose keys are out of order", () => {
		it.prop([PATTERNS.chain(withKeysScrambled)])(
			"writes the same file as for its keys in schema order",
			({ original, document }) => {
				const bytes = write(document);

				expect(bytes).toEqual(write(original));
			},
		);
	});

	describe("an indent", () => {
		it.prop([PATTERNS, INDENTS])(
			"indents each line by that many spaces for each object or array it is inside",
			(pattern, indent) => {
				const text = textOf(write(pattern, { indent }));

				expect(indentsIn(text)).toEqual(
					levelsIn(text).map((level) => level * indent),
				);
			},
		);
	});

	describe("an indent of 0", () => {
		it.prop([PATTERNS])("writes the file on one line", (pattern) => {
			const bytes = write(pattern, { indent: 0 });

			expect(textOf(bytes).slice(0, -1)).not.toContain("\n");
		});
	});

	describe("no indent", () => {
		it.prop([PATTERNS])(
			"writes the same file as for an indent of 2",
			(pattern) => {
				const bytes = write(pattern);

				expect(bytes).toEqual(write(pattern, { indent: 2 }));
			},
		);
	});

	describe("a pattern read from a file with record keys that look like whole numbers", () => {
		it("writes those keys first, in ascending order, then the rest in the file's order", () => {
			const result = read(
				bytesOf(
					'{"version":2,"slug":"scarf","label":"","description":"","sizes":[{"slug":"one-size","label":"","measurements":{}}],"gauges":[],"measurements":[],"formulas":[{"slug":"cast-on","label":"","expression":{"type":"perSize","values":{"m":1,"36":2,"s":3,"2":4}}}],"construction":"flat","yarns":[],"pieces":[],"finishing":[]}',
				),
			);
			if (!result.ok) {
				throw new Error("The file can't be read");
			}

			const bytes = write(result.pattern);

			expect(keysIn(textOf(bytes))).toEqual([
				"version",
				"slug",
				"label",
				"description",
				"sizes",
				"slug",
				"label",
				"measurements",
				"gauges",
				"measurements",
				"formulas",
				"slug",
				"label",
				"expression",
				"type",
				"values",
				"2",
				"36",
				"m",
				"s",
				"construction",
				"yarns",
				"pieces",
				"finishing",
			]);
		});
	});

	describe("a pattern read from a file", () => {
		it.prop([WRITTEN_FILES], {
			examples: EXAMPLE_FILE_BYTES.map((bytes) => [bytes]),
			// Examples take the place of generated inputs, so they come on top of
			// the usual count (fast-check's default is 100).
			numRuns:
				(fc.readConfigureGlobal().numRuns ?? 100) + EXAMPLE_FILE_BYTES.length,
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
