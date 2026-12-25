import type { ResolvedSummary } from "./summary.ts";

/** What resolving the seamed-panels example gives, in each of its sizes. */
export const SEAMED_PANELS: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 192,
		pieces: [
			{
				slug: "left-panel",
				rows: 12,
				patternRows: 10,
				segments: [
					[0, 8],
					[10, 8],
					[0, 0],
				],
				edges: { left: 12, right: 12, top: 8, bottom: 8 },
				markers: [],
			},
			{
				slug: "right-panel",
				rows: 12,
				patternRows: 10,
				segments: [
					[0, 8],
					[10, 8],
					[0, 0],
				],
				edges: { left: 12, right: 12, top: 8, bottom: 8 },
				markers: [],
			},
		],
		seams: [[12, 12, 12]],
		layout: "aa3e4e6e89377da2",
	},
];
