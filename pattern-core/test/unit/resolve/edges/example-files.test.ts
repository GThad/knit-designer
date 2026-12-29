import { describe, expect, it } from "vitest";
import { evaluate, expand, join, knit } from "../../../../src/index.ts";
import { EXAMPLE_FILES } from "../../data/example-files.ts";
import { EMPTY_PATTERN } from "../../data/values.ts";

describe("join", () => {
	describe("the linen stitch cowl, seamed into a tube", () => {
		it("sews the end of each row on one side to the end of the same row on the other", () => {
			const pattern =
				EXAMPLE_FILES.find((file) => file.name === "cowl-linen-stitch-aran")
					?.pattern ?? EMPTY_PATTERN;
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const { seams } = join(fabric, pattern.finishing);

			// A cast on row, 100 pattern rows and a bind off row, none of them
			// short: 102 rows, each ending at both side edges.
			expect(
				seams.map((seam) => seam.pairs.map(([a, b]) => [a.row, b.row])),
			).toEqual([Array.from({ length: 102 }, (_, row) => [row, row])]);
		});
	});

	describe.each(
		EXAMPLE_FILES.map((file) => [file.name, file.pattern] as const),
	)("%s", (_, pattern) => {
		it("has no edge issues", () => {
			const { fabric } = knit(expand(evaluate(pattern, undefined)));

			const { issues } = join(fabric, pattern.finishing);

			expect(issues).toEqual([]);
		});
	});
});
