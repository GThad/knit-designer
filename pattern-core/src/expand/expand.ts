import type { Evaluated, SizedPattern } from "../evaluate/model/sized.ts";
import type {
	Operation,
	OperationTimes,
	Piece,
	Row,
	RowEntry,
	Side,
	WorkStitch,
} from "../file/model/schema/types.ts";
import { Needles } from "../resolve/needles.ts";
import { MOTIONS } from "../resolve/stitches.ts";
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

	function workStitch(entry: WorkStitch): void {
		for (const motion of MOTIONS[entry.stitch]) {
			const moved = needles.move(motion, makeLoop);
			if ("short" in moved && moved.short) {
				valid = false;
			}
		}
	}

	/**
	 * Works `once` until `measure` comes to `goal`. A pass that doesn't come
	 * closer, goes past it, or leaves nothing to measure can't be worked, and
	 * stops the repeat.
	 */
	function repeatUntil(
		measure: () => number | undefined,
		goal: number,
		once: () => void,
	): void {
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
		valid &&= current === goal;
	}

	/**
	 * Works `once` as `times` says: a number of times, or until a number of
	 * loops remain on the left needle, in all or before a ring marker.
	 */
	function repeat(times: Evaluated<OperationTimes>, once: () => void): void {
		if (typeof times === "number") {
			for (let pass = 0; pass < times; pass += 1) {
				once();
			}
		} else if ("untilRemaining" in times) {
			repeatUntil(() => needles.remainingCount(), times.untilRemaining, once);
		} else {
			repeatUntil(
				() => needles.countBeforeMarker(times.untilMarker),
				times.before,
				once,
			);
		}
	}

	/** Moves stitches to a holder, writing out how many it moved. */
	function holdStitches(
		side: Side,
		entry: Extract<Evaluated<Operation>, { hold: unknown }>,
	): void {
		const { slug } = entry.hold;
		const before = needles.heldCount(slug);
		repeat(entry.stitches, () => {
			valid &&= needles.hold(slug, side) !== undefined;
		});
		const stitches = needles.heldCount(slug) - before;
		operations.push({ hold: entry.hold, stitches });
	}

	/** Slips or removes a ring marker, writing it out if it's there to slip or remove. */
	function slipOrRemove(
		entry: Extract<Evaluated<Operation>, { sm: string } | { rm: string }>,
	): void {
		let moved: boolean;
		if ("sm" in entry) {
			moved = needles.slipMarker(entry.sm);
		} else {
			moved = needles.removeMarker(entry.rm);
		}
		if (moved) {
			operations.push(entry);
		} else {
			valid = false;
		}
	}

	/**
	 * Works an operation that's written out as it is: a stitch, a marker
	 * placed, a holder resumed, a pick-up, a clip or a catch.
	 */
	function workAsWritten(
		side: Side,
		entry: Exclude<
			Evaluated<Operation>,
			{ repeat: unknown } | { hold: unknown }
		>,
	): void {
		if ("stitch" in entry) {
			workStitch(entry);
		} else if ("pm" in entry) {
			needles.placeMarker(entry.pm.slug);
		} else if ("resume" in entry) {
			needles.resume(entry.resume, side);
		} else if ("pickUp" in entry) {
			for (let stitch = 0; stitch < entry.stitches; stitch += 1) {
				workStitch(entry.with);
			}
		}
		operations.push(entry);
	}

	/** Works one operation on the needles, writing out what it works. */
	function workOperation(side: Side, entry: Evaluated<Operation>): void {
		if ("repeat" in entry) {
			repeat(entry.times, () => {
				for (const item of entry.repeat) {
					workOperation(side, item);
				}
			});
		} else if ("hold" in entry) {
			holdStitches(side, entry);
		} else if ("sm" in entry || "rm" in entry) {
			slipOrRemove(entry);
		} else {
			workAsWritten(side, entry);
		}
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
		if ("operations" in entry) {
			workRow(piece, entry);
			return;
		}
		if (!("repeat" in entry)) {
			// A cut only matters to validation: which yarns are attached.
			return;
		}
		const { repeat: repeated, times } = entry;
		function once(): void {
			for (const item of repeated) {
				workRowEntry(piece, item);
			}
		}
		if (typeof times === "number") {
			for (let pass = 0; pass < times; pass += 1) {
				once();
			}
		} else {
			repeatUntil(() => needles.liveCount(), times.untilStitches, once);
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
