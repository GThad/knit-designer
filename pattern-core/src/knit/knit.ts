import type {
	ExpandedOperation,
	ExpandedPattern,
	ExpandedPiece,
	ExpandedRow,
} from "../expand/model/expanded.ts";
import type { Side, WorkStitch } from "../file/model/schema/types.ts";
import type { Making, Motion, Mount } from "../needles/model/motions.ts";
import type {
	Movement,
	NeedleItem,
	Workable,
} from "../needles/model/needles.ts";
import { Needles } from "../needles/needles.ts";
import { MOTIONS } from "../needles/stitches.ts";
import type {
	Clip,
	Connection,
	FabricPiece,
	FabricRow,
	Face,
	Loop,
	LoopKind,
	Through,
} from "./model/fabric.ts";
import type { Knitted, TracedRow, TraceEvent } from "./model/trace.ts";

// Knitting works an expanded pattern on two needles, as a hand knitter would,
// and records the fabric it makes and how it made it.

/** A side of the work as the knitter holds it: toward them, or away. */
type Toward = "front" | "back";

/** The face a loop shows on the right side, by the way it was pulled and the side facing the knitter. */
const FACE: { readonly [T in Toward]: { readonly [S in Side]: Face } } = {
	front: { rs: "knit", ws: "purl" },
	back: { rs: "purl", ws: "knit" },
};

/** The side of the fabric a slipped loop's strand lies on, by where the yarn was held and the side facing the knitter. */
const STRAND_SIDE: { readonly [T in Toward]: { readonly [S in Side]: Side } } =
	{
		front: { rs: "rs", ws: "ws" },
		back: { rs: "ws", ws: "rs" },
	};

/** The way each motion that works loops pulls its new loop: knitting pulls it toward the knitter. */
const PULL = { knit: "front", purl: "back" } as const;

/** How the loop each making motion makes was made. */
const LOOP_KINDS: { readonly [M in Making]: LoopKind } = {
	knit: "stitch",
	purl: "stitch",
	slipKnot: "slip-knot",
	knitHeld: "long-tail",
	pickUp: "pick-up",
	yarnOver: "yarn-over",
};

/** Where along an edge a picked-up stitch is: a point on the edge, without its kind. */
type PickedUp = Omit<Extract<Through, { kind: "edge" }>, "kind">;

/** One motion of a stitch, and what it did. */
interface Moved {
	/** The stitch and its yarn. */
	readonly stitch: WorkStitch;
	/** The motion, which says how a loop it worked was pulled. */
	readonly motion: Motion;
	readonly movement: Movement<number>;
	/** Where along an edge the stitch is picked up; `null` when it isn't. */
	readonly pickUp: PickedUp | null;
}

/**
 * What a loop knit or purled was pulled through, front to back as seen from
 * the right side.
 */
function throughWorked(
	motion: Extract<Motion, { do: "knit" | "purl" }>,
	items: readonly Workable<number>[],
	side: Side,
	mounts: readonly Mount[],
): readonly Through[] {
	const throughFront = motion.through === "front";
	// Front to back as the knitter sees them: working through the front leg
	// takes the loops from the back. A wrong-side row's knitter sees the
	// fabric from the back.
	let order = items;
	if (throughFront) {
		order = order.toReversed();
	}
	if (side === "ws") {
		order = order.toReversed();
	}
	return order.map((item): Through => {
		if (item.kind === "strand") {
			const [before, after] = item.between;
			return {
				kind: "strand",
				between: [before ?? null, after ?? null],
				mount: item.mount,
			};
		}
		return {
			kind: "loop",
			loop: item.loop,
			twisted: throughFront === (mounts[item.loop] === "left"),
		};
	});
}

/** What a loop made from no loop on the needles was pulled through: `null` when nothing. */
function throughFromNothing(
	motion: Motion,
	pickUp: PickedUp | null,
): Through | null {
	if (motion.do === "knitHeld") {
		return { kind: "tail" };
	}
	if (motion.do === "pickUp" && pickUp !== null) {
		return { kind: "edge", ...pickUp };
	}
	return null;
}

/** The connection a loop a motion made has to what it was pulled through: `null` when it made none, or was pulled through nothing. */
function pulledThroughOf(
	{ motion, movement, pickUp }: Moved,
	side: Side,
	mounts: readonly Mount[],
): Connection | null {
	if (
		movement.do === "work" &&
		(motion.do === "knit" || motion.do === "purl")
	) {
		return {
			kind: "pulled-through",
			loop: movement.made,
			face: FACE[PULL[motion.do]][side],
			through: throughWorked(motion, movement.worked, side, mounts),
		};
	}
	const through = throughFromNothing(motion, pickUp);
	if (movement.do !== "make" || through === null) {
		return null;
	}
	return {
		kind: "pulled-through",
		loop: movement.made,
		face: FACE.front[side],
		through: [through],
	};
}

/** The connection a motion made: `null` when it made none. */
function connectionOf(
	moved: Moved,
	side: Side,
	row: number,
	mounts: readonly Mount[],
): Connection | null {
	const { stitch, motion, movement } = moved;
	if (
		movement.do === "pass" &&
		movement.passed !== undefined &&
		movement.over !== undefined
	) {
		return { kind: "passed-over", loop: movement.passed, over: movement.over };
	}
	if (movement.do === "fasten" && movement.loop !== undefined) {
		return { kind: "fastened", loop: movement.loop, row };
	}
	if (
		movement.do === "slip" &&
		motion.do === "slip" &&
		motion.yarnHeld !== null &&
		movement.loop !== undefined
	) {
		const strand = STRAND_SIDE[motion.yarnHeld][side];
		const { yarn } = stitch;
		return { kind: "slipped", loop: movement.loop, row, yarn, side: strand };
	}
	return pulledThroughOf(moved, side, mounts);
}

/** A slip with the yarn held across its loop, in the row's trace: `null` for any other motion. */
function slipEvent(
	{ stitch, motion, movement }: Moved,
	operation: number,
): TraceEvent | null {
	if (
		motion.do !== "slip" ||
		motion.yarnHeld === null ||
		movement.do !== "slip" ||
		movement.loop === undefined
	) {
		return null;
	}
	const { loop } = movement;
	const { yarn } = stitch;
	return { kind: "slip", operation, loop, yarn, held: motion.yarnHeld };
}

/** The loops a motion took from the left needle, worked or slipped. */
function takenBy(movement: Movement<number>): readonly number[] {
	if (movement.do === "work") {
		return movement.worked.flatMap((item) => {
			if (item.kind === "loop") {
				return [item.loop];
			}
			return [];
		});
	}
	if (movement.do === "slip" && movement.loop !== undefined) {
		return [movement.loop];
	}
	return [];
}

/**
 * What a row leaves on the needle it was worked onto, and what it shows on
 * the right side.
 *
 * @param onRight - The right needle at the end of the row, tip last.
 * @param side - The side the row was worked from.
 * @param made - The loops the row made, in the order made.
 */
function rowEnd(
	onRight: readonly NeedleItem<number>[],
	side: Side,
	made: readonly number[],
): Pick<TracedRow, "needle" | "markers"> & Pick<FabricRow, "rightSideOrder"> {
	// The right needle's tip is the row's left end on a right-side row, and
	// its right end on a wrong-side row. Each loop made on a right-side row
	// goes to the left of the one before.
	let needleOrder = onRight;
	let madeOrder = made;
	if (side === "rs") {
		needleOrder = onRight.toReversed();
		madeOrder = made.toReversed();
	}
	const needle: number[] = [];
	const markers: number[] = [];
	for (const item of needleOrder) {
		if (item.kind === "loop") {
			needle.push(item.loop);
		} else if (item.kind === "marker") {
			markers.push(needle.length);
		}
	}
	// A row that leaves no loops live shows the loops it made.
	let rightSideOrder: readonly number[] = needle;
	if (needle.length === 0) {
		rightSideOrder = madeOrder;
	}
	return { needle, markers, rightSideOrder };
}

/** A row of a piece, and where it is in the piece. */
interface PieceRow {
	readonly expanded: ExpandedRow;
	/** Its index among its segment's rows. */
	readonly segmentRow: number;
	readonly place: Pick<FabricRow, "segment" | "segmentType" | "number">;
}

/** A piece's rows in the order worked, each numbered among the piece's pattern rows. */
function rowsOf(piece: ExpandedPiece): readonly PieceRow[] {
	let patternRows = 0;
	return piece.segments.flatMap((segment, index) =>
		segment.rows.map((expanded, segmentRow): PieceRow => {
			let number: number | null = null;
			if (segment.type === "pattern") {
				patternRows += 1;
				number = patternRows;
			}
			const place = { segment: index, segmentType: segment.type, number };
			return { expanded, segmentRow, place };
		}),
	);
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
	const needles = new Needles<number>();
	/** Every loop made so far, by id. */
	const loops: Loop[] = [];
	/** How each loop sits on the needle now, by id: slipping knitwise turns it. */
	const mounts: Mount[] = [];
	const connections: Connection[] = [];
	const rows: FabricRow[] = [];
	const traced: TracedRow[] = [];
	/** The index of the piece being worked. */
	let piece = 0;
	/** The piece's removable markers so far. */
	let clips: Clip[] = [];
	/** The side facing the knitter in the row being worked. */
	let side: Side = "rs";
	/** The loops made so far in the row, in order. */
	let made: number[] = [];
	/** The id of the row's first loop: every loop below it is from an earlier row. */
	let rowStart = 0;
	/** The loops from earlier rows the row has worked so far, in order, each once. */
	let consumed = new Set<number>();
	/** The loops the row has moved to a holder so far. */
	let held: number[] = [];
	/** What has happened in the row so far. */
	let events: TraceEvent[] = [];

	/** Records what one motion of a stitch did. */
	function record(moved: Moved, operation: number): void {
		const { motion, movement } = moved;
		const taken = takenBy(movement);
		for (const loop of taken) {
			if (loop < rowStart) {
				consumed.add(loop);
			}
			if (motion.do === "slip" && motion.as === "knitwise") {
				mounts[loop] = "left";
			}
		}
		const connection = connectionOf(moved, side, rows.length, mounts);
		if (connection !== null) {
			connections.push(connection);
		}
		const slipped = slipEvent(moved, operation);
		if (slipped !== null) {
			events.push(slipped);
		}
	}

	/**
	 * Works one stitch: runs its motions on the needles, and records the
	 * loops it makes, what they're connected to, and the stitch in the row's
	 * trace. Returns the loops it made.
	 */
	function workStitch(
		entry: WorkStitch,
		operation: number,
		pickUp: PickedUp | null,
	): readonly number[] {
		const { stitch, yarn } = entry;
		const byStitch: number[] = [];
		function makeLoop(making: Making): number {
			const id = loops.length;
			const kind = LOOP_KINDS[making];
			loops.push({ id, kind, stitch, yarn, piece, row: rows.length });
			mounts.push("right");
			made.push(id);
			byStitch.push(id);
			return id;
		}
		for (const motion of MOTIONS[stitch]) {
			const movement = needles.move(motion, makeLoop);
			record({ stitch: entry, motion, movement, pickUp }, operation);
		}
		events.push({ kind: "stitch", operation, stitch, yarn, made: byStitch });
		return byStitch;
	}

	/** Works an operation that only moves loops or markers on the needles. */
	function workOnNeedles(
		entry: Extract<
			ExpandedOperation,
			| { pm: unknown }
			| { sm: unknown }
			| { rm: unknown }
			| { hold: unknown }
			| { resume: unknown }
		>,
	): void {
		if ("pm" in entry) {
			needles.placeMarker(entry.pm.slug);
		} else if ("sm" in entry) {
			needles.slipMarker(entry.sm);
		} else if ("rm" in entry) {
			needles.removeMarker(entry.rm);
		} else if ("resume" in entry) {
			needles.resume(entry.resume, side);
		} else {
			const { hold, stitches } = entry;
			const taken = Array.from({ length: stitches }, () =>
				needles.hold(hold.slug, side),
			);
			held.push(...taken.filter((loop) => loop !== undefined));
		}
	}

	function workOperation(entry: ExpandedOperation, operation: number): void {
		if ("stitch" in entry) {
			workStitch(entry, operation, null);
		} else if ("pickUp" in entry) {
			const { pickUp: stretch, stitches } = entry;
			const pickedUp: number[] = [];
			for (let stitch = 0; stitch < stitches; stitch += 1) {
				const point = { stretch, stitch, stitches };
				pickedUp.push(...workStitch(entry.with, operation, point));
			}
			events.push({ kind: "pick-up", operation, stretch, loops: pickedUp });
		} else if ("clip" in entry) {
			// A removable marker, clipped into the stitch just made.
			const loop = made.at(-1);
			if (loop !== undefined) {
				clips.push({ slug: entry.clip.slug, loop });
			}
		} else if ("catch" in entry) {
			const { catch: yarn } = entry;
			events.push({ kind: "catch", operation, yarn, at: made.length });
		} else {
			workOnNeedles(entry);
		}
	}

	/** Works one row of the piece, records it, and turns. Returns its index. */
	function knitRow({ expanded, segmentRow, place }: PieceRow): number {
		({ side } = expanded);
		rowStart = loops.length;
		made = [];
		consumed = new Set();
		held = [];
		events = [];
		expanded.operations.forEach(workOperation);
		const { needle, markers, rightSideOrder } = rowEnd(
			needles.onRight(),
			side,
			made,
		);
		const index = rows.length;
		const { short } = expanded;
		rows.push({
			...place,
			index,
			piece,
			side,
			short,
			loops: made,
			rightSideOrder,
		});
		traced.push({
			segmentRow,
			consumed: [...consumed],
			held,
			needle,
			markers,
			events,
		});
		needles.turn();
		return index;
	}

	const pieces = pattern.pieces.map((expanded, index): FabricPiece => {
		piece = index;
		clips = [];
		const pieceRows = rowsOf(expanded).map(knitRow);
		needles.clear();
		const { slug, label, firstRow } = expanded;
		return { index, slug, label, firstRow, rows: pieceRows, clips };
	});
	return {
		fabric: { pieces, rows, loops, connections },
		trace: { rows: traced },
	};
}
