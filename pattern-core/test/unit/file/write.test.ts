import { fc, it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { type Pattern, read, write } from "../../../src/index.ts";
import { PATTERNS } from "../data/arbitraries.ts";
import { withKeysScrambled } from "../data/arbitrary-modifiers.ts";
import { EXAMPLE_FILES, exampleFileBytes } from "../data/example-files.ts";
import { textOf } from "./bytes.ts";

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
		it.each(EXAMPLE_FILES)("writes the file back byte for byte: %s", (name) => {
			const file = exampleFileBytes(name);
			const result = read(file);
			if (!result.ok) {
				throw new Error(`${name}.json can't be read`);
			}

			const written = write(result.pattern);

			expect(Buffer.from(written)).toEqual(file);
		});
	});
});
