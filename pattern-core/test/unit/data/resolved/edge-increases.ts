import type { ResolvedSummary } from "./summary.ts";

/** What resolving the edge-increases example gives, in each of its sizes. */
export const EDGE_INCREASES: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 94,
		pieces: [
			{
				slug: "panel",
				rows: 8,
				patternRows: 6,
				segments: [
					[0, 8],
					[6, 14],
					[0, 0],
				],
				edges: { left: 8, right: 8, top: 14, bottom: 8 },
				markers: [],
			},
		],
		seams: [],
		layout: "4dbd94920facbaf0",
	},
];
