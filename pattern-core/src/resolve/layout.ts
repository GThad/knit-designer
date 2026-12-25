import type { LoopState, RowState } from "./model/state.ts";

const levelOf = (loop: LoopState): number => {
	if (Number.isNaN(loop.level)) {
		return -1;
	}
	return loop.level;
};

/** Where each side's rows start, and which way along the row is outward. */
const ROW_START = {
	rs: { outermost: Math.max, outward: 1 },
	ws: { outermost: Math.min, outward: -1 },
} as const;

const average = (values: readonly number[]): number =>
	values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * A row's level: one above the highest loop it was worked from or carries
 * (slipped loops and loops waiting after a short row).
 */
const rowLevel = (row: RowState): number => {
	let level = -1;
	for (const loop of row.created) {
		for (const parent of loop.parents) {
			if (parent.kind === "loop" && parent.loop.row !== row.index) {
				level = Math.max(level, levelOf(parent.loop));
			}
		}
	}
	for (const loop of row.needle) {
		if (loop.row !== row.index) {
			level = Math.max(level, levelOf(loop));
		}
	}
	return level + 1;
};

/**
 * Where a loop would like to sit: over the loops it was made from, or
 * undefined if it has none to go by.
 */
const preferredX = (row: RowState, loop: LoopState): number | undefined => {
	if (loop.row !== row.index) {
		return loop.x; // Slipped or waiting: already placed.
	}
	const xs: number[] = [];
	for (const parent of loop.parents) {
		if (parent.kind === "strand") {
			const [before, after] = parent.between;
			if (before !== undefined && after !== undefined) {
				xs.push((before.x + after.x) / 2);
			}
		} else if (
			parent.kind === "loop" &&
			!parent.passedOver &&
			parent.loop.row < row.index &&
			parent.loop.piece === loop.piece
		) {
			xs.push(parent.loop.x);
		}
	}
	if (xs.length === 0) {
		return undefined;
	}
	return average(xs);
};

/** Fills in positions a loop has no preference for, between its neighbours. */
const interpolate = (wanted: readonly (number | undefined)[]): number[] => {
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
};

/**
 * The positions closest to the wanted ones (least squares) that keep loops in
 * order at least one stitch apart: pool adjacent violators on `x - index`.
 */
const spread = (wanted: readonly number[]): number[] => {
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
};

/**
 * Places loops made in a row but bound off in it too: over a parent if they
 * have one, otherwise beyond the row's start, the first made furthest out.
 */
const placeLost = (row: RowState): void => {
	const lost = row.created.filter((loop) => Number.isNaN(loop.x));
	if (lost.length === 0) {
		return;
	}
	const { outermost, outward } = ROW_START[row.side];
	const start = outermost(...row.rightSideOrder.map((loop) => loop.x));
	let base = 0;
	if (Number.isFinite(start)) {
		base = start;
	}
	lost.toReversed().forEach((loop, index) => {
		const parent = loop.parents.find(
			(candidate) =>
				candidate.kind === "loop" && !Number.isNaN(candidate.loop.x),
		);
		loop.x = base + outward * (index + 1);
		if (parent?.kind === "loop") {
			loop.x = parent.loop.x;
		}
		loop.level = row.level;
	});
};

/**
 * Positions a piece's loops, row by row: sets each row's `level` and each
 * loop's `x` and `level`.
 *
 * @remarks
 * Each new loop sits over the loops it was made from, as closely as keeping
 * loops a stitch apart allows.
 *
 * @param rows - The piece's rows, in the order worked.
 */
export const layOutRows = (rows: readonly RowState[]): void => {
	for (const row of rows) {
		row.level = rowLevel(row);
		if (row.needle.length > 0) {
			row.rightSideOrder = row.needle;
		} else if (row.side === "rs") {
			row.rightSideOrder = row.created.toReversed();
		} else {
			row.rightSideOrder = row.created;
		}
		const wanted = row.rightSideOrder.map((loop) => preferredX(row, loop));
		const xs = spread(interpolate(wanted));
		row.rightSideOrder.forEach((loop, index) => {
			if (loop.row === row.index) {
				loop.x = xs[index] ?? index;
				loop.level = row.level;
			}
		});
		placeLost(row);
	}
};
