import type { ResolvedSummary } from "./summary.ts";

/** What resolving the heel-stitch example gives, in each of its sizes. */
export const HEEL_STITCH: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 92,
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
				edges: { left: 10, right: 10, top: 12, bottom: 12 },
				markers: [],
			},
		],
		seams: [],
		layout: "3d99d4a53234cd58",
	},
];
