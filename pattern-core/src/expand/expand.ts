import type { Evaluated, SizedPattern } from "../evaluate/model/sized.ts";
import type {
	Operation,
	OperationTimes,
	Piece,
	Row,
	RowEntry,
	RowTimes,
	Side,
	StitchInYarn,
} from "../file/model/schema/types.ts";
import { Needles } from "../needles/needles.ts";
import { MOTIONS } from "../needles/stitches.ts";
import type {
	ExpandedOperation,
	ExpandedPiece,
	ExpandedRow,
	ExpandedSegment,
	ExpandResult,
} from "./model/expanded.ts";

// Expanding works a pattern on needles that only count loops: enough to know
// when each repeat stops, so every row can be written out as the operations
// it works.

/** What expand returns for a pattern it can't expand. */
const INVALID: ExpandResult = {
	ok: false,
	issues: [
		{
			rule: "expansion/invalid",
			message: "A row of the pattern can't be worked.",
			path: "",
		},
	],
};

/** Opposite sides of the fabric. */
const OPPOSITE: { readonly [S in Side]: Side } = { rs: "ws", ws: "rs" };

/** A loop, as expanding sees it: only counted, so every loop is alike. */
type Loop = true;

/** Makes a loop: every one is the same. */
function makeLoop(): Loop {
	return true;
}

/**
 * Works `once` until `measure` comes to `goal`. A pass that doesn't come
 * closer, goes past it, or leaves nothing to measure can't be worked, and
 * stops the repeat.
 *
 * @returns Whether `measure` came to `goal`.
 */
function repeatUntil(
	measure: () => number | undefined,
	goal: number,
	once: () => void,
): boolean {
	let current = measure();
	while (current !== undefined && current !== goal) {
		const before = current;
		once();
		current = measure();
		if (
			current === undefined ||
			Math.sign(current - goal) === -Math.sign(before - goal) ||
			Math.abs(current - goal) >= Math.abs(before - goal)
		) {
			break;
		}
	}
	return current === goal;
}

/**
 * Writes a sized pattern's repeats out, row by row: works it on needles that
 * count loops, so that each repeat stops where its stop condition says.
 *
 * @remarks
 * Never throws. A pattern with a row that can't be worked comes back as one
 * `expansion/invalid` issue for the whole pattern, which doesn't say where
 * or why: a stitch works loops that aren't on the left needle before its
 * next marker, or passes over or fastens off one that isn't on the right; a
 * repeat's pass doesn't come closer to its stop, or goes past it; or a
 * marker is slipped, removed or worked to where it isn't on the left needle.
 *
 * @param pattern - The pattern in one size.
 * @returns The pattern with every row written out, or the issue saying it
 * can't be.
 */
export function expand(pattern: SizedPattern): ExpandResult {
	const needles = new Needles<Loop>();
	/** Whether every row so far could be worked. */
	let valid = true;
	/** The side the last row in the piece was worked on. */
	let previousSide: Side | undefined;
	/** The rows written out so far in the segment. */
	let rows: ExpandedRow[] = [];
	/** The operations written out so far in the row. */
	let operations: ExpandedOperation[] = [];

	function workStitch({ stitch }: StitchInYarn): void {
		for (const motion of MOTIONS[stitch]) {
			const moved = needles.move(motion, makeLoop);
			if ("short" in moved && moved.short) {
				valid = false;
			}
		}
	}

	/**
	 * Works `once` as `times` says: a number of times, or until a number of
	 * loops remain on the left needle, in all or before a ring marker, or
	 * until the needles hold a number of live loops.
	 */
	function repeat(
		times: Evaluated<OperationTimes | RowTimes>,
		once: () => void,
	): void {
		if (typeof times === "number") {
			for (let pass = 0; pass < times; pass += 1) {
				once();
			}
			return;
		}
		const reached = repeatUntil(...stopOf(times), once);
		valid &&= reached;
	}

	/** What a stop condition measures on the needles, and the count it stops at. */
	function stopOf(
		times: Exclude<Evaluated<OperationTimes | RowTimes>, number>,
	): [measure: () => number | undefined, goal: number] {
		switch (times.type) {
			case "untilRemaining":
				return [() => needles.remainingCount(), times.stitches];
			case "untilMarker":
				return [() => needles.countBeforeMarker(times.marker), times.before];
			case "untilStitches":
				return [() => needles.liveCount(), times.stitches];
			default:
				return times satisfies never;
		}
	}

	/** Moves stitches to a holder, writing out how many it moved. */
	function holdStitches(
		side: Side,
		entry: Extract<Evaluated<Operation>, { type: "hold" }>,
	): void {
		const { slug } = entry.holder;
		const before = needles.heldCount(slug);
		repeat(entry.stitches, () => {
			valid &&= needles.hold(slug, side) !== undefined;
		});
		const stitches = needles.heldCount(slug) - before;
		operations.push({ type: "hold", holder: entry.holder, stitches });
	}

	/** Writes out an operation that worked, or marks the row as one that can't be worked. */
	function writeOut(entry: ExpandedOperation, worked: boolean): void {
		if (worked) {
			operations.push(entry);
		} else {
			valid = false;
		}
	}

	/** Works one operation on the needles, writing out what it works. */
	function workOperation(side: Side, entry: Evaluated<Operation>): void {
		switch (entry.type) {
			case "repeat":
				repeat(entry.times, () => {
					for (const item of entry.operations) {
						workOperation(side, item);
					}
				});
				return;
			case "hold":
				holdStitches(side, entry);
				return;
			case "sm":
				writeOut(entry, needles.slipMarker(entry.marker));
				return;
			case "rm":
				writeOut(entry, needles.removeMarker(entry.marker));
				return;
			case "work":
				workStitch(entry);
				break;
			case "pm":
				needles.placeMarker(entry.marker.slug);
				break;
			case "resume":
				needles.resume(entry.holder, side);
				break;
			case "pickUp":
				for (let stitch = 0; stitch < entry.stitches; stitch += 1) {
					workStitch(entry.with);
				}
				break;
			case "clip":
			case "catch":
				break;
			default:
				entry satisfies never;
		}
		operations.push(entry);
	}

	function workRow(piece: Evaluated<Piece>, entry: Evaluated<Row>): void {
		// Rows alternate sides; a piece's cast on row is the opposite of its first row.
		const side = OPPOSITE[previousSide ?? piece.firstRow];
		previousSide = side;
		operations = [];
		for (const item of entry.operations) {
			workOperation(side, item);
		}
		needles.turn();
		rows.push({ ...entry, side, operations });
	}

	/** Works a row entry, writing out the rows it works. */
	function workRowEntry(
		piece: Evaluated<Piece>,
		entry: Evaluated<RowEntry>,
	): void {
		switch (entry.type) {
			case "row":
				workRow(piece, entry);
				return;
			case "repeat":
				repeat(entry.times, () => {
					for (const item of entry.rows) {
						workRowEntry(piece, item);
					}
				});
				return;
			case "cut":
				// A cut only matters to validation: which yarns are attached.
				return;
			default:
				entry satisfies never;
		}
	}

	function expandPiece(piece: Evaluated<Piece>): ExpandedPiece {
		previousSide = undefined;
		const segments = piece.segments.map((segment): ExpandedSegment => {
			rows = [];
			for (const entry of segment.rows) {
				workRowEntry(piece, entry);
			}
			return { ...segment, rows, stitches: needles.liveCount() };
		});
		needles.clear();
		return { ...piece, segments };
	}

	const pieces = pattern.pieces.map(expandPiece);
	if (!valid) {
		return INVALID;
	}
	return { ok: true, pattern: { ...pattern, pieces } };
}
