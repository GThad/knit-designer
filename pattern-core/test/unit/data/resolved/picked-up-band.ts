import type { ResolvedSummary } from "./summary.ts";

/** What resolving the picked-up-band example gives, in each of its sizes. */
export const PICKED_UP_BAND: readonly ResolvedSummary[] = [
	{
		size: null,
		loops: 234,
		pieces: [
			{
				slug: "panel",
				rows: 16,
				patternRows: 14,
				segments: [
					[0, 12],
					[14, 12],
					[0, 0],
				],
				edges: { left: 16, right: 16, top: 12, bottom: 12 },
				markers: ["band-start", "band-end"],
			},
			{
				slug: "band",
				rows: 6,
				patternRows: 4,
				segments: [
					[0, 7],
					[4, 7],
					[0, 0],
				],
				edges: { left: 6, right: 6, top: 7, bottom: 7 },
				markers: [],
			},
		],
		seams: [],
		layout: "265fb0504aa377ec",
	},
];
