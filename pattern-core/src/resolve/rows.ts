import type { Row, RowEntry } from "../model/schema/types.ts";
import type { PieceWork, RowState, Simulation } from "./model/state.ts";
import { countLoops, isLoop, opposite } from "./state.ts";
import { workStitchEntry } from "./stitches.ts";

/** Works one row, then turns. */
const workRow = (work: PieceWork, entry: Row): void => {
	const { simulation, piece, segment } = work;
	// Rows alternate sides; a piece's cast on row is the opposite of its first row.
	const side = opposite(work.previousSide ?? piece.firstRow);
	work.previousSide = side;
	let number: number | undefined;
	if (segment.type === "pattern") {
		piece.patternRows += 1;
		number = piece.patternRows;
	}
	const row: RowState = {
		index: simulation.rows.length,
		piece: piece.index,
		segment: work.segmentIndex,
		segmentType: segment.type,
		side,
		short: entry.short === true,
		number,
		level: 0,
		created: [],
		consumed: [],
		held: [],
		needle: [],
		rightSideOrder: [],
		markers: [],
		slips: new Map(),
		events: [],
		lastConsumed: undefined,
	};
	for (const item of entry.stitches) {
		workStitchEntry({ simulation, piece, row }, item);
	}
	// The right needle in right-side order: a wrong-side row is seen reversed.
	let onRight = simulation.right;
	if (side === "ws") {
		onRight = simulation.right.toReversed();
	}
	let loopsSoFar = 0;
	for (const item of onRight) {
		if (isLoop(item)) {
			row.needle.push(item);
			loopsSoFar += 1;
		} else {
			row.markers.push(loopsSoFar);
		}
	}
	// Turn. A short row's unworked loops wait on the other needle.
	[simulation.left, simulation.right] = [simulation.right, simulation.left];
	simulation.rows.push(row);
	piece.rows.push(row);
};

/** How many live loops are on the needles. */
export const liveLoops = (simulation: Simulation): number =>
	countLoops(simulation.left) + countLoops(simulation.right);

/** Works one entry of a segment's rows. */
export const workRowEntry = (work: PieceWork, entry: RowEntry): void => {
	if ("stitches" in entry) {
		workRow(work, entry);
		return;
	}
	if (!("repeat" in entry)) {
		// join and cut only matter to validation: which yarns are active.
		return;
	}
	const { evaluator } = work.simulation;
	const once = (): void => {
		for (const item of entry.repeat) {
			workRowEntry(work, item);
		}
	};
	const { times } = entry;
	if (typeof times === "object" && "until_stitches" in times) {
		const goal = evaluator.count(times.until_stitches);
		while (liveLoops(work.simulation) !== goal) {
			once();
		}
		return;
	}
	const count = evaluator.count(times);
	for (let index = 0; index < count; index += 1) {
		once();
	}
};
