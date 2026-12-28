import { Settings } from "typebox/system";
import { describe, expect, it } from "vitest";
import { read } from "../../../src/index.ts";
import { bytesOf } from "./bytes.ts";

// read with more errors than TypeBox collects. These are examples, not
// properties: each read takes a quarter of a second, as TypeBox walks every
// union around a deep mistake.

describe("read", () => {
	describe("a pattern whose only problem is too deep in unions to report", () => {
		it("reports that there are too many problems, for the whole file", () => {
			// Each level of a sum adds an error for every variant it isn't, 26 in
			// all, so a wrong value 40 levels down gives more errors than TypeBox
			// collects, and every union around it is cut off.
			let expression: unknown = "one";
			for (let level = 0; level < 40; level += 1) {
				expression = { add: [expression, 1] };
			}
			const bytes = bytesOf(
				JSON.stringify({
					version: 1,
					slug: "deep",
					label: "",
					description: "",
					sizes: [],
					gauges: [],
					measurements: [],
					formulas: [{ slug: "deep", label: "", expression }],
					construction: "flat",
					yarns: [],
					pieces: [],
					finishing: [],
				}),
			);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message:
							"The file has more problems than can be reported: it may be damaged.",
						path: "",
					},
				],
			});
		});
	});

	describe("a pattern with a problem before one too deep in unions to report", () => {
		// TypeBox adds a union's own error after its variants', so the cap cuts
		// it off with them. If an upgrade changes that, the deep union is
		// reported here from part of its errors.
		it("reports only the problem before it", () => {
			let expression: unknown = "one";
			for (let level = 0; level < 40; level += 1) {
				expression = { add: [expression, 1] };
			}
			const bytes = bytesOf(
				JSON.stringify({
					version: 1,
					slug: "Not A Slug",
					label: "",
					description: "",
					sizes: [],
					gauges: [],
					measurements: [],
					formulas: [{ slug: "deep", label: "", expression }],
					construction: "flat",
					yarns: [],
					pieces: [],
					finishing: [],
				}),
			);

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message:
							'Expected a slug: lowercase letters and digits, in groups joined by "-".',
						path: "/slug",
					},
				],
			});
		});
	});

	describe("a pattern read while TypeBox has its own error cap", () => {
		it("leaves TypeBox's cap as it was", () => {
			const { maxErrors } = Settings.Get();
			const bytes = bytesOf(
				JSON.stringify({
					version: 1,
					slug: "Not A Slug",
					label: "",
					description: "",
					sizes: [],
					gauges: [],
					measurements: [],
					formulas: [],
					construction: "flat",
					yarns: [],
					pieces: [],
					finishing: [],
				}),
			);

			read(bytes);

			expect(Settings.Get().maxErrors).toEqual(maxErrors);
		});
	});
});
