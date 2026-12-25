import type { ResolvedSummary } from "./summary.ts";

/** What resolving the stockinette example gives, in each of its sizes. */
export const STOCKINETTE: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 100,
		pieces: [
			{
				slug: "panel",
				rows: 10,
				patternRows: 8,
				segments: [
					[0, 10],
					[8, 10],
					[0, 0],
				],
				edges: { left: 10, right: 10, top: 10, bottom: 10 },
				markers: [],
			},
		],
		seams: [],
		layout: "9ebb033cbe5e2b47",
	},
];
