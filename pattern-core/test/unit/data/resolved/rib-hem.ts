import type { ResolvedSummary } from "./summary.ts";

/** What resolving the rib-hem example gives, in each of its sizes. */
export const RIB_HEM: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 252,
		pieces: [
			{
				slug: "panel",
				rows: 18,
				patternRows: 16,
				segments: [
					[0, 14],
					[4, 14],
					[12, 14],
					[0, 0],
				],
				edges: { left: 18, right: 18, top: 14, bottom: 14 },
				markers: [],
			},
		],
		seams: [],
		layout: "347aeff1441a7c08",
	},
];
