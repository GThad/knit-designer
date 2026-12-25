import { describe, expect, it } from "vitest";
import { read, SEAM_METHODS } from "../../../src/index.ts";
import { bytesOf } from "../bytes.ts";
import { EMPTY } from "../patterns.ts";
import { SEAM } from "./documents.ts";

describe("the schema", () => {
	describe("a seam", () => {
		it.each(SEAM_METHODS)("can be sewn by %s", (method) => {
			const document = { ...EMPTY, finishing: [{ ...SEAM, method }] };
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({ ok: true, pattern: document });
		});

		it("can't be sewn by a method the library doesn't have", () => {
			const document = {
				...EMPTY,
				finishing: [{ ...SEAM, method: "whipstitch" }],
			};
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'Expected "mattress-stitch".',
						path: "/finishing/0/method",
					},
				],
			});
		});

		it("can't be sewn less than one stitch in", () => {
			const document = { ...EMPTY, finishing: [{ ...SEAM, inset: 0 }] };
			const bytes = bytesOf(JSON.stringify(document));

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
			const { inset: _, ...seam } = SEAM;
			const document = { ...EMPTY, finishing: [seam] };
			const bytes = bytesOf(JSON.stringify(document));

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
