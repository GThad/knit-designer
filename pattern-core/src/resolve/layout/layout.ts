import type { Fabric, FabricRow, Through } from "../knit/model/fabric.ts";
import type { Layout, LoopPosition } from "./model/layout.ts";

// Laying a fabric out flat, row by row: each new loop over what it was pulled
// through, its neighbours spread to keep loops a stitch apart.

/** Where each side's rows start, and which way along the row is outward. */
const ROW_START = {
	rs: { outermost: Math.max, outward: 1 },
	ws: { outermost: Math.min, outward: -1 },
} as const;

/** The positions being worked out, by loop id and row index; NaN until placed. */
interface Placing {
	readonly fabric: Fabric;
	/** What each loop was pulled through, by id. */
	readonly through: readonly (readonly Through[])[];
	readonly x: number[];
	readonly level: number[];
	readonly rows: number[];
}

function average(values: readonly number[]): number {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** A loop's level, or -1 while it has none. */
function levelOf(placing: Placing, loop: number): number {
	const level = placing.level[loop] ?? Number.NaN;
	if (Number.isNaN(level)) {
		return -1;
	}
	return level;
}

/**
 * A row's level: one above the highest loop it was worked from or carries
 * (slipped loops and loops waiting after a short row).
 */
function rowLevel(placing: Placing, row: FabricRow): number {
	const { fabric, through } = placing;
	let level = -1;
	for (const loop of row.loops) {
		for (const item of through[loop] ?? []) {
			if (item.kind === "loop" && fabric.loops[item.loop]?.row !== row.index) {
				level = Math.max(level, levelOf(placing, item.loop));
			}
		}
	}
	for (const loop of row.rightSideOrder) {
		if (fabric.loops[loop]?.row !== row.index) {
			level = Math.max(level, levelOf(placing, loop));
		}
	}
	return level + 1;
}

/**
 * Where something a loop in a row was pulled through sits, if it's placed:
 * the middle of a strand, or a loop from an earlier row of the same piece.
 */
function positionOf(
	placing: Placing,
	row: FabricRow,
	piece: number,
	item: Through,
): number[] {
	const { fabric, x } = placing;
	if (item.kind === "strand") {
		const [before, after] = item.between;
		if (before === null || after === null) {
			return [];
		}
		return [((x[before] ?? 0) + (x[after] ?? 0)) / 2];
	}
	if (item.kind !== "loop") {
		return [];
	}
	const parent = fabric.loops[item.loop];
	if (
		parent === undefined ||
		parent.row >= row.index ||
		parent.piece !== piece
	) {
		return [];
	}
	return [x[item.loop] ?? 0];
}

/**
 * Where a loop would like to sit: over what it was pulled through, or
 * undefined if it has nothing to go by.
 */
function preferredX(
	placing: Placing,
	row: FabricRow,
	loop: number,
): number | undefined {
	const { fabric, through, x } = placing;
	const made = fabric.loops[loop];
	if (made?.row !== row.index) {
		return x[loop]; // Slipped or waiting: already placed.
	}
	const xs = (through[loop] ?? []).flatMap((item) =>
		positionOf(placing, row, made.piece, item),
	);
	if (xs.length === 0) {
		return undefined;
	}
	return average(xs);
}

/** Fills in positions a loop has no preference for, between its neighbours. */
function interpolate(wanted: readonly (number | undefined)[]): number[] {
	const known = wanted
		.map((x, index) => ({ index, x }))
		.filter(
			(neighbour): neighbour is { index: number; x: number } =>
				neighbour.x !== undefined,
		);
	return wanted.map((x, index) => {
		if (x !== undefined) {
			return x;
		}
		const low = known.findLast((neighbour) => neighbour.index < index);
		const high = known.find((neighbour) => neighbour.index > index);
		if (low !== undefined && high !== undefined) {
			const share = (index - low.index) / (high.index - low.index);
			return low.x + (high.x - low.x) * share;
		}
		if (low !== undefined) {
			return low.x + (index - low.index);
		}
		if (high !== undefined) {
			return high.x - (high.index - index);
		}
		return index;
	});
}

/**
 * The positions closest to the wanted ones (least squares) that keep loops in
 * order at least one stitch apart: pool adjacent violators on `x - index`.
 */
function spread(wanted: readonly number[]): number[] {
	const blocks: { sum: number; count: number }[] = [];
	wanted.forEach((x, index) => {
		blocks.push({ sum: x - index, count: 1 });
		while (true) {
			const last = blocks.at(-1);
			const before = blocks.at(-2);
			if (
				last === undefined ||
				before === undefined ||
				before.sum / before.count <= last.sum / last.count
			) {
				break;
			}
			blocks.pop();
			before.sum += last.sum;
			before.count += last.count;
		}
	});
	return blocks
		.flatMap((block) =>
			Array.from({ length: block.count }, () => block.sum / block.count),
		)
		.map((offset, index) => offset + index);
}

/**
 * Places loops made in a row but bound off in it too, which it doesn't show:
 * over a placed loop they were pulled through if they have one, otherwise
 * beyond the row's start, the first made furthest out.
 */
function placeLost(placing: Placing, row: FabricRow, level: number): void {
	const { x, through } = placing;
	const lost = row.loops.filter((loop) => Number.isNaN(x[loop]));
	if (lost.length === 0) {
		return;
	}
	const { outermost, outward } = ROW_START[row.side];
	const start = outermost(...row.rightSideOrder.map((loop) => x[loop] ?? 0));
	let base = 0;
	if (Number.isFinite(start)) {
		base = start;
	}
	lost.toReversed().forEach((loop, index) => {
		const parent = (through[loop] ?? []).find(
			(item) => item.kind === "loop" && !Number.isNaN(x[item.loop]),
		);
		x[loop] = base + outward * (index + 1);
		if (parent?.kind === "loop") {
			x[loop] = x[parent.loop] ?? 0;
		}
		placing.level[loop] = level;
	});
}

function layOutRow(placing: Placing, row: FabricRow): void {
	const { fabric, x } = placing;
	const level = rowLevel(placing, row);
	placing.rows[row.index] = level;
	const wanted = row.rightSideOrder.map((loop) =>
		preferredX(placing, row, loop),
	);
	const xs = spread(interpolate(wanted));
	row.rightSideOrder.forEach((loop, index) => {
		if (fabric.loops[loop]?.row === row.index) {
			x[loop] = xs[index] ?? index;
			placing.level[loop] = level;
		}
	});
	placeLost(placing, row, level);
}

/**
 * Lays a fabric out flat, row by row: works out each row's level and each
 * loop's position.
 *
 * @remarks
 * Each new loop sits over the loops it was pulled through, as closely as
 * keeping loops a stitch apart allows: the least-squares fit, so shaping
 * spreads the difference over the loops around it. Each piece is laid out
 * from its own bottom, at level 0.
 *
 * @param fabric - The fabric.
 * @returns Where its loops and rows sit.
 */
export function layOut(fabric: Fabric): Layout {
	const through: (readonly Through[])[] = fabric.loops.map(() => []);
	for (const connection of fabric.connections) {
		if (connection.kind === "pulled-through") {
			through[connection.loop] = connection.through;
		}
	}
	const placing: Placing = {
		fabric,
		through,
		x: fabric.loops.map(() => Number.NaN),
		level: fabric.loops.map(() => Number.NaN),
		rows: fabric.rows.map(() => 0),
	};
	for (const row of fabric.rows) {
		layOutRow(placing, row);
	}
	return {
		loops: placing.x.map(
			(x, loop): LoopPosition => ({ x, level: placing.level[loop] ?? 0 }),
		),
		rows: placing.rows,
	};
}
