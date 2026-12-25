import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, type Pattern, write } from "../../src/index.ts";
import { textOf } from "./bytes.ts";
import { EMPTY } from "./patterns.ts";

// Keys are given in reverse schema order, so the tests show write reordering
// them.
const minimal = (pieces: Pattern["pieces"]): Pattern =>
	Object.fromEntries(
		Object.entries({ ...EMPTY, label: "Swatch", pieces }).reverse(),
	) as Pattern;

const keysIn = (text: string): string[] =>
	[...text.matchAll(/"(?<key>[A-Za-z]+)":/gu)].map(({ groups }) => {
		const { key = "" } = groups ?? {};
		return key;
	});

describe("write", () => {
	it("writes top-level keys in schema order with a final newline", () => {
		expect(textOf(write(minimal([])))).toBe(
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
					operations: [],
					pieces: [],
					seamMethods: [],
					finishing: [],
				},
				null,
				2,
			)}\n`,
		);
	});

	it("indents by the number of spaces asked for", () => {
		const text = textOf(write(minimal([]), { indent: 4 }));
		expect(text).toBe(`${JSON.stringify(JSON.parse(text), null, 4)}\n`);
		expect(text).toContain('\n    "version"');
	});

	it("orders keys at every depth, telling union variants apart by their keys", () => {
		const text = textOf(
			write(
				minimal([
					{
						segments: [
							{
								gauge: null,
								rows: [
									{
										short: true,
										stitches: [
											{
												times: { untilRemaining: 0 },
												repeat: [{ yarn: "mc", operation: "k" }],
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
				]),
			),
		);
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
			"stitches",
			"repeat",
			"operation",
			"yarn",
			"times",
			"untilRemaining",
			"short",
			"gauge",
			"seamMethods",
			"finishing",
		]);
	});

	it("keeps the order of keys that are data, such as perSize's sizes", () => {
		const text = textOf(
			write(
				minimal([
					{
						slug: "panel",
						label: "",
						firstRow: "rs",
						segments: [
							{
								type: "pattern",
								slug: "body",
								label: "",
								gauge: null,
								rows: [
									{
										repeat: [],
										times: { perSize: { m: 2, s: 1, l: 3 } },
									},
								],
							},
						],
					},
				]),
			),
		);
		expect(text.indexOf('"m"')).toBeLessThan(text.indexOf('"s"'));
		expect(text.indexOf('"s"')).toBeLessThan(text.indexOf('"l"'));
	});
});
