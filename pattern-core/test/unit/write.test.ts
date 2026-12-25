import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, type Pattern, write } from "../../src/index.ts";
import { textOf } from "./bytes.ts";

const minimal = (pieces: Pattern["pieces"]): Pattern => ({
	pieces,
	operations: [],
	yarns: [],
	construction: "flat",
	label: "Swatch",
	version: FORMAT_VERSION,
});

const keysIn = (text: string): string[] =>
	[...text.matchAll(/"(?<key>[a-z_]+)":/gu)].map(({ groups }) => {
		const { key = "" } = groups ?? {};
		return key;
	});

describe("write", () => {
	it("writes top-level keys in schema order with a final newline", () => {
		expect(textOf(write(minimal([])))).toBe(
			`${JSON.stringify(
				{
					version: FORMAT_VERSION,
					label: "Swatch",
					construction: "flat",
					yarns: [],
					operations: [],
					pieces: [],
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
								rows: [
									{
										short: true,
										stitches: [
											{
												times: { until_remaining: 0 },
												repeat: [{ yarn: "mc", operation: "k" }],
											},
										],
										side: "rs",
									},
								],
								type: "pattern",
							},
						],
						slug: "panel",
					},
				]),
			),
		);
		expect(keysIn(text.slice(text.indexOf('"pieces"')))).toEqual([
			"pieces",
			"slug",
			"segments",
			"type",
			"rows",
			"side",
			"stitches",
			"repeat",
			"operation",
			"yarn",
			"times",
			"until_remaining",
			"short",
		]);
	});

	it("keeps the order of keys that are data, such as per_size's sizes", () => {
		const text = textOf(
			write(
				minimal([
					{
						slug: "panel",
						segments: [
							{
								type: "pattern",
								rows: [
									{
										repeat: [],
										times: { per_size: { m: 2, s: 1, l: 3 } },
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
