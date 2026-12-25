import type { ResolvedSummary } from "./summary.ts";

/** What resolving the graded-panel example gives, in each of its sizes. */
export const GRADED_PANEL: readonly ResolvedSummary[] = [
	{
		size: "s",
		loops: 1444,
		pieces: [
			{
				slug: "panel",
				rows: 38,
				patternRows: 36,
				segments: [
					[0, 38],
					[4, 38],
					[32, 38],
					[0, 0],
				],
				edges: { left: 38, right: 38, top: 38, bottom: 38 },
				markers: [],
			},
		],
		seams: [],
		layout: "f76a100d07ec435a",
	},
	{
		size: "m",
		loops: 1848,
		pieces: [
			{
				slug: "panel",
				rows: 44,
				patternRows: 42,
				segments: [
					[0, 42],
					[4, 42],
					[38, 42],
					[0, 0],
				],
				edges: { left: 44, right: 44, top: 42, bottom: 42 },
				markers: [],
			},
		],
		seams: [],
		layout: "27b12d0f6d9fa2d4",
	},
	{
		size: "l",
		loops: 2300,
		pieces: [
			{
				slug: "panel",
				rows: 50,
				patternRows: 48,
				segments: [
					[0, 46],
					[6, 46],
					[42, 46],
					[0, 0],
				],
				edges: { left: 50, right: 50, top: 46, bottom: 46 },
				markers: [],
			},
		],
		seams: [],
		layout: "0601d10296a18382",
	},
];
