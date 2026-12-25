import type { ResolvedSummary } from "./summary.ts";

/** What resolving the sized-panel example gives, in each of its sizes. */
export const SIZED_PANEL: readonly ResolvedSummary[] = [
	{
		size: "s",
		loops: 430,
		pieces: [
			{
				slug: "panel",
				rows: 22,
				patternRows: 20,
				segments: [
					[0, 22],
					[4, 22],
					[4, 22],
					[12, 16],
					[0, 0],
				],
				edges: { left: 22, right: 22, top: 16, bottom: 22 },
				markers: [],
			},
		],
		seams: [],
		layout: "2177dfe14f04d843",
	},
	{
		size: "m",
		loops: 702,
		pieces: [
			{
				slug: "panel",
				rows: 32,
				patternRows: 30,
				segments: [
					[0, 26],
					[4, 26],
					[6, 26],
					[20, 16],
					[0, 0],
				],
				edges: { left: 32, right: 32, top: 16, bottom: 26 },
				markers: [],
			},
		],
		seams: [],
		layout: "ff17d746ca46fbd5",
	},
	{
		size: "l",
		loops: 952,
		pieces: [
			{
				slug: "panel",
				rows: 36,
				patternRows: 34,
				segments: [
					[0, 30],
					[4, 30],
					[6, 30],
					[24, 22],
					[0, 0],
				],
				edges: { left: 36, right: 36, top: 22, bottom: 30 },
				markers: [],
			},
		],
		seams: [],
		layout: "2736d9d8cd78570f",
	},
];
