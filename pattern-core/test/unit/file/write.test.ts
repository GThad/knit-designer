import { describe, expect, it } from "vitest";
import {
	FORMAT_VERSION,
	type Pattern,
	read,
	write,
} from "../../../src/index.ts";
import { EXAMPLE_FILES, exampleFileBytes } from "../data/example-files.ts";
import { EMPTY } from "../data/patterns.ts";
import { textOf } from "./bytes.ts";

describe("write", () => {
	describe("a pattern whose keys are out of order", () => {
		it("writes the top-level keys in schema order, with a final newline", () => {
			const pattern: Pattern = {
				finishing: [],
				pieces: [],
				yarns: [],
				construction: "flat",
				formulas: [],
				measurements: [],
				gauges: [],
				sizes: [],
				description: "",
				label: "Swatch",
				slug: "test",
				version: FORMAT_VERSION,
			};

			const text = textOf(write(pattern));

			expect(text).toBe(
				`${JSON.stringify(
					{
						version: FORMAT_VERSION,
						slug: "test",
						label: "Swatch",
						description: "",
						sizes: [],
						gauges: [],
						measurements: [],
						formulas: [],
						construction: "flat",
						yarns: [],
						pieces: [],
						finishing: [],
					},
					null,
					2,
				)}\n`,
			);
		});

		it("orders keys at every depth, telling union variants apart by their keys", () => {
			const pattern: Pattern = {
				...EMPTY,
				pieces: [
					{
						segments: [
							{
								rows: [
									{
										short: true,
										operations: [
											{
												times: { untilRemaining: 0 },
												repeat: [{ yarn: "mc", stitch: "k" }],
											},
										],
									},
								],
								label: "",
								slug: "body",
								type: "pattern",
							},
						],
						firstRow: "rs",
						label: "",
						slug: "panel",
					},
				],
			};

			const text = textOf(write(pattern));

			expect(text).toBe(
				`${JSON.stringify(
					{
						...EMPTY,
						pieces: [
							{
								slug: "panel",
								label: "",
								firstRow: "rs",
								segments: [
									{
										type: "pattern",
										slug: "body",
										label: "",
										rows: [
											{
												operations: [
													{
														repeat: [{ stitch: "k", yarn: "mc" }],
														times: { untilRemaining: 0 },
													},
												],
												short: true,
											},
										],
									},
								],
							},
						],
					},
					null,
					2,
				)}\n`,
			);
		});
	});

	describe("a union inside a union, as an expression in a repeat's times", () => {
		it("orders the inner variant's keys", () => {
			const pattern: Pattern = {
				...EMPTY,
				pieces: [
					{
						slug: "panel",
						label: "",
						firstRow: "rs",
						segments: [
							{
								type: "pattern",
								slug: "body",
								label: "",
								rows: [{ repeat: [], times: { of: "rows", gauge: "main" } }],
							},
						],
					},
				],
			};

			const text = textOf(write(pattern));

			expect(text).toBe(
				`${JSON.stringify(
					{
						...EMPTY,
						pieces: [
							{
								slug: "panel",
								label: "",
								firstRow: "rs",
								segments: [
									{
										type: "pattern",
										slug: "body",
										label: "",
										rows: [
											{ repeat: [], times: { gauge: "main", of: "rows" } },
										],
									},
								],
							},
						],
					},
					null,
					2,
				)}\n`,
			);
		});
	});

	describe("an indent", () => {
		it("indents each level by that many spaces", () => {
			const pattern = EMPTY;

			const text = textOf(write(pattern, { indent: 4 }));

			expect(text).toBe(`${JSON.stringify(EMPTY, null, 4)}\n`);
		});
	});

	describe("a record whose keys are data", () => {
		it("keeps the keys in their order, as perSize's sizes", () => {
			const pattern: Pattern = {
				...EMPTY,
				pieces: [
					{
						slug: "panel",
						label: "",
						firstRow: "rs",
						segments: [
							{
								type: "pattern",
								slug: "body",
								label: "",
								rows: [
									{ repeat: [], times: { perSize: { m: 2, s: 1, l: 3 } } },
								],
							},
						],
					},
				],
			};

			const text = textOf(write(pattern));

			// The pattern is already in schema order, so only perSize's order is at stake.
			expect(text).toBe(`${JSON.stringify(pattern, null, 2)}\n`);
		});
	});

	describe("a pattern read from a file", () => {
		it.each(EXAMPLE_FILES)("writes the file back byte for byte: %s", (name) => {
			const file = exampleFileBytes(name);
			const result = read(file);
			if (!result.ok) {
				throw new Error(`${name}.json can't be read`);
			}

			const written = write(result.pattern);

			expect(Buffer.from(written)).toEqual(file);
		});
	});
});
