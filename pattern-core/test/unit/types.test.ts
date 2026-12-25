import { describe, expect, it } from "vitest";
import type { Pattern } from "../../src/index.ts";

type Rows = Pattern["pieces"][number]["segments"][number]["rows"];

describe("the Pattern type", () => {
	describe("rows nested inside repeats", () => {
		// The typecheck is the action here: each @ts-expect-error fails the
		// typecheck if the line below it compiles.
		it("keep their types precise through recursion", () => {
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
