import type { ResolvedSummary } from "./summary.ts";

/** What resolving the stripes example gives, in each of its sizes. */
export const STRIPES: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 140,
		pieces: [
			{
				slug: "panel",
				rows: 14,
				patternRows: 12,
				segments: [
					[0, 10],
					[12, 10],
					[0, 0],
				],
				edges: { left: 14, right: 14, top: 10, bottom: 10 },
				markers: [],
			},
		],
		seams: [],
		layout: "6359befdcbe684e4",
	},
];
