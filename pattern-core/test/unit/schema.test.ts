import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, type Pattern, read } from "../../src/index.ts";
import { bytesOf } from "./bytes.ts";

type Rows = Pattern["pieces"][number]["segments"][number]["rows"];

const withRows = (rows: unknown): Uint8Array =>
	bytesOf(
		JSON.stringify({
			version: FORMAT_VERSION,
			construction: "flat",
			yarns: [],
			operations: [],
			pieces: [{ slug: "panel", segments: [{ type: "pattern", rows }] }],
		}),
	);

describe("the pattern schema", () => {
	it("checks the shape of nested, recursive entries", () => {
		const nested = [
			{
				repeat: [{ stitches: [{ repeat: [{ operation: "k" }], times: 2 }] }],
				times: { add: [1, { per_size: { s: 1 } }] },
			},
		];
		expect(read(withRows(nested)).ok).toBe(true);
		const misspelt = [
			{ stitches: [{ repeat: [{ operation: "k", yarnn: "mc" }], times: 2 }] },
		];
		expect(read(withRows(misspelt)).ok).toBe(false);
	});

	it("infers precise types through recursion", () => {
		const rows: Rows = [
			{
				repeat: [{ stitches: [{ repeat: [], times: { until_remaining: 0 } }] }],
				times: { add: [1, { multiply: [2, { per_size: { s: 3 } }] }] },
			},
		];
		const wrongExpression: Rows = [
			{
				repeat: [],
				times: {
					add: [
						1,
						// @ts-expect-error A number deep inside an expression can't be text.
						{ per_size: { s: "3" } },
					],
				},
			},
		];
		const wrongStitch: Rows = [
			{
				stitches: [
					{
						repeat: [
							// @ts-expect-error Stitch entries deep inside repeats are checked too.
							{ repeat: [{ operation: 1 }], times: 1 },
						],
						times: 1,
					},
				],
			},
		];
		expect([rows, wrongExpression, wrongStitch]).toHaveLength(3);
	});
});
