import { describe, expect, it } from "vitest";
import { read, SEAM_METHODS } from "../../../src/index.ts";
import { withSeam } from "./files.ts";

describe("the schema", () => {
	describe("a seam", () => {
		it.each(SEAM_METHODS)("can be sewn by %s", (method) => {
			const bytes = withSeam({ method });

			const result = read(bytes);

			expect(result.ok).toBe(true);
		});

		it("can't be sewn by a method the library doesn't have", () => {
			const bytes = withSeam({ method: "whipstitch" });

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: expect.stringContaining('"mattress-stitch"'),
						path: "/finishing/0/method",
					},
				],
			});
		});

		it("can't be sewn less than one stitch in", () => {
			const bytes = withSeam({ inset: 0 });

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: "Expected a number of at least 1.",
						path: "/finishing/0/inset",
					},
				],
			});
		});

		it("can't be sewn without an inset", () => {
			const bytes = withSeam({ inset: undefined });

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'Missing the property "inset".',
						path: "/finishing/0",
					},
				],
			});
		});
	});
});
