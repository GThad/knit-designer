import type { FabricPiece, FabricRow } from "@knit-designer/pattern-core";
import {
	type ChartFabric,
	type ChartSymbol,
	parentLoops,
	strandOf,
	symbolOf,
	topOf,
} from "./symbols.ts";

// A knitting chart: one line per level of the fabric, one cell per stitch,
// each cell showing how its stitch looks from the right side.

interface ChartCell {
	/** Columns count from the chart's left edge, from 0. */
	readonly column: number;
	readonly symbol: ChartSymbol;
	readonly yarn: string | undefined;
}

interface ChartLine {
	readonly level: number;
	/** The rows worked at this level: one, or several side by side. */
	readonly rows: readonly FabricRow[];
	readonly cells: readonly ChartCell[];
}

interface PieceChart {
	readonly piece: FabricPiece;
	/** Columns, from the leftmost stitch to the rightmost. */
	readonly width: number;
	/** Bottom line first. */
	readonly lines: readonly ChartLine[];
}

/** Where each loop sits, in columns, and each row's loops, by loop id and row index. */
interface Columns {
	readonly ofLoop: Map<number, number>;
	readonly ofRow: Map<number, Map<number, number>>;
	/** Loops a row made and bound off in the same row, so not on its needle. */
	readonly lost: Map<number, number[]>;
}

function average(values: readonly number[]): number {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Where a loop's row would put it, from its parents' columns; undefined if they have none. */
function wantedColumn(
	chart: ChartFabric,
	loop: number,
	row: FabricRow,
	ofLoop: ReadonlyMap<number, number>,
): number | undefined {
	if (chart.resolved.fabric.loops[loop]?.row !== row.index) {
		return ofLoop.get(loop);
	}
	const placed = parentLoops(chart, loop).flatMap((parent) => {
		const column = ofLoop.get(parent);
		if (column === undefined) {
			return [];
		}
		return [column];
	});
	if (placed.length > 0) {
		return topOf(placed, row);
	}
	const [before, after] = strandOf(chart, loop)?.between ?? [null, null];
	if (before === null || after === null) {
		return undefined;
	}
	const beforeColumn = ofLoop.get(before);
	const afterColumn = ofLoop.get(after);
	if (beforeColumn === undefined || afterColumn === undefined) {
		return undefined;
	}
	return (beforeColumn + afterColumn) / 2;
}

/** Places a row's lost loops over a parent, or past the row's end. */
function placeLost(chart: ChartFabric, row: FabricRow, columns: Columns): void {
	const { ofLoop } = columns;
	const ofRow = columns.ofRow.get(row.index) ?? new Map<number, number>();
	const used = [...ofRow.values()];
	const lost = row.loops.filter((loop) => !ofRow.has(loop));
	columns.lost.set(row.index, lost);
	for (const [step, loop] of lost.toReversed().entries()) {
		const parent = parentLoops(chart, loop).find((candidate) =>
			ofLoop.has(candidate),
		);
		let column = Math.min(...used, 1) - step - 1;
		if (parent !== undefined) {
			column = ofLoop.get(parent) ?? column;
		} else if (row.side === "rs") {
			column = Math.max(...used, -1) + step + 1;
		}
		ofLoop.set(loop, column);
		ofRow.set(loop, column);
	}
}

/**
 * Gives every loop a column. Each row is contiguous, shifted to sit as well
 * as it can over the columns of the loops it was made from.
 */
function placeColumns(chart: ChartFabric, rows: readonly FabricRow[]): Columns {
	const columns: Columns = {
		ofLoop: new Map(),
		ofRow: new Map(),
		lost: new Map(),
	};
	const { loops } = chart.resolved.fabric;
	for (const row of rows) {
		const order = row.rightSideOrder;
		const offsets = order.flatMap((loop, index) => {
			const wanted = wantedColumn(chart, loop, row, columns.ofLoop);
			if (wanted === undefined) {
				return [];
			}
			return [wanted - index];
		});
		let offset = 0;
		if (offsets.length > 0) {
			offset = Math.round(average(offsets));
		}
		const ofRow = new Map<number, number>();
		for (const [index, loop] of order.entries()) {
			ofRow.set(loop, offset + index);
			if (loops[loop]?.row === row.index) {
				columns.ofLoop.set(loop, offset + index);
			}
		}
		columns.ofRow.set(row.index, ofRow);
		placeLost(chart, row, columns);
	}
	return columns;
}

interface PlacedCell extends Omit<ChartCell, "column"> {
	readonly column: number | undefined;
}

function rowCells(
	chart: ChartFabric,
	row: FabricRow,
	columns: Columns,
): PlacedCell[] {
	const { fabric, trace } = chart.resolved;
	if (row.segmentType === "bindOff") {
		return (trace.rows[row.index]?.consumed ?? []).map((loop) => ({
			column: columns.ofLoop.get(loop),
			symbol: "bo",
			yarn: undefined,
		}));
	}
	const ofRow = columns.ofRow.get(row.index);
	const shown = row.rightSideOrder.flatMap((loop) => {
		const symbol = symbolOf(chart, loop, row);
		if (symbol === undefined) {
			return [];
		}
		return [
			{ column: ofRow?.get(loop), symbol, yarn: fabric.loops[loop]?.yarn },
		];
	});
	const lost = (columns.lost.get(row.index) ?? []).map(
		(loop): PlacedCell => ({
			column: ofRow?.get(loop),
			symbol: "bo",
			yarn: fabric.loops[loop]?.yarn,
		}),
	);
	return [...shown, ...lost];
}

/** Lays out a piece's chart. Cast on and pick up rows are not shown. */
function chartPiece(chart: ChartFabric, piece: FabricPiece): PieceChart {
	const { fabric, layout } = chart.resolved;
	const rows = piece.rows.flatMap((index) => fabric.rows[index] ?? []);
	const columns = placeColumns(chart, rows);
	const shown = rows.filter(
		(row) => row.segmentType !== "castOn" && row.segmentType !== "pickUp",
	);
	function levelOf(row: FabricRow): number {
		return layout.rows[row.index] ?? 0;
	}
	const levels = [...new Set(shown.map(levelOf))].toSorted(
		(first, second) => first - second,
	);
	const placed = levels.map((level) => {
		const atLevel = shown.filter((row) => levelOf(row) === level);
		return {
			level,
			rows: atLevel,
			cells: atLevel.flatMap((row) => rowCells(chart, row, columns)),
		};
	});
	const all = placed.flatMap((line) =>
		line.cells.flatMap((cell) => {
			if (cell.column === undefined) {
				return [];
			}
			return [cell.column];
		}),
	);
	if (all.length === 0) {
		return { piece, width: 0, lines: [] };
	}
	const least = Math.min(...all);
	const lines = placed.map((line) => ({
		...line,
		cells: line.cells.flatMap((cell) => {
			if (cell.column === undefined) {
				return [];
			}
			return [{ ...cell, column: cell.column - least }];
		}),
	}));
	return { piece, width: Math.max(...all) - least + 1, lines };
}

export type { ChartLine, PieceChart };
export { chartPiece };
