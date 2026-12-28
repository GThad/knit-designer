import type { FabricPiece, FabricRow } from "@knit-designer/pattern-core";
import { describe, expect, it } from "vitest";
import type { PieceChart } from "../../src/renderer/chart/layout.ts";
import { layOutScene, lineLabels } from "../../src/renderer/chart/scene.ts";

// Charts of a swatch's rows, one row per line. Scenes only read each line's
// rows and each chart's width and line count, so the cells are left out.

const PIECE: FabricPiece = {
	index: 0,
	slug: "swatch",
	label: "Swatch",
	firstRow: "rs",
	rows: [],
	clips: [],
};

const ROW: FabricRow = {
	index: 0,
	piece: 0,
	segment: 1,
	segmentType: "pattern",
	number: 1,
	side: "rs",
	short: false,
	loops: [],
	rightSideOrder: [],
};

/** A swatch 4 stitches wide: 2 rows of rib, 1 of body, then the bind off. */
const RIB_AND_BODY: PieceChart = {
	piece: PIECE,
	width: 4,
	lines: [
		{ level: 1, rows: [ROW], cells: [] },
		{ level: 2, rows: [{ ...ROW, number: 2, side: "ws" }], cells: [] },
		{ level: 3, rows: [{ ...ROW, segment: 2, number: 3 }], cells: [] },
		{
			level: 4,
			rows: [{ ...ROW, segment: 3, segmentType: "bindOff", number: null }],
			cells: [],
		},
	],
};

const RIB_AND_BODY_NAMES = ["Cast on", "Rib", "Body", "Bind off"];

/** A swatch 2 stitches wide, 2 rows of one segment. */
const SMALL: PieceChart = {
	piece: PIECE,
	width: 2,
	lines: [
		{ level: 1, rows: [ROW], cells: [] },
		{ level: 2, rows: [{ ...ROW, number: 2, side: "ws" }], cells: [] },
	],
};

/** A chart with no lines, as a piece with only a cast on has. */
const EMPTY: PieceChart = { piece: PIECE, width: 0, lines: [] };

describe("lineLabels", () => {
	describe("a chart of rows on both sides, in three segments", () => {
		it("numbers each row on its side, arrows the first of each, and names each segment where it starts", () => {
			const labels = lineLabels(RIB_AND_BODY, RIB_AND_BODY_NAMES);

			// A line under every segment but the first.
			expect(labels).toEqual([
				{ right: "1 ←", left: "", segments: "Rib", separator: false },
				{ right: "", left: "→ 2", segments: "", separator: false },
				{ right: "3", left: "", segments: "Body", separator: true },
				{ right: "BO", left: "", segments: "Bind off", separator: true },
			]);
		});
	});
});

describe("layOutScene", () => {
	describe("charts of different heights, and one with no lines", () => {
		it("places the charts left to right with their bottoms aligned, leaving the empty one out", () => {
			const entries = [
				{
					chart: RIB_AND_BODY,
					title: "Rib and body",
					segmentNames: RIB_AND_BODY_NAMES,
				},
				{ chart: EMPTY, title: "Empty", segmentNames: [] },
				{ chart: SMALL, title: "Small", segmentNames: [] },
			];

			const scene = layOutScene(entries);

			// Cells are 22 across. Each chart takes its 56 of row numbers on the
			// left, its cells, 60 of row numbers and 150 of segment names on the
			// right, then a gap of 48: 402 for the first, 358 for the second,
			// less the last gap. The tallest has 4 lines, so the smaller one
			// starts 2 lines lower, under the 40 for titles; 46 below is for
			// column numbers.
			expect(scene).toEqual({
				charts: [
					{
						chart: RIB_AND_BODY,
						title: "Rib and body",
						left: 56,
						top: 40,
						labels: [
							{ right: "1 ←", left: "", segments: "Rib", separator: false },
							{ right: "", left: "→ 2", segments: "", separator: false },
							{ right: "3", left: "", segments: "Body", separator: true },
							{ right: "BO", left: "", segments: "Bind off", separator: true },
						],
					},
					{
						chart: SMALL,
						title: "Small",
						left: 458,
						top: 84,
						labels: [
							{ right: "1 ←", left: "", segments: "", separator: false },
							{ right: "", left: "→ 2", segments: "", separator: false },
						],
					},
				],
				width: 712,
				height: 174,
			});
		});
	});
});
