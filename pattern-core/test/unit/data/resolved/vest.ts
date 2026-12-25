import type { ResolvedSummary } from "./summary.ts";

/** What resolving the vest example gives, in each of its sizes. */
export const VEST: readonly ResolvedSummary[] = [
	{
		size: "s",
		loops: 404,
		pieces: [
			{
				slug: "back",
				rows: 14,
				patternRows: 12,
				segments: [
					[0, 14],
					[2, 14],
					[6, 14],
					[4, 10],
					[0, 0],
				],
				edges: { left: 16, right: 16, top: 10, bottom: 14 },
				markers: ["underarm", "neck-start", "neck-end"],
			},
			{
				slug: "front",
				rows: 14,
				patternRows: 12,
				segments: [
					[0, 14],
					[2, 14],
					[6, 14],
					[4, 10],
					[0, 0],
				],
				edges: { left: 16, right: 16, top: 10, bottom: 14 },
				markers: ["underarm", "neck-start", "neck-end"],
			},
			{
				slug: "neckband",
				rows: 4,
				patternRows: 2,
				segments: [
					[0, 10],
					[2, 10],
					[0, 0],
				],
				edges: { left: 4, right: 4, top: 10, bottom: 10 },
				markers: [],
			},
		],
		seams: [
			[8, 8, 8],
			[8, 8, 8],
			[3, 4, 4],
			[4, 3, 4],
		],
		layout: "bea56d722a3f4552",
	},
	{
		size: "m",
		loops: 660,
		pieces: [
			{
				slug: "back",
				rows: 18,
				patternRows: 16,
				segments: [
					[0, 18],
					[2, 18],
					[8, 18],
					[6, 14],
					[0, 0],
				],
				edges: { left: 20, right: 20, top: 14, bottom: 18 },
				markers: ["underarm", "neck-start", "neck-end"],
			},
			{
				slug: "front",
				rows: 18,
				patternRows: 16,
				segments: [
					[0, 18],
					[2, 18],
					[8, 18],
					[6, 14],
					[0, 0],
				],
				edges: { left: 20, right: 20, top: 14, bottom: 18 },
				markers: ["underarm", "neck-start", "neck-end"],
			},
			{
				slug: "neckband",
				rows: 4,
				patternRows: 2,
				segments: [
					[0, 14],
					[2, 14],
					[0, 0],
				],
				edges: { left: 4, right: 4, top: 14, bottom: 14 },
				markers: [],
			},
		],
		seams: [
			[10, 10, 10],
			[10, 10, 10],
			[4, 5, 5],
			[5, 4, 5],
		],
		layout: "4a8c927d6857e5c8",
	},
	{
		size: "l",
		loops: 870,
		pieces: [
			{
				slug: "back",
				rows: 20,
				patternRows: 18,
				segments: [
					[0, 22],
					[2, 22],
					[10, 22],
					[6, 16],
					[0, 0],
				],
				edges: { left: 23, right: 23, top: 16, bottom: 22 },
				markers: ["underarm", "neck-start", "neck-end"],
			},
			{
				slug: "front",
				rows: 20,
				patternRows: 18,
				segments: [
					[0, 22],
					[2, 22],
					[10, 22],
					[6, 16],
					[0, 0],
				],
				edges: { left: 23, right: 23, top: 16, bottom: 22 },
				markers: ["underarm", "neck-start", "neck-end"],
			},
			{
				slug: "neckband",
				rows: 4,
				patternRows: 2,
				segments: [
					[0, 14],
					[2, 14],
					[0, 0],
				],
				edges: { left: 4, right: 4, top: 14, bottom: 14 },
				markers: [],
			},
		],
		seams: [
			[12, 12, 12],
			[12, 12, 12],
			[5, 6, 6],
			[6, 5, 6],
		],
		layout: "88a3cb8537619267",
	},
];
