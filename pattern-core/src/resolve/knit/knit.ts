import type {
	ExpandedPattern,
	ExpandedPiece,
	ExpandedRow,
} from "../expand/model/expanded.ts";
import {
	clearNeedles,
	createNeedles,
	hold,
	placeMarker,
	removeMarker,
	resume,
	slipMarker,
	turn,
} from "../needles.ts";
import type { Clip, FabricPiece, FabricRow } from "./model/fabric.ts";
import type { Knitting, RowWork } from "./model/state.ts";
import type { Knitted } from "./model/trace.ts";
import { workStitch } from "./stitches.ts";

// Knitting works an expanded pattern on two needles, as a hand knitter would,
// and records the fabric it makes and how it made it.

/** Picks up stitches along an earlier piece's edge stretch. */
function pickUpStitches(
	work: RowWork,
	entry: Extract<ExpandedRow["operations"][number], { pickUp: unknown }>,
	operation: number,
): void {
	const loops: number[] = [];
	for (let stitch = 0; stitch < entry.stitches; stitch += 1) {
		loops.push(
			...workStitch(work, entry.with, operation, {
				stretch: entry.pickUp,
				stitch,
				stitches: entry.stitches,
			}),
		);
	}
	work.events.push({
		kind: "pick-up",
		operation,
		stretch: entry.pickUp,
		loops,
	});
}

/** Moves stitches from the left needle's tip to a holder. */
function holdStitches(
	work: RowWork,
	entry: Extract<ExpandedRow["operations"][number], { hold: unknown }>,
): void {
	for (let index = 0; index < entry.stitches; index += 1) {
		const loop = hold(work.knitting.needles, entry.hold.slug, work.side);
		if (loop !== undefined) {
			work.held.push(loop);
		}
	}
}

function workOperation(
	work: RowWork,
	entry: ExpandedRow["operations"][number],
	operation: number,
): void {
	const { needles } = work.knitting;
	if ("stitch" in entry) {
		workStitch(work, entry, operation);
	} else if ("pm" in entry) {
		placeMarker(needles, entry.pm.slug);
	} else if ("sm" in entry) {
		slipMarker(needles, entry.sm);
	} else if ("rm" in entry) {
		removeMarker(needles, entry.rm);
	} else if ("clip" in entry) {
		// A removable marker, clipped into the stitch just made.
		const loop = work.made.at(-1);
		if (loop !== undefined) {
			work.clips.push({ slug: entry.clip.slug, loop });
		}
	} else if ("hold" in entry) {
		holdStitches(work, entry);
	} else if ("resume" in entry) {
		resume(needles, entry.resume, work.side);
	} else if ("pickUp" in entry) {
		pickUpStitches(work, entry, operation);
	} else {
		work.events.push({
			kind: "catch",
			operation,
			yarn: entry.catch,
			at: work.made.length,
		});
	}
}

/** Records the row as it is when its operations are done, and turns. */
function finishRow(
	work: RowWork,
	row: Omit<FabricRow, "loops" | "rightSideOrder">,
	segmentRow: number,
): void {
	const { knitting, side, made } = work;
	const { needles } = knitting;
	// The right needle in right-side order: a wrong-side row is seen reversed.
	let onRight = needles.right;
	if (side === "ws") {
		onRight = onRight.toReversed();
	}
	const needle: number[] = [];
	const markers: number[] = [];
	for (const item of onRight) {
		if (item.kind === "loop") {
			needle.push(item.loop);
		} else if (item.kind === "marker") {
			markers.push(needle.length);
		}
	}
	let rightSideOrder = needle;
	if (needle.length === 0) {
		rightSideOrder = made;
		if (side === "rs") {
			rightSideOrder = made.toReversed();
		}
	}
	knitting.rows.push({ ...row, loops: made, rightSideOrder });
	knitting.traced.push({
		segmentRow,
		consumed: [...work.consumed],
		held: work.held,
		needle,
		markers,
		events: work.events,
	});
	turn(needles);
}

function knitPiece(
	knitting: Knitting,
	piece: ExpandedPiece,
	index: number,
): FabricPiece {
	const rows: number[] = [];
	const clips: Clip[] = [];
	let patternRows = 0;
	piece.segments.forEach((segment, segmentIndex) => {
		segment.rows.forEach((expanded, segmentRow) => {
			const work: RowWork = {
				knitting,
				piece: index,
				index: knitting.rows.length,
				side: expanded.side,
				clips,
				made: [],
				consumed: new Set(),
				held: [],
				events: [],
			};
			expanded.operations.forEach((entry, operation) => {
				workOperation(work, entry, operation);
			});
			let number: number | null = null;
			if (segment.type === "pattern") {
				patternRows += 1;
				number = patternRows;
			}
			rows.push(work.index);
			finishRow(
				work,
				{
					index: work.index,
					piece: index,
					segment: segmentIndex,
					segmentType: segment.type,
					number,
					side: expanded.side,
					short: expanded.short,
				},
				segmentRow,
			);
		});
	});
	clearNeedles(knitting.needles);
	return {
		index,
		slug: piece.slug,
		label: piece.label,
		firstRow: piece.firstRow,
		rows,
		clips,
	};
}

/**
 * Knits an expanded pattern on a model of two needles, as a hand knitter
 * would, row by row and motion by motion.
 *
 * @remarks
 * The pattern's issues aren't checked again: a stitch that works loops that
 * aren't there works what there is.
 *
 * @param pattern - The pattern, its rows written out.
 * @returns The fabric it makes, and the trace of how it was made.
 */
export function knit(pattern: ExpandedPattern): Knitted {
	const knitting: Knitting = {
		needles: createNeedles(),
		loops: [],
		mounts: [],
		connections: [],
		rows: [],
		traced: [],
	};
	const pieces = pattern.pieces.map((piece, index) =>
		knitPiece(knitting, piece, index),
	);
	return {
		fabric: {
			pieces,
			rows: knitting.rows,
			loops: knitting.loops,
			connections: knitting.connections,
		},
		trace: { rows: knitting.traced },
	};
}
