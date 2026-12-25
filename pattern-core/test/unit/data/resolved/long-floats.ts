import type { ResolvedSummary } from "./summary.ts";

/** What resolving the long-floats example gives, in each of its sizes. */
export const LONG_FLOATS: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 96,
		pieces: [
			{
				slug: "panel",
				rows: 8,
				patternRows: 6,
				segments: [
					[0, 12],
					[6, 12],
					[0, 0],
				],
				edges: { left: 8, right: 8, top: 12, bottom: 12 },
				markers: [],
			},
		],
		seams: [],
		layout: "726d71934e24ee08",
	},
];
