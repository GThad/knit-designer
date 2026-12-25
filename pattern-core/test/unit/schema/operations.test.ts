import { describe, expect, it } from "vitest";
import { read, STITCHES } from "../../../src/index.ts";
import { withOperation } from "./files.ts";

describe("the schema", () => {
	describe("a stitch", () => {
		it.each(STITCHES)("can be %s", (stitch) => {
			const bytes = withOperation({ stitch, yarn: "mc" });

			const result = read(bytes);

			expect(result.ok).toBe(true);
		});

		it("can't be a stitch the library doesn't have", () => {
			const bytes = withOperation({ stitch: "k3tog", yarn: "mc" });

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: expect.stringContaining('"k2tog"'),
						path: "/pieces/0/segments/0/rows/0/operations/0/stitch",
					},
				],
			});
		});

		it("can't be an abbreviation in another case", () => {
			const bytes = withOperation({ stitch: "K2TOG", yarn: "mc" });

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: expect.stringContaining('"k2tog"'),
						path: "/pieces/0/segments/0/rows/0/operations/0/stitch",
					},
				],
			});
		});

		it("can't be a move of the needles alone", () => {
			const bytes = withOperation({ stitch: "pass-over", yarn: "mc" });

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: expect.stringContaining('"k2tog"'),
						path: "/pieces/0/segments/0/rows/0/operations/0/stitch",
					},
				],
			});
		});

		it("can't be worked without a yarn", () => {
			const bytes = withOperation({ stitch: "k", yarn: null });

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: "Expected text.",
						path: "/pieces/0/segments/0/rows/0/operations/0/yarn",
					},
				],
			});
		});
	});
});
