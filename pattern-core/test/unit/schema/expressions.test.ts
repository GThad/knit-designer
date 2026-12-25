import { describe, expect, it } from "vitest";
import { read } from "../../../src/index.ts";
import { bytesOf } from "../bytes.ts";
import { EMPTY } from "../patterns.ts";
import { ARITHMETIC, BODY, GAUGE, PANEL } from "./documents.ts";

describe("the schema", () => {
	describe("a gauge's needle", () => {
		it.each([
			["a US size", { us: "8" }],
			["a metric size", { metric: "3.5mm" }],
		])("can be named by %s", (_, needle) => {
			const document = { ...EMPTY, gauges: [{ ...GAUGE, needle }] };
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({ ok: true, pattern: document });
		});

		it("can't name both systems", () => {
			const document = {
				...EMPTY,
				gauges: [{ ...GAUGE, needle: { us: "4", metric: "3.5mm" } }],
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

		it("can't name no system", () => {
			const document = { ...EMPTY, gauges: [{ ...GAUGE, needle: {} }] };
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

		it("can't be a metric length", () => {
			const document = {
				...EMPTY,
				gauges: [{ ...GAUGE, needle: { metric: { value: 3.5, unit: "mm" } } }],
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

		it("can't be a size the system doesn't have", () => {
			const document = {
				...EMPTY,
				gauges: [{ ...GAUGE, needle: { metric: "3.6mm" } }],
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

	describe("arithmetic", () => {
		it.each(ARITHMETIC)("can %s two operands", (operation) => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{
								...BODY,
								rows: [{ repeat: [], times: { [operation]: [6, 2] } }],
							},
						],
					},
				],
			};
			const bytes = bytesOf(JSON.stringify(document));

			const result = read(bytes);

			expect(result).toEqual({ ok: true, pattern: document });
		});

		it.each(ARITHMETIC)("can't %s one operand", (operation) => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{ ...BODY, rows: [{ repeat: [], times: { [operation]: [6] } }] },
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
						message: "Expected exactly 2 items.",
						path: `/pieces/0/segments/0/rows/0/times/${operation}`,
					},
				],
			});
		});

		it.each(ARITHMETIC)("can't %s three operands", (operation) => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{
								...BODY,
								rows: [{ repeat: [], times: { [operation]: [6, 2, 1] } }],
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
						message: "Expected exactly 2 items.",
						path: `/pieces/0/segments/0/rows/0/times/${operation}`,
					},
				],
			});
		});
	});

	describe("a count", () => {
		it("can't be text", () => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [{ ...BODY, rows: [{ repeat: [], times: "3" }] }],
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
							'Expected a number, or an object with "perSize", or an object with "formula", or an object with "measurement", or an object with "gauge" and "of", or an object with "add", or an object with "subtract", or an object with "multiply", or an object with "divide", or an object with "round", "to" and "direction", or an object with "untilStitches".',
						path: "/pieces/0/segments/0/rows/0/times",
					},
				],
			});
		});

		it("can't give a size text", () => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{
								...BODY,
								rows: [{ repeat: [], times: { perSize: { s: 2, m: "3" } } }],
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
							'Expected a number, or an object with "perSize", or an object with "formula", or an object with "measurement", or an object with "gauge" and "of", or an object with "add", or an object with "subtract", or an object with "multiply", or an object with "divide", or an object with "round", "to" and "direction".',
						path: "/pieces/0/segments/0/rows/0/times/perSize/m",
					},
				],
			});
		});

		it("can't be a list", () => {
			const document = {
				...EMPTY,
				pieces: [
					{
						...PANEL,
						segments: [
							{ ...BODY, rows: [{ repeat: [], times: { perSize: [2, 3] } }] },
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
						message: "Expected an object.",
						path: "/pieces/0/segments/0/rows/0/times/perSize",
					},
				],
			});
		});
	});
});
