import type { ResolvedSummary } from "./summary.ts";

/** What resolving the edge-decreases example gives, in each of its sizes. */
export const EDGE_DECREASES: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 82,
		pieces: [
			{
				slug: "panel",
				rows: 8,
				patternRows: 6,
				segments: [
					[0, 14],
					[6, 8],
					[0, 0],
				],
				edges: { left: 8, right: 8, top: 8, bottom: 14 },
				markers: [],
			},
		],
		seams: [],
		layout: "9e0426133c97112d",
	},
];
