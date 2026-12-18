import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, type Pattern, serialize } from "../../src/index.ts";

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

describe("serialize", () => {
	it("writes top-level keys in schema order with a final newline", () => {
		expect(serialize(minimal([]))).toBe(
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

	it("orders keys at every depth, telling union variants apart by their keys", () => {
		const text = serialize(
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
		const text = serialize(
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
		);
		expect(text.indexOf('"m"')).toBeLessThan(text.indexOf('"s"'));
		expect(text.indexOf('"s"')).toBeLessThan(text.indexOf('"l"'));
	});
});
