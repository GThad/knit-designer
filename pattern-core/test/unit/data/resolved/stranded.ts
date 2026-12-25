import type { ResolvedSummary } from "./summary.ts";

/** What resolving the stranded example gives, in each of its sizes. */
export const STRANDED: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 120,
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
		layout: "33397cd6080a398d",
	},
];
