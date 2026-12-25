import type { ResolvedSummary } from "./summary.ts";

/** What resolving the garter-seed example gives, in each of its sizes. */
export const GARTER_SEED: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 110,
		pieces: [
			{
				slug: "panel",
				rows: 10,
				patternRows: 8,
				segments: [
					[0, 11],
					[4, 11],
					[4, 11],
					[0, 0],
				],
				edges: { left: 10, right: 10, top: 11, bottom: 11 },
				markers: [],
			},
		],
		seams: [],
		layout: "1c012d01b3736410",
	},
];
