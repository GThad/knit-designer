import type { FabricRow } from "@knit-designer/pattern-core";
import type { ChartLine, PieceChart } from "./layout.ts";

// Where everything in the chart panel goes, in chart units: one unit is a
// pixel at 100%. Pieces sit side by side, bottoms aligned, each with its row
// numbers, column numbers and segment names around its grid.

/** A cell's side. */
const CELL = 22;
/** Room for wrong-side row numbers on the left, the title above, column numbers below. */
const MARGIN = { left: 56, top: 40, bottom: 46 };
/** Room on the right for right-side row numbers, then segment names. */
const RIGHT_LABELS = 60;
const SEGMENT_NAMES = 150;
const GAP = 48;

interface LineLabels {
	/** Right-side row numbers, drawn right of the line. */
	readonly right: string;
	/** Wrong-side row numbers, drawn left of the line. */
	readonly left: string;
	/** Names of the segments that start at this line. */
	readonly segments: string;
	/** A segment starts here, above another: draw a line under it. */
	readonly separator: boolean;
}

interface PlacedChart {
	readonly chart: PieceChart;
	readonly title: string;
	/** The grid's top left corner. */
	readonly left: number;
	readonly top: number;
	/** Bottom line first, like the chart's lines. */
	readonly labels: readonly LineLabels[];
}

interface Scene {
	readonly charts: readonly PlacedChart[];
	readonly width: number;
	readonly height: number;
}

function rowLabel(row: FabricRow): string {
	if (row.segmentType === "bindOff") {
		return "BO";
	}
	return String(row.number ?? "");
}

function sideLabel(line: ChartLine, side: FabricRow["side"]): string {
	return line.rows
		.filter((row) => row.side === side)
		.map(rowLabel)
		.join(", ");
}

const NUMBERED = /\d/u;

/**
 * Labels for each line, as the format spec's chart draws them: row numbers
 * on the side the row is worked from, the first of each side with an arrow
 * for the direction it is read in.
 */
function lineLabels(
	chart: PieceChart,
	segmentNames: readonly string[],
): LineLabels[] {
	function numbered(side: FabricRow["side"]): number {
		return chart.lines.findIndex((line) =>
			NUMBERED.test(sideLabel(line, side)),
		);
	}
	const firstRight = numbered("rs");
	const firstLeft = numbered("ws");
	return chart.lines.map((line, index) => {
		let right = sideLabel(line, "rs");
		let left = sideLabel(line, "ws");
		if (index === firstRight) {
			right = `${right} ←`;
		}
		if (index === firstLeft) {
			left = `→ ${left}`;
		}
		const below = new Set(
			chart.lines[index - 1]?.rows.map((row) => row.segment),
		);
		const fresh = [...new Set(line.rows.map((row) => row.segment))].filter(
			(segment) => !below.has(segment),
		);
		return {
			right,
			left,
			segments: fresh.map((segment) => segmentNames[segment] ?? "").join(" / "),
			separator: fresh.length > 0 && index > 0,
		};
	});
}

interface SceneEntry {
	readonly chart: PieceChart;
	readonly title: string;
	readonly segmentNames: readonly string[];
}

/** Places pieces' charts side by side, bottoms aligned. */
function layOutScene(entries: readonly SceneEntry[]): Scene {
	const shown = entries.filter((entry) => entry.chart.lines.length > 0);
	const tallest = Math.max(
		0,
		...shown.map((entry) => entry.chart.lines.length),
	);
	let left = 0;
	const charts = shown.map((entry): PlacedChart => {
		const placed = {
			chart: entry.chart,
			title: entry.title,
			left: left + MARGIN.left,
			top: MARGIN.top + (tallest - entry.chart.lines.length) * CELL,
			labels: lineLabels(entry.chart, entry.segmentNames),
		};
		left +=
			MARGIN.left +
			entry.chart.width * CELL +
			RIGHT_LABELS +
			SEGMENT_NAMES +
			GAP;
		return placed;
	});
	return {
		charts,
		width: Math.max(0, left - GAP),
		height: MARGIN.top + tallest * CELL + MARGIN.bottom,
	};
}

/** Offsets of the row-number and segment-name columns from a grid's right edge. */
const LABEL_OFFSETS = { rowNumbers: 6, segmentNames: RIGHT_LABELS } as const;

export type { PlacedChart, Scene };
export { CELL, LABEL_OFFSETS, layOutScene, lineLabels };
