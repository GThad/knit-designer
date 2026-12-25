import { describe, expect, it } from "vitest";
import { read } from "../../../src/index.ts";
import { textOf } from "../bytes.ts";
import { type Rows, withRows } from "./files.ts";

describe("the schema", () => {
	describe("entries nested inside repeats", () => {
		it("accepts them when each is well formed", () => {
			const bytes = withRows([
				{
					repeat: [
						{
							operations: [{ repeat: [{ stitch: "k", yarn: "mc" }], times: 2 }],
							short: false,
						},
					],
					times: { add: [1, { perSize: { s: 1 } }] },
				},
			]);

			const result = read(bytes);

			expect(result).toEqual({ ok: true, pattern: JSON.parse(textOf(bytes)) });
		});

		it("rejects a misspelt key deep inside", () => {
			const bytes = withRows([
				{
					operations: [{ repeat: [{ stitch: "k", yarnn: "mc" }], times: 2 }],
					short: false,
				},
			]);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'Missing the property "yarn".',
						path: "/pieces/0/segments/0/rows/0/operations/0/repeat/0",
					},
					{
						rule: "format/shape",
						message: 'There\'s no property "yarnn" here.',
						path: "/pieces/0/segments/0/rows/0/operations/0/repeat/0/yarnn",
					},
				],
			});
		});
	});

	describe("its static types", () => {
		// The typecheck is the action here: each @ts-expect-error fails the
		// typecheck if the line below it compiles.
		it("stay precise through recursion", () => {
			const rows: Rows = [
				{
					repeat: [
						{
							operations: [{ repeat: [], times: { untilRemaining: 0 } }],
							short: false,
						},
					],
					times: { add: [1, { multiply: [2, { perSize: { s: 3 } }] }] },
				},
			];
			const wrongExpression: Rows = [
				{
					repeat: [],
					times: {
						add: [
							1,
							// @ts-expect-error A number deep inside an expression can't be text.
							{ perSize: { s: "3" } },
						],
					},
				},
			];
			const wrongStitch: Rows = [
				{
					operations: [
						{
							repeat: [
								// @ts-expect-error Stitch entries deep inside repeats are checked too.
								{ repeat: [{ operation: 1 }], times: 1 },
							],
							times: 1,
						},
					],
					short: false,
				},
			];

			expect([rows, wrongExpression, wrongStitch]).toHaveLength(3);
		});
	});
});
