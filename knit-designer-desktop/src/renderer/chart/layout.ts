import type {
	Loop,
	ResolvedPiece,
	ResolvedRow,
} from "@knit-designer/pattern-core";
import {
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
	readonly rows: readonly ResolvedRow[];
	readonly cells: readonly ChartCell[];
}

interface PieceChart {
	readonly piece: ResolvedPiece;
	/** Columns, from the leftmost stitch to the rightmost. */
	readonly width: number;
	/** Bottom line first. */
	readonly lines: readonly ChartLine[];
}

/** Where each loop sits, in columns, and each row's loops. */
interface Columns {
	readonly ofLoop: Map<Loop, number>;
	readonly ofRow: Map<ResolvedRow, Map<Loop, number>>;
	/** Loops a row made and bound off in the same row, so not on its needle. */
	readonly lost: Map<ResolvedRow, Loop[]>;
}

const average = (values: readonly number[]): number =>
	values.reduce((sum, value) => sum + value, 0) / values.length;

/** Where a loop's row would put it, from its parents' columns; undefined if they have none. */
const wantedColumn = (
	loop: Loop,
	row: ResolvedRow,
	ofLoop: ReadonlyMap<Loop, number>,
): number | undefined => {
	if (loop.row !== row.index) {
		return ofLoop.get(loop);
	}
	const placed = parentLoops(loop).flatMap((parent) => {
		const column = ofLoop.get(parent);
		if (column === undefined) {
			return [];
		}
		return [column];
	});
	if (placed.length > 0) {
		return topOf(placed, row);
	}
	const [before, after] = strandOf(loop)?.between ?? [];
	const beforeColumn = before && ofLoop.get(before);
	const afterColumn = after && ofLoop.get(after);
	if (beforeColumn === undefined || afterColumn === undefined) {
		return undefined;
	}
	return (beforeColumn + afterColumn) / 2;
};

/** Places a row's lost loops over a parent, or past the row's end. */
const placeLost = (row: ResolvedRow, columns: Columns): void => {
	const { ofLoop } = columns;
	const ofRow = columns.ofRow.get(row) ?? new Map<Loop, number>();
	const used = [...ofRow.values()];
	const lost = row.created.filter((loop) => !ofRow.has(loop));
	columns.lost.set(row, lost);
	for (const [step, loop] of lost.toReversed().entries()) {
		const parent = parentLoops(loop).find((candidate) => ofLoop.has(candidate));
		let column = Math.min(...used, 1) - step - 1;
		if (parent !== undefined) {
			column = ofLoop.get(parent) ?? column;
		} else if (row.side === "rs") {
			column = Math.max(...used, -1) + step + 1;
		}
		ofLoop.set(loop, column);
		ofRow.set(loop, column);
	}
};

/**
 * Gives every loop a column. Each row is contiguous, shifted to sit as well
 * as it can over the columns of the loops it was made from.
 */
const placeColumns = (piece: ResolvedPiece): Columns => {
	const columns: Columns = {
		ofLoop: new Map(),
		ofRow: new Map(),
		lost: new Map(),
	};
	for (const row of piece.rows) {
		const order = row.rightSideOrder;
		const offsets = order.flatMap((loop, index) => {
			const wanted = wantedColumn(loop, row, columns.ofLoop);
			if (wanted === undefined) {
				return [];
			}
			return [wanted - index];
		});
		let offset = 0;
		if (offsets.length > 0) {
			offset = Math.round(average(offsets));
		}
		const ofRow = new Map<Loop, number>();
		for (const [index, loop] of order.entries()) {
			ofRow.set(loop, offset + index);
			if (loop.row === row.index) {
				columns.ofLoop.set(loop, offset + index);
			}
		}
		columns.ofRow.set(row, ofRow);
		placeLost(row, columns);
	}
	return columns;
};

interface PlacedCell extends Omit<ChartCell, "column"> {
	readonly column: number | undefined;
}

const rowCells = (row: ResolvedRow, columns: Columns): PlacedCell[] => {
	if (row.segmentType === "bind_off") {
		return row.consumed.map((loop) => ({
			column: columns.ofLoop.get(loop),
			symbol: "bo",
			yarn: undefined,
		}));
	}
	const ofRow = columns.ofRow.get(row);
	const shown = row.rightSideOrder.flatMap((loop) => {
		const symbol = symbolOf(loop, row);
		if (symbol === undefined) {
			return [];
		}
		return [{ column: ofRow?.get(loop), symbol, yarn: loop.yarn }];
	});
	const lost = (columns.lost.get(row) ?? []).map(
		(loop): PlacedCell => ({
			column: ofRow?.get(loop),
			symbol: "bo",
			yarn: loop.yarn,
		}),
	);
	return [...shown, ...lost];
};

/** Lays out a piece's chart. Cast on and pick up rows are not shown. */
const chartPiece = (piece: ResolvedPiece): PieceChart => {
	const columns = placeColumns(piece);
	const shown = piece.rows.filter(
		(row) => row.segmentType !== "cast_on" && row.segmentType !== "pick_up",
	);
	const levels = [...new Set(shown.map((row) => row.level))].toSorted(
		(first, second) => first - second,
	);
	const placed = levels.map((level) => {
		const rows = shown.filter((row) => row.level === level);
		return {
			level,
			rows,
			cells: rows.flatMap((row) => rowCells(row, columns)),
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
};

export type { ChartLine, PieceChart };
export { chartPiece };
