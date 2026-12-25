import type { ResolvedSummary } from "./summary.ts";

/** What resolving the mosaic example gives, in each of its sizes. */
export const MOSAIC: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 130,
		pieces: [
			{
				slug: "panel",
				rows: 16,
				patternRows: 14,
				segments: [
					[0, 10],
					[14, 10],
					[0, 0],
				],
				edges: { left: 16, right: 16, top: 10, bottom: 10 },
				markers: [],
			},
		],
		seams: [],
		layout: "a4579208a324f0d5",
	},
];
