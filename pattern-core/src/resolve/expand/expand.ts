import type {
	Operation,
	OperationTimes,
	Piece,
	Row,
	RowEntry,
	Side,
	WorkStitch,
} from "../../model/schema/types.ts";
import type { Evaluated, SizedPattern } from "../evaluate/model/sized.ts";
import type { ResolveIssue, ResolveRule } from "../model/issue.ts";
import type { Needles } from "../model/needles.ts";
import {
	clearNeedles,
	countBeforeMarker,
	countWorkable,
	createNeedles,
	hold,
	liveCount,
	move,
	placeMarker,
	removeMarker,
	resume,
	slipMarker,
	turn,
} from "../needles.ts";
import { MOTIONS } from "../stitches.ts";
import type {
	ExpandedOperation,
	ExpandedPattern,
	ExpandedPiece,
	ExpandedRow,
	ExpandedSegment,
} from "./model/expanded.ts";

// Expanding works a pattern on needles that only count loops: enough to know
// when each repeat stops, so every row can be written out as the operations
// it works.

/** The rules expanding checks, and what each reports. */
const MESSAGES: Readonly<
	Record<
		Extract<
			ResolveRule,
			`needles/${string}` | `repeats/${string}` | `markers/${string}`
		>,
		string
	>
> = {
	"needles/too-few-stitches":
		"A stitch works more stitches than the left needle has before its next marker.",
	"repeats/never-stops":
		"A repeat doesn't come any closer to where it stops, so it would never stop.",
	"repeats/past-stop":
		"A repeat goes past where it stops, so it never stops there exactly.",
	"markers/missing":
		"A marker is slipped, removed or worked toward where it isn't on the left needle.",
};

/** Opposite sides of the fabric. */
const OPPOSITE: Readonly<Record<Side, Side>> = { rs: "ws", ws: "rs" };

/** A pattern being expanded. */
interface Expansion {
	/** The needles, holding the index of each loop made in the pattern. */
	readonly needles: Needles<number>;
	/** How many loops have been made so far. */
	made: number;
	/** The issues found so far, by piece, segment and rule, so each is reported once. */
	readonly issues: Map<string, ResolveIssue>;
	/** The index of the piece being expanded. */
	piece: number;
	/** The index of the segment being expanded. */
	segment: number;
	/** The side the last row was worked on. */
	previousSide: Side | undefined;
}

function report(expansion: Expansion, rule: keyof typeof MESSAGES): void {
	const { piece, segment } = expansion;
	expansion.issues.set(`${piece} ${segment} ${rule}`, {
		severity: "error",
		rule,
		message: MESSAGES[rule],
		piece,
		segment,
	});
}

function workStitch(expansion: Expansion, entry: WorkStitch): void {
	for (const motion of MOTIONS[entry.stitch]) {
		const movement = move(expansion.needles, motion, () => {
			expansion.made += 1;
			return expansion.made - 1;
		});
		if ("short" in movement && movement.short) {
			report(expansion, "needles/too-few-stitches");
		}
	}
}

/**
 * Repeats `once` until `measure` comes to `goal`, stopping early with an issue
 * when a pass doesn't come closer, goes past it, or the measure can't be
 * taken.
 */
function repeatUntil(
	expansion: Expansion,
	measure: () => number | undefined,
	goal: number,
	once: () => void,
): void {
	let current = measure();
	while (current !== undefined && current !== goal) {
		const before = current;
		once();
		current = measure();
		if (current === undefined) {
			break;
		}
		if (Math.sign(current - goal) === -Math.sign(before - goal)) {
			report(expansion, "repeats/past-stop");
			return;
		}
		if (Math.abs(current - goal) >= Math.abs(before - goal)) {
			report(expansion, "repeats/never-stops");
			return;
		}
	}
	if (current === undefined) {
		report(expansion, "markers/missing");
	}
}

/**
 * Repeats `once` as `times` says: a number of times, or until a number of
 * loops remain on the left needle, in all or before a ring marker.
 */
function repeat(
	expansion: Expansion,
	times: Evaluated<OperationTimes>,
	once: () => void,
): void {
	const { needles } = expansion;
	if (typeof times === "number") {
		for (let index = 0; index < times; index += 1) {
			once();
		}
	} else if ("untilRemaining" in times) {
		repeatUntil(
			expansion,
			() => countWorkable(needles.left),
			times.untilRemaining,
			once,
		);
	} else {
		repeatUntil(
			expansion,
			() => countBeforeMarker(needles, times.untilMarker),
			times.before,
			once,
		);
	}
}

/** Slips or removes a ring marker, writing it out if it's there to slip or remove. */
function slipOrRemove(
	expansion: Expansion,
	entry: Extract<Evaluated<Operation>, { sm: string } | { rm: string }>,
	out: ExpandedOperation[],
): void {
	let done: boolean;
	if ("sm" in entry) {
		done = slipMarker(expansion.needles, entry.sm);
	} else {
		done = removeMarker(expansion.needles, entry.rm);
	}
	if (done) {
		out.push(entry);
	} else {
		report(expansion, "markers/missing");
	}
}

/** Moves stitches to a holder, writing out how many it moved. */
function holdStitches(
	expansion: Expansion,
	side: Side,
	entry: Extract<Evaluated<Operation>, { hold: unknown }>,
	out: ExpandedOperation[],
): void {
	let stitches = 0;
	repeat(expansion, entry.stitches, () => {
		if (hold(expansion.needles, entry.hold.slug, side) === undefined) {
			report(expansion, "needles/too-few-stitches");
		} else {
			stitches += 1;
		}
	});
	out.push({ hold: entry.hold, stitches });
}

/** Writes out one operation into `out`, working it on the needles. */
function workOperation(
	expansion: Expansion,
	side: Side,
	entry: Evaluated<Operation>,
	out: ExpandedOperation[],
): void {
	const { needles } = expansion;
	if ("stitch" in entry) {
		workStitch(expansion, entry);
		out.push(entry);
	} else if ("repeat" in entry) {
		repeat(expansion, entry.times, () => {
			for (const item of entry.repeat) {
				workOperation(expansion, side, item, out);
			}
		});
	} else if ("pm" in entry) {
		placeMarker(needles, entry.pm.slug);
		out.push(entry);
	} else if ("sm" in entry || "rm" in entry) {
		slipOrRemove(expansion, entry, out);
	} else if ("hold" in entry) {
		holdStitches(expansion, side, entry, out);
	} else if ("resume" in entry) {
		resume(needles, entry.resume, side);
		out.push(entry);
	} else if ("pickUp" in entry) {
		for (let index = 0; index < entry.stitches; index += 1) {
			workStitch(expansion, entry.with);
		}
		out.push(entry);
	} else {
		out.push(entry);
	}
}

function workRow(
	expansion: Expansion,
	piece: Evaluated<Piece>,
	entry: Evaluated<Row>,
	rows: ExpandedRow[],
): void {
	// Rows alternate sides; a piece's cast on row is the opposite of its first row.
	const side = OPPOSITE[expansion.previousSide ?? piece.firstRow];
	expansion.previousSide = side;
	const operations: ExpandedOperation[] = [];
	for (const item of entry.operations) {
		workOperation(expansion, side, item, operations);
	}
	turn(expansion.needles);
	rows.push({ side, short: entry.short, operations });
}

function workRowEntry(
	expansion: Expansion,
	piece: Evaluated<Piece>,
	entry: Evaluated<RowEntry>,
	rows: ExpandedRow[],
): void {
	if ("operations" in entry) {
		workRow(expansion, piece, entry, rows);
		return;
	}
	if (!("repeat" in entry)) {
		// A cut only matters to validation: which yarns are attached.
		return;
	}
	const { repeat: repeated, times } = entry;
	function once(): void {
		for (const item of repeated) {
			workRowEntry(expansion, piece, item, rows);
		}
	}
	if (typeof times === "number") {
		for (let index = 0; index < times; index += 1) {
			once();
		}
		return;
	}
	repeatUntil(
		expansion,
		() => liveCount(expansion.needles),
		times.untilStitches,
		once,
	);
}

function expandPiece(
	expansion: Expansion,
	piece: Evaluated<Piece>,
): ExpandedPiece {
	const segments: ExpandedSegment[] = piece.segments.map(
		(segment, segmentIndex) => {
			expansion.segment = segmentIndex;
			const rows: ExpandedRow[] = [];
			for (const entry of segment.rows) {
				workRowEntry(expansion, piece, entry, rows);
			}
			return {
				type: segment.type,
				slug: segment.slug,
				label: segment.label,
				rows,
				stitches: liveCount(expansion.needles),
			};
		},
	);
	clearNeedles(expansion.needles);
	return {
		slug: piece.slug,
		label: piece.label,
		firstRow: piece.firstRow,
		segments,
	};
}

/**
 * Writes a sized pattern's repeats out, row by row: works it on needles that
 * count loops, so that each repeat stops where its stop condition says.
 *
 * @remarks
 * A repeat that would never stop, or a stitch that works loops that aren't
 * there, is reported as an issue, and expanding carries on past it: the
 * repeat stops, and the stitch works what there is. A slipped or removed
 * marker that isn't at the left needle's tip is reported and left out.
 *
 * @param pattern - The pattern in one size.
 * @returns The pattern with every row written out, and the issues found.
 */
export function expand(pattern: SizedPattern): ExpandedPattern {
	const expansion: Expansion = {
		needles: createNeedles(),
		made: 0,
		issues: new Map(),
		piece: 0,
		segment: 0,
		previousSide: undefined,
	};
	const pieces = pattern.pieces.map((piece, index) => {
		expansion.piece = index;
		expansion.previousSide = undefined;
		return expandPiece(expansion, piece);
	});
	return {
		size: pattern.size,
		pieces,
		finishing: pattern.finishing,
		issues: [...expansion.issues.values()],
	};
}
