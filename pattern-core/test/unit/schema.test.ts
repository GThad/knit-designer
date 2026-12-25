import { describe, expect, it } from "vitest";
import { type Pattern, read, SEAM_METHODS, STITCHES } from "../../src/index.ts";
import { bytesOf } from "./bytes.ts";
import { EMPTY } from "./patterns.ts";

type Rows = Pattern["pieces"][number]["segments"][number]["rows"];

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

describe("the pattern schema", () => {
	it("checks the shape of nested, recursive entries", () => {
		const nested = [
			{
				repeat: [
					{
						operations: [{ repeat: [{ stitch: "k", yarn: "mc" }], times: 2 }],
						short: false,
					},
				],
				times: { add: [1, { perSize: { s: 1 } }] },
			},
		];
		expect(read(withRows(nested)).ok).toBe(true);
		const misspelt = [
			{
				operations: [{ repeat: [{ stitch: "k", yarnn: "mc" }], times: 2 }],
				short: false,
			},
		];
		expect(read(withRows(misspelt)).ok).toBe(false);
	});

	it("infers precise types through recursion", () => {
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

describe("a gauge's needle", () => {
	it.each([
		["a US size", { us: "8" }],
		["a metric size", { metric: "3.5mm" }],
	])("is named by %s", (_, needle) => {
		expect(read(withNeedle(needle)).ok).toBe(true);
	});

	it.each([
		["both systems", { us: "4", metric: "3.5mm" }],
		["neither system", {}],
		["a metric length", { metric: { value: 3.5, unit: "mm" } }],
		["a size the system doesn't have", { metric: "3.6mm" }],
	])("can't be named by %s", (_, needle) => {
		expect(read(withNeedle(needle)).ok).toBe(false);
	});
});

describe("an operation", () => {
	const withStitch = (operation: string): Uint8Array =>
		withRows([
			{ operations: [{ stitch: operation, yarn: "mc" }], short: false },
		]);

	it.each(STITCHES)("can be %s", (operation) => {
		expect(read(withStitch(operation)).ok).toBe(true);
	});

	it.each([
		["a stitch the library doesn't have", "k3tog"],
		["an abbreviation in another case", "K2TOG"],
		["a move of the needles alone", "pass-over"],
	])("can't be %s", (_, operation) => {
		expect(read(withStitch(operation)).ok).toBe(false);
	});

	it("is always worked in a yarn", () => {
		const withoutYarn = withRows([
			{ operations: [{ stitch: "k", yarn: null }], short: false },
		]);
		expect(read(withoutYarn).ok).toBe(false);
	});
});

describe("arithmetic", () => {
	const withTimes = (times: unknown): Uint8Array =>
		withRows([{ repeat: [], times }]);

	it.each(["add", "subtract", "multiply", "divide"])(
		"takes exactly two operands to %s",
		(operation) => {
			expect({
				two: read(withTimes({ [operation]: [6, 2] })).ok,
				one: read(withTimes({ [operation]: [6] })).ok,
				three: read(withTimes({ [operation]: [6, 2, 1] })).ok,
			}).toEqual({ two: true, one: false, three: false });
		},
	);
});

describe("a seam", () => {
	const stretch = (piece: string, edge: string) => ({
		piece,
		edge,
		from: null,
		to: null,
		reversed: false,
	});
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

	it.each(SEAM_METHODS)("can be sewn by %s", (method) => {
		expect(read(withSeam({ method })).ok).toBe(true);
	});

	it.each([
		["a method the library doesn't have", { method: "whipstitch" }],
		["an inset of less than one", { inset: 0 }],
		["no inset", { inset: undefined }],
	])("can't be sewn with %s", (_, seam) => {
		expect(read(withSeam(seam)).ok).toBe(false);
	});
});
