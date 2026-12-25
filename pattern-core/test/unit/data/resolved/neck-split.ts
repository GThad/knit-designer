import type { ResolvedSummary } from "./summary.ts";

/** What resolving the neck-split example gives, in each of its sizes. */
export const NECK_SPLIT: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 152,
		pieces: [
			{
				slug: "back",
				rows: 17,
				patternRows: 14,
				segments: [
					[0, 14],
					[6, 14],
					[4, 5],
					[0, 0],
					[4, 5],
					[0, 0],
				],
				edges: { left: 17, right: 21, top: 10, bottom: 14 },
				markers: [],
			},
		],
		seams: [],
		layout: "4d4c2ba5412cde5e",
	},
];
