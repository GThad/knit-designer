import { describe, expect, it } from "vitest";
import { read, STITCHES } from "../../../src/index.ts";
import { bytesOf } from "../bytes.ts";
import { EMPTY } from "../patterns.ts";
import { BODY, PANEL } from "./documents.ts";

describe("the schema", () => {
	describe("a stitch", () => {
		it.each(STITCHES)("can be %s", (stitch) => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{
								...BODY,
								rows: [{ operations: [{ stitch, yarn: "mc" }], short: false }],
							},
						],
					},
				],
			};
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({ ok: true, pattern: document });
		});

		it("can't be a stitch the library doesn't have", () => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{
								...BODY,
								rows: [
									{
										operations: [{ stitch: "k3tog", yarn: "mc" }],
										short: false,
									},
								],
							},
						],
					},
				],
			};
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message:
							'Expected one of "k", "p", "k2tog", "ssk", "m1l", "m1r", "sl1p-wyib", "sl1p-wyif", "double-stitch", "slip-knot", "long-tail-cast-on", "pick-up-and-knit", "bo-kwise", "bo-pwise", "fasten-off".',
						path: "/pieces/0/segments/0/rows/0/operations/0/stitch",
					},
				],
			});
		});

		it("can't be an abbreviation in another case", () => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{
								...BODY,
								rows: [
									{
										operations: [{ stitch: "K2TOG", yarn: "mc" }],
										short: false,
									},
								],
							},
						],
					},
				],
			};
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message:
							'Expected one of "k", "p", "k2tog", "ssk", "m1l", "m1r", "sl1p-wyib", "sl1p-wyif", "double-stitch", "slip-knot", "long-tail-cast-on", "pick-up-and-knit", "bo-kwise", "bo-pwise", "fasten-off".',
						path: "/pieces/0/segments/0/rows/0/operations/0/stitch",
					},
				],
			});
		});

		it("can't be a move of the needles alone", () => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{
								...BODY,
								rows: [
									{
										operations: [{ stitch: "pass-over", yarn: "mc" }],
										short: false,
									},
								],
							},
						],
					},
				],
			};
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message:
							'Expected one of "k", "p", "k2tog", "ssk", "m1l", "m1r", "sl1p-wyib", "sl1p-wyif", "double-stitch", "slip-knot", "long-tail-cast-on", "pick-up-and-knit", "bo-kwise", "bo-pwise", "fasten-off".',
						path: "/pieces/0/segments/0/rows/0/operations/0/stitch",
					},
				],
			});
		});

		it("can't be worked without a yarn", () => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{
								...BODY,
								rows: [
									{ operations: [{ stitch: "k", yarn: null }], short: false },
								],
							},
						],
					},
				],
			};
			const bytes = bytesOf(JSON.stringify(document));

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
