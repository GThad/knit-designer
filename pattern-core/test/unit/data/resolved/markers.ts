import type { ResolvedSummary } from "./summary.ts";

/** What resolving the markers example gives, in each of its sizes. */
export const MARKERS: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 175,
		pieces: [
			{
				slug: "panel",
				rows: 15,
				patternRows: 13,
				segments: [
					[0, 9],
					[13, 11],
					[0, 0],
				],
				edges: { left: 15, right: 15, top: 11, bottom: 9 },
				markers: [],
			},
		],
		seams: [],
		layout: "fb235cc11b3ce08b",
	},
];
