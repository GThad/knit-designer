import { describe, expect, it } from "vitest";
import { read } from "../../src/index.ts";
import { bytesOf } from "./bytes.ts";
import { EMPTY } from "./data/patterns.ts";

describe("read", () => {
	// How read reports a file that doesn't match the format: one issue for
	// each mistake, where it is. Which files break which of the format's rules
	// is for the property-based tests (#64).

	describe("an object missing a property it must have", () => {
		it("reports the missing property at the object", () => {
			const document = { ...EMPTY, yarns: [{ slug: "mc", label: "" }] };
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'Missing the property "color".',
						path: "/yarns/0",
					},
				],
			});
		});
	});

	describe("an object with a property it doesn't have", () => {
		it("reports the property at its path", () => {
			const document = { ...EMPTY, notes: "hi" };
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'There\'s no property "notes" here.',
						path: "/notes",
					},
				],
			});
		});
	});

	describe("a property whose name has a / or ~ in it", () => {
		it("escapes the name in the issue's path", () => {
			const document = { ...EMPTY, "a/b~c": 1 };
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'There\'s no property "a/b~c" here.',
						path: "/a~1b~0c",
					},
				],
			});
		});
	});

	describe("a value that isn't one of the values allowed", () => {
		it("reports what is allowed", () => {
			const document = { ...EMPTY, construction: "round" };
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({
				ok: false,
				issues: [
					{
						rule: "format/shape",
						message: 'Expected "flat".',
						path: "/construction",
					},
				],
			});
		});
	});

	describe("a list of the wrong length", () => {
		it("reports how many items it must have", () => {
			const document = {
				...EMPTY,
				finishing: [
					{
						seam: [
							{
								piece: "back",
								edge: "left",
								from: null,
								to: null,
								reversed: false,
							},
						],
						yarn: "mc",
						method: "mattress-stitch",
						inset: 1,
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
						message: "Expected exactly 2 items.",
						path: "/finishing/0/seam",
					},
				],
			});
		});
	});

	describe("a value that could be one of several shapes, and is clearly one", () => {
		it("reports only what is wrong with that shape", () => {
			// Its key, metric, says which shape it is meant to be.
			const document = {
				...EMPTY,
				gauges: [
					{
						slug: "main",
						label: "",
						needle: { metric: "3.6mm" },
						stitches: 20,
						width: { value: 10, unit: "cm" },
						rows: 28,
						height: { value: 10, unit: "cm" },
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
							'Expected one of "1.25mm", "1.5mm", "1.75mm", "2mm", "2.25mm", "2.5mm", "2.75mm", "3mm", "3.25mm", "3.5mm", "3.75mm", "4mm", "4.5mm", "5mm", "5.5mm", "6mm", "6.5mm", "7mm", "7.5mm", "8mm", "9mm", "10mm", "12mm", "15mm", "19mm", "20mm", "25mm".',
						path: "/gauges/0/needle/metric",
					},
				],
			});
		});
	});

	describe("a value that could be one of several shapes, and isn't clearly any", () => {
		it("reports the shapes it could be", () => {
			// It names the keys of both shapes, so neither is a better fit.
			const document = {
				...EMPTY,
				gauges: [
					{
						slug: "main",
						label: "",
						needle: { us: "4", metric: "3.5mm" },
						stitches: 20,
						width: { value: 10, unit: "cm" },
						rows: 28,
						height: { value: 10, unit: "cm" },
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
							'Expected an object with "us", or an object with "metric".',
						path: "/gauges/0/needle",
					},
				],
			});
		});
	});
});
