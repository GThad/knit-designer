import { describe, expect, it } from "vitest";
import { type Pattern, read, SEAM_METHODS, STITCHES } from "../../src/index.ts";
import { bytesOf } from "./bytes.ts";
import { EMPTY } from "./patterns.ts";

// The schema is checked through read: each test gives read a file with one
// part of interest, and checks whether read accepts it.

type Rows = Pattern["pieces"][number]["segments"][number]["rows"];

/** A file with one piece, whose one segment has the given rows. */
const withRows = (rows: unknown): Uint8Array =>
	bytesOf(
		JSON.stringify({
			...EMPTY,
			pieces: [
				{
					slug: "panel",
					label: "",
					firstRow: "rs",
					segments: [{ type: "pattern", slug: "body", label: "", rows }],
				},
			],
		}),
	);

/** A file with one gauge, knit on the given needle. */
const withNeedle = (needle: unknown): Uint8Array =>
	bytesOf(
		JSON.stringify({
			...EMPTY,
			gauges: [
				{
					slug: "main",
					label: "",
					needle,
					stitches: 20,
					width: { value: 10, unit: "cm" },
					rows: 28,
					height: { value: 10, unit: "cm" },
				},
			],
		}),
	);

/** A file with one row of the given operation. */
const withOperation = (operation: unknown): Uint8Array =>
	withRows([{ operations: [operation], short: false }]);

/** A file with one row repeated the given number of times. */
const withTimes = (times: unknown): Uint8Array =>
	withRows([{ repeat: [], times }]);

const stretch = (piece: string, edge: string) => ({
	piece,
	edge,
	from: null,
	to: null,
	reversed: false,
});

/** A file with one mattress-stitched seam, changed by `seam`. */
const withSeam = (seam: Record<string, unknown>): Uint8Array =>
	bytesOf(
		JSON.stringify({
			...EMPTY,
			finishing: [
				{
					seam: [stretch("back", "left"), stretch("front", "right")],
					yarn: "mc",
					method: "mattress-stitch",
					inset: 1,
					...seam,
				},
			],
		}),
	);

const ARITHMETIC = ["add", "subtract", "multiply", "divide"] as const;

describe("the schema", () => {
	describe("entries nested inside repeats", () => {
		it("accepts them when each is well formed", () => {
			const bytes = withRows([
				{
					repeat: [
						{
							operations: [{ repeat: [{ stitch: "k", yarn: "mc" }], times: 2 }],
							short: false,
						},
					],
					times: { add: [1, { perSize: { s: 1 } }] },
				},
			]);

			const result = read(bytes);

			expect(result.ok).toBe(true);
		});

		it("rejects a misspelt key deep inside", () => {
			const bytes = withRows([
				{
					operations: [{ repeat: [{ stitch: "k", yarnn: "mc" }], times: 2 }],
					short: false,
				},
			]);

			const result = read(bytes);

			expect(result.ok).toBe(false);
		});
	});

	describe("its static types", () => {
		// The typecheck is the action here: each @ts-expect-error fails the
		// typecheck if the line below it compiles.
		it("stay precise through recursion", () => {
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

	describe("a gauge's needle", () => {
		it.each([
			["a US size", { us: "8" }],
			["a metric size", { metric: "3.5mm" }],
		])("can be named by %s", (_, needle) => {
			const bytes = withNeedle(needle);

			const result = read(bytes);

			expect(result.ok).toBe(true);
		});

		it.each([
			["both systems", { us: "4", metric: "3.5mm" }],
			["neither system", {}],
			["a metric length", { metric: { value: 3.5, unit: "mm" } }],
			["a size the system doesn't have", { metric: "3.6mm" }],
		])("must name one size in one system, not %s", (_, needle) => {
			const bytes = withNeedle(needle);

			const result = read(bytes);

			expect(result.ok).toBe(false);
		});
	});

	describe("a stitch", () => {
		it.each(STITCHES)("can be %s", (stitch) => {
			const bytes = withOperation({ stitch, yarn: "mc" });

			const result = read(bytes);

			expect(result.ok).toBe(true);
		});

		it.each([
			["a stitch the library doesn't have", "k3tog"],
			["an abbreviation in another case", "K2TOG"],
			["a move of the needles alone", "pass-over"],
		])("can't be %s", (_, stitch) => {
			const bytes = withOperation({ stitch, yarn: "mc" });

			const result = read(bytes);

			expect(result.ok).toBe(false);
		});

		it("can't be worked without a yarn", () => {
			const bytes = withOperation({ stitch: "k", yarn: null });

			const result = read(bytes);

			expect(result.ok).toBe(false);
		});
	});

	describe("arithmetic", () => {
		it.each(ARITHMETIC)("can %s two operands", (operation) => {
			const bytes = withTimes({ [operation]: [6, 2] });

			const result = read(bytes);

			expect(result.ok).toBe(true);
		});

		it.each(
			ARITHMETIC.flatMap((operation) => [
				[operation, "one operand", [6]],
				[operation, "three operands", [6, 2, 1]],
			]),
		)("can't %s %s", (operation, _, operands) => {
			const bytes = withTimes({ [operation]: operands });

			const result = read(bytes);

			expect(result.ok).toBe(false);
		});
	});

	describe("a seam", () => {
		it.each(SEAM_METHODS)("can be sewn by %s", (method) => {
			const bytes = withSeam({ method });

			const result = read(bytes);

			expect(result.ok).toBe(true);
		});

		it.each([
			["a method the library doesn't have", { method: "whipstitch" }],
			["an inset of less than one", { inset: 0 }],
			["no inset", { inset: undefined }],
		])("can't be sewn with %s", (_, seam) => {
			const bytes = withSeam(seam);

			const result = read(bytes);

			expect(result.ok).toBe(false);
		});
	});
});
