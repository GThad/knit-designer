import type { ResolvedSummary } from "./summary.ts";

/** What resolving the short-rows example gives, in each of its sizes. */
export const SHORT_ROWS: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 98,
		pieces: [
			{
				slug: "panel",
				rows: 10,
				patternRows: 8,
				segments: [
					[0, 12],
					[8, 12],
					[0, 0],
				],
				edges: { left: 6, right: 10, top: 12, bottom: 12 },
				markers: [],
			},
		],
		seams: [],
		layout: "5ff360a007876dac",
	},
];
