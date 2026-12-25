import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, type Pattern, read, write } from "../../src/index.ts";
import { textOf } from "./bytes.ts";
import { EXAMPLES, exampleBytes } from "./examples.ts";
import { EMPTY } from "./patterns.ts";

/** A pattern with the given pieces, its keys in reverse schema order. */
const outOfOrder = (pieces: Pattern["pieces"]): Pattern =>
	Object.fromEntries(
		Object.entries({ ...EMPTY, label: "Swatch", pieces }).reverse(),
	) as Pattern;

/** The keys in a file's text, in the order written. */
const keysIn = (text: string): string[] =>
	[...text.matchAll(/"(?<key>[A-Za-z]+)":/gu)].map(({ groups }) => {
		const { key = "" } = groups ?? {};
		return key;
	});

describe("write", () => {
	describe("a pattern whose keys are out of order", () => {
		it("writes the top-level keys in schema order, with a final newline", () => {
			const pattern = outOfOrder([]);

			const text = textOf(write(pattern));

			expect(text).toBe(
				`${JSON.stringify(
					{
						version: FORMAT_VERSION,
						slug: "test",
						label: "Swatch",
						description: "",
						sizes: [],
						gauges: [],
						measurements: [],
						formulas: [],
						construction: "flat",
						yarns: [],
						pieces: [],
						finishing: [],
					},
					null,
					2,
				)}\n`,
			);
		});

		it("orders keys at every depth, telling union variants apart by their keys", () => {
			const pattern = outOfOrder([
				{
					segments: [
						{
							rows: [
								{
									short: true,
									operations: [
										{
											times: { untilRemaining: 0 },
											repeat: [{ yarn: "mc", stitch: "k" }],
										},
									],
								},
							],
							label: "",
							slug: "body",
							type: "pattern",
						},
					],
					firstRow: "rs",
					label: "",
					slug: "panel",
				},
			]);

			const text = textOf(write(pattern));

			expect(keysIn(text.slice(text.indexOf('"pieces"')))).toEqual([
				"pieces",
				"slug",
				"label",
				"firstRow",
				"segments",
				"type",
				"slug",
				"label",
				"rows",
				"operations",
				"repeat",
				"stitch",
				"yarn",
				"times",
				"untilRemaining",
				"short",
				"finishing",
			]);
		});
	});

	describe("an indent", () => {
		it("indents each level by that many spaces", () => {
			const pattern = outOfOrder([]);

			const text = textOf(write(pattern, { indent: 4 }));

			expect(text).toBe(`${JSON.stringify(JSON.parse(text), null, 4)}\n`);
		});
	});

	describe("a record whose keys are data", () => {
		it("keeps the keys in their order, as perSize's sizes", () => {
			const pattern = outOfOrder([
				{
					slug: "panel",
					label: "",
					firstRow: "rs",
					segments: [
						{
							type: "pattern",
							slug: "body",
							label: "",
							rows: [{ repeat: [], times: { perSize: { m: 2, s: 1, l: 3 } } }],
						},
					],
				},
			]);

			const text = textOf(write(pattern));

			expect(keysIn(text.slice(text.indexOf('"perSize"')))).toEqual([
				"perSize",
				"m",
				"s",
				"l",
				"finishing",
			]);
		});
	});

	describe("a pattern read from a file", () => {
		it.each(EXAMPLES)("writes the file back byte for byte: %s", (name) => {
			const file = exampleBytes(name);
			const result = read(file);
			if (!result.ok) {
				throw new Error(`${name}.json can't be read`);
			}

			const written = write(result.pattern);

			expect(Buffer.from(written)).toEqual(file);
		});
	});
});
